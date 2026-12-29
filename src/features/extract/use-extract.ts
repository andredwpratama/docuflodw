/** Everything the Extract screen knows and does. */
import { useMutation, useMutationState } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { ApiError, api } from '@/api/client'
import { type OpenDocument, useMe, useSetBalance } from '@/api/queries'
import { useToast } from '@/components/toast'
import type { Extraction, ExtractRequest, ExtractResponse } from '@/lib/api-types'
import { resetLabel } from '@/lib/balance'
import { COST, MAX_FIELDS } from '@/lib/limits'
import { extractPassages } from '@/lib/passages'
import { nextOpen, ranWith, rowsFromReply, settle, summarize } from '@/lib/rows'
import { paragraphsOf } from '@/lib/split'
import type { ExtractField, ExtractMode } from '@/lib/types'
import { useExtractionStore } from './use-extraction'
import { nameOf, named, runNote, starter } from './words'

export type Cell = { rowId: string; fieldId: string }
export type Extract = ReturnType<typeof useExtract>

type Run = {
  mode: ExtractMode
  itemName: string
  fields: ExtractField[]
  request: ExtractRequest
  textVersion: number
}

const newId = () => crypto.randomUUID().slice(0, 13)

export function useExtract(document: OpenDocument, saved: Record<ExtractMode, Extraction | null>) {
  const { say } = useToast()
  const me = useMe()
  const setBalance = useSetBalance()
  const store = useExtractionStore(document)
  const paragraphs = useMemo(() => paragraphsOf(document.blocks), [document.blocks])

  const [mode, setMode] = useState<ExtractMode>(() =>
    !saved.item?.rows && saved.document?.rows ? 'document' : 'item',
  )
  const [chosen, setChosen] = useState<Partial<Record<ExtractMode, Cell>>>({})
  const [onlyOpen, setOnlyOpen] = useState(false)
  /** The run whose table has just arrived. */
  const [fresh, setFresh] = useState(false)
  const [failure, setFailure] = useState<{ mode: ExtractMode; offline: boolean }>()

  const { textVersion } = document
  const extraction = useMemo(() => saved[mode] ?? starter(mode, textVersion), [saved, mode, textVersion])
  const { fields } = extraction
  const rows = extraction.rows
  const stale = rows !== null && extraction.textVersion < textVersion

  const mutationKey = ['extract', document.id]
  const run = useMutation({
    mutationKey,
    mutationFn: ({ request }: Run) =>
      api.send<ExtractResponse>('POST', `/api/documents/${document.id}/extract`, request),
    onSuccess: (reply, ran) => {
      setBalance(reply.balance)
      store.change(
        ran.mode,
        (e) => ({
          ...e,
          rows: rowsFromReply(reply.rows, ran.fields, paragraphs, e.rows, newId, ran.mode),
          ranWith: ranWith(ran.itemName, ran.fields),
          paragraphsRead: ran.request.passages.length,
          textVersion: ran.textVersion,
        }),
        true,
      )
      setChosen((c) => ({ ...c, [ran.mode]: undefined }))
      setOnlyOpen(false)
      setFresh(true)
    },
    onError: (error, ran) => {
      const known = error instanceof ApiError ? error : undefined
      setBalance(known?.balance)
      setFailure({ mode: ran.mode, offline: known?.code === 'offline' })
    },
  })
  const running = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: (mutation) => (mutation.state.variables as Run).mode,
  })[0]

  const left = me?.balance.left ?? 0
  const backAt = me ? resetLabel(me.balance.resetsAt) : ''
  const ready = named(fields).length > 0 && (mode === 'document' || extraction.itemName.trim() !== '')
  const canRun = ready && !running && me !== undefined && left >= COST.extract

  const start = () => {
    if (!canRun) return
    setFailure(undefined)
    setFresh(false)
    const sent = named(fields)
    const itemName = mode === 'item' ? extraction.itemName.trim() : ''
    const names = sent.map((f) => f.name.trim())
    const { passages } = extractPassages(paragraphs, itemName, names)
    const request: ExtractRequest = {
      mode,
      itemName,
      fields: sent.map((f, i) => ({ ...f, name: names[i]! })),
      passages,
    }
    run.mutate({ mode, itemName: extraction.itemName, fields: sent, request, textVersion })
  }

  /** The value on stage: the chosen one while it exists, else the first to check, else the first. */
  const picked = useMemo((): Cell | null => {
    if (!rows?.length || !fields.length) return null
    const c = chosen[mode]
    if (c && rows.some((r) => r.id === c.rowId) && fields.some((f) => f.id === c.fieldId)) return c
    return nextOpen(rows, fields) ?? { rowId: rows[0]!.id, fieldId: fields[0]!.id }
  }, [rows, fields, chosen, mode])

  const pick = useCallback((cell: Cell) => setChosen((c) => ({ ...c, [mode]: cell })), [mode])
  const changeFields = (edit: (fields: ExtractField[]) => ExtractField[]) =>
    store.change(mode, (e) => ({ ...e, fields: edit(e.fields) }))

  return {
    document,
    paragraphs,
    mode,
    setMode: (next: ExtractMode) => {
      setMode(next)
      setOnlyOpen(false)
      setFresh(false)
    },
    extraction,
    fields,
    rows,
    stale,
    summary: summarize(rows ?? [], fields),
    picked,
    pick,
    next: rows && nextOpen(rows, fields, picked ?? undefined),
    settle: (text: string) => {
      if (!picked) return
      // Settling keeps this value on stage instead of moving on by itself.
      pick(picked)
      store.change(
        mode,
        (e) => ({ ...e, rows: e.rows && settle(e.rows, picked.rowId, picked.fieldId, text) }),
        true,
      )
    },
    setItemName: (itemName: string) => store.change(mode, (e) => ({ ...e, itemName })),
    updateField: (id: string, change: Partial<ExtractField>) =>
      changeFields((list) => list.map((f) => (f.id === id ? { ...f, ...change } : f))),
    canAdd: fields.length < MAX_FIELDS,
    addField: () => {
      const id = newId()
      changeFields((list) => [...list, { id, name: '', type: 'Text' }])
      return id
    },
    removeField: (field: ExtractField) => {
      const at = fields.indexOf(field)
      changeFields((list) => list.filter((f) => f.id !== field.id))
      say(`${nameOf(field)} removed`, () =>
        store.change(mode, (e) =>
          e.fields.some((f) => f.id === field.id) ? e : { ...e, fields: e.fields.toSpliced(at, 0, field) },
        ),
      )
    },
    start,
    canRun,
    busy: running !== undefined,
    running: running === mode,
    failure: failure?.mode === mode ? failure : undefined,
    note: runNote({ extraction, left, backAt, paragraphs: paragraphs.length, textVersion }),
    noAi: me !== undefined && left < COST.extract,
    backAt,
    onlyOpen,
    setOnlyOpen,
    fresh,
  }
}
