/** Adding and removing documents. Lives in the page, so an Undo still works after a folder is gone. */
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { api, explain } from '@/api/client'
import { documentsQuery } from '@/api/queries'
import { useToast } from '@/components/toast'
import type { CreateDocument, DocumentSummary } from '@/lib/api-types'
import { facts, openingOf, toStored } from '@/lib/split'
import type { Block } from '@/lib/types'

export type NewDocument = {
  name: string
  source: CreateDocument['source']
  pages: number | null
  blocks: Block[]
}

export function useLibraryActions() {
  const client = useQueryClient()
  const { say } = useToast()
  const key = documentsQuery.queryKey

  const refresh = useCallback(() => void client.invalidateQueries({ queryKey: key }), [client, key])

  /** Takes a folder off the shelf at once. Resolves to what puts it back, and whether the server agreed. */
  const drop = useCallback(
    async (document: DocumentSummary) => {
      await client.cancelQueries({ queryKey: key })
      const at = client.getQueryData(key)?.findIndex((d) => d.id === document.id) ?? 0
      const takeOff = () => client.setQueryData(key, (list) => list?.filter((d) => d.id !== document.id))
      const putBack = () =>
        client.setQueryData(
          key,
          (list) => list && list.filter((d) => d.id !== document.id).toSpliced(at, 0, document),
        )
      takeOff()
      const done = api.send('DELETE', `/api/documents/${document.id}`).then(
        () => {
          client.removeQueries({ queryKey: ['document', document.id] })
          refresh()
          return true
        },
        (error: unknown) => {
          putBack()
          refresh()
          say(`${document.name} was not removed. ${explain(error)}`)
          return false
        },
      )
      const restore = async () => {
        if (!(await done)) return
        putBack()
        try {
          await api.send('POST', `/api/documents/${document.id}/restore`)
        } catch (error) {
          takeOff()
          say(`${document.name} was not restored. ${explain(error)}`)
        }
        refresh()
      }
      return { done, restore }
    },
    [client, key, say, refresh],
  )

  const remove = useCallback(
    async (document: DocumentSummary) => {
      const { restore } = await drop(document)
      say(`${document.name} removed`, () => void restore())
    },
    [drop, say],
  )

  /** Rejects when it could not be saved, so the caller keeps what was typed. */
  const add = useCallback(
    async ({ name, source, pages, blocks }: NewDocument) => {
      const { text, marks } = toStored(blocks)
      const { paragraphs, characters } = facts(blocks)
      const meta: CreateDocument = {
        name,
        source,
        pages,
        paragraphs,
        characters,
        opening: openingOf(blocks),
        marks,
      }
      const summary = await api.sendText<DocumentSummary>('POST', '/api/documents', meta, text)
      await client.cancelQueries({ queryKey: key })
      client.setQueryData(key, (list) => list && [summary, ...list])
      refresh()
      say(`${summary.name} added`, () => void drop(summary))
    },
    [client, key, say, refresh, drop],
  )

  return useMemo(() => ({ add, remove }), [add, remove])
}
