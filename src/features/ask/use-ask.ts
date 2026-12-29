/** Everything the Ask screen knows. The desktop and the phone layout both read from here. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, explain } from '@/api/client'
import { documentsQuery, type OpenDocument, useMe } from '@/api/queries'
import { useToast } from '@/components/toast'
import type { Question } from '@/lib/api-types'
import { resetLabel } from '@/lib/balance'
import { COST } from '@/lib/limits'
import { paragraphsOf } from '@/lib/split'
import type { Mode } from '@/lib/types'
import { useQuestions } from './use-questions'
import { useSaveText } from './use-save-text'
import { type BarKind, copyText, exampleQuestions } from './words'

export type Entry = Question & { working: boolean; stale: boolean }
export type View = 'read' | 'edit' | 'removed'
export type Ask = ReturnType<typeof useAsk>

const citedIn = (q: Entry | undefined) =>
  q && !q.stale && !q.working ? [...new Set(q.citations.map((c) => c.paragraph))] : []

export function useAsk(document: OpenDocument, questions: Question[]) {
  const client = useQueryClient()
  const { say } = useToast()
  const me = useMe()
  const paragraphs = useMemo(() => paragraphsOf(document.blocks), [document.blocks])
  const examples = useMemo(() => exampleQuestions(document.blocks, paragraphs), [document.blocks, paragraphs])

  const [activeId, setActiveId] = useState<string>()
  /** A paragraph someone chose for one answer. Otherwise its first source has the focus. */
  const [chosen, setChosen] = useState<{ id: string; paragraph: number }>()
  /** Grows each time the document should scroll to the focus, also when that is the same one. */
  const [jump, setJump] = useState(0)
  /** The Deep analysis answer that has just arrived: it is the one that moves in. */
  const [fresh, setFresh] = useState<string>()
  const [wantedMode, setMode] = useState<Mode>('deep')
  const [input, setInput] = useState('')
  const [view, setView] = useState<View>('read')
  /** The document as it was when editing began. */
  const [editing, setEditing] = useState<OpenDocument>()

  const left = me?.balance.left ?? 0
  const noAi = me !== undefined && left < COST.ask
  const backAt = me ? resetLabel(me.balance.resetsAt) : ''
  const mode: Mode = noAi ? 'fast' : wantedMode

  const show = useCallback((id: string | undefined) => {
    setActiveId(id)
    setChosen(undefined)
    setFresh(undefined)
    setJump((n) => n + 1)
  }, [])

  const activeRef = useRef(activeId)
  useEffect(() => {
    activeRef.current = activeId
  }, [activeId])
  const onAnswer = useCallback((from: string, question: Question) => {
    // Someone may be reading another answer by now.
    if (activeRef.current !== undefined && activeRef.current !== from) return
    setActiveId(question.id)
    setChosen((c) => (c?.id === from ? { ...c, id: question.id } : c))
    if (question.mode === 'deep' && question.status !== 'failed') setFresh(question.id)
    if (question.mode === 'deep') setJump((n) => n + 1)
  }, [])
  const { ask: send, clear, pending } = useQuestions(document, paragraphs, onAnswer)

  const entries = useMemo((): Entry[] => {
    const list = questions.map((q) => ({
      ...q,
      working: false,
      stale: q.status !== 'failed' && q.textVersion < document.textVersion,
    }))
    if (!pending) return list
    const { id, request } = pending
    const old = list.find((q) => q.id === id)
    const working: Entry = {
      id,
      question: request.question,
      mode: 'deep',
      status: 'missing',
      short: '',
      citations: [],
      near: [],
      paragraphsRead: request.passages.map((p) => p.number),
      textVersion: request.textVersion,
      createdAt: old?.createdAt ?? '',
      working: true,
      stale: false,
    }
    return old ? list.map((q) => (q === old ? working : q)) : [...list, working]
  }, [questions, pending, document.textVersion])

  const active = entries.find((q) => q.id === activeId) ?? entries.at(-1)
  const sources = useMemo(() => citedIn(active), [active])
  const near = active && !active.stale && !active.working && active.status === 'missing' ? active.near : []
  const focus = active && !active.stale && chosen?.id === active.id ? chosen.paragraph : sources[0]
  const reading = active?.working ? active.paragraphsRead : []

  /** Sentence indexes to underline, by paragraph. */
  const cited = useMemo(() => {
    const map = new Map<number, number[]>()
    if (sources.length) {
      for (const c of active!.citations) map.set(c.paragraph, [...(map.get(c.paragraph) ?? []), c.sentence])
    }
    return map
  }, [sources, active])
  const kindOf = (n: number): BarKind =>
    cited.has(n) ? (focus === n ? 'focus' : 'cited') : reading.includes(n) ? 'reading' : 'plain'

  const locked = view !== 'read'
  const ask = (question: string, how: Mode, replace?: string) => {
    const text = question.trim()
    if (!text || locked || pending) return
    const { id } = send(text, how === 'deep' && noAi ? 'fast' : how, replace)
    if (!replace) setInput('')
    show(id)
  }

  const { save, forget, saving, failure } = useSaveText(() => setView('read'))
  const startEdit = () => {
    forget()
    setEditing(document)
    setView('edit')
  }

  const refreshList = () => void client.invalidateQueries({ queryKey: documentsQuery.queryKey })
  const removal = useMutation({
    mutationFn: () => api.send<void>('DELETE', `/api/documents/${document.id}`),
    onSuccess: () => {
      setView('removed')
      refreshList()
    },
    onError: (error) => say(`${document.name} was not removed. ${explain(error)}`),
  })
  const restoring = useMutation({
    mutationFn: () => api.send<unknown>('POST', `/api/documents/${document.id}/restore`),
    onSuccess: () => {
      setView('read')
      refreshList()
    },
    onError: (error) => say(`${document.name} was not restored. ${explain(error)}`),
  })

  return {
    document,
    paragraphs,
    examples,
    entries,
    active,
    others: entries.filter((q) => q !== active).toReversed(),
    sources,
    near,
    focus,
    cited,
    reading,
    kindOf,
    jump,
    fresh: active !== undefined && fresh === active.id,
    show,
    goTo: (paragraph: number) => {
      if (!active) return
      setActiveId(active.id)
      setChosen({ id: active.id, paragraph })
      setFresh(undefined)
      setJump((n) => n + 1)
    },
    ask,
    askAgain: (how: Mode) => active && ask(active.question, how, active.id),
    clear: () => {
      clear()
      show(undefined)
    },
    busy: pending !== undefined,
    input,
    setInput,
    mode,
    setMode,
    left,
    noAi,
    backAt,
    view,
    locked,
    editing,
    startEdit,
    cancelEdit: () => setView('read'),
    saveEdit: (draft: string) => editing && !saving && save(editing, draft),
    saving,
    failure,
    remove: () => removal.mutate(),
    restore: () => restoring.mutate(),
    moving: removal.isPending || restoring.isPending,
  }
}

/** Copies the answer and says so for a moment. */
export function useCopy(active: Question | undefined) {
  const { say } = useToast()
  const [copied, setCopied] = useState<string>()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    if (!active) return
    try {
      await navigator.clipboard.writeText(copyText(active))
      setCopied(active.id)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(undefined), 1_800)
    } catch {
      say('The browser did not allow copying.')
    }
  }
  return { copy, copyLabel: active && copied === active.id ? 'Copied' : 'Copy' }
}
