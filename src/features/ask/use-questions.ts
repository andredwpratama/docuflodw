/** Asking, clearing and what the cache holds. The answers stay right when the page is left midway. */
import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { ApiError, api, explain } from '@/api/client'
import { type OpenDocument, questionsQuery, useSetBalance } from '@/api/queries'
import { useToast } from '@/components/toast'
import type { AskRequest, AskResponse, Question, SaveQuestion } from '@/lib/api-types'
import { fastScan } from '@/lib/fast-scan'
import { askPassages } from '@/lib/passages'
import type { Mode, Paragraph } from '@/lib/types'

/** A question that has no row in the database yet. */
const LOCAL = 'local-'
export const isLocal = (id: string) => id.startsWith(LOCAL)
const localId = () => LOCAL + crypto.randomUUID()
const serverId = (id: string) => (isLocal(id) ? undefined : id)

const failed = (id: string, request: AskRequest): Question => ({
  id,
  question: request.question,
  mode: 'deep',
  status: 'failed',
  short: '',
  citations: [],
  near: request.near,
  paragraphsRead: request.passages.map((p) => p.number),
  textVersion: request.textVersion,
  createdAt: new Date().toISOString(),
})

type Deep = { id: string; request: AskRequest }
type Save = { id: string; body: SaveQuestion }

export function useQuestions(
  document: OpenDocument,
  paragraphs: Paragraph[],
  /** `from` is the id the answer had while it was on its way. */
  onAnswer: (from: string, question: Question) => void,
) {
  const client = useQueryClient()
  const { say, hide } = useToast()
  const setBalance = useSetBalance()
  const documentId = document.id
  const path = `/api/documents/${documentId}`
  const key = questionsQuery(documentId).queryKey
  const deepKey = ['ask', documentId]

  /** Replaces the answer with this id, or adds it at the end. */
  const put = useCallback(
    (id: string, question: Question) =>
      client.setQueryData(questionsQuery(documentId).queryKey, (list = []) =>
        list.some((q) => q.id === id) ? list.map((q) => (q.id === id ? question : q)) : [...list, question],
      ),
    [client, documentId],
  )

  const deep = useMutation({
    mutationKey: deepKey,
    mutationFn: ({ request }: Deep) => api.send<AskResponse>('POST', `${path}/ask`, request),
    onSuccess: ({ question, balance }, { id }) => {
      setBalance(balance)
      put(id, question)
      onAnswer(id, question)
    },
    onError: async (error, { id, request }) => {
      if (error instanceof ApiError) setBalance(error.balance)
      // The Worker may have saved the question, or even the answer, before the reply was lost.
      const before = client.getQueryData(key) ?? []
      const now = await api.get<Question[]>(`${path}/questions`).catch(() => [])
      const old = before.find((q) => q.id === id)
      const saved = now.findLast((q) =>
        old ? q.id === id && JSON.stringify(q) !== JSON.stringify(old) : !before.some((b) => b.id === q.id),
      )
      const question = saved?.question === request.question ? saved : failed(id, request)
      put(id, question)
      onAnswer(id, question)
    },
  })

  // One at a time, so the history keeps the order in which things were asked and cleared.
  const scope = { id: `questions-${documentId}` }
  const save = useMutation({
    scope,
    mutationFn: ({ body }: Save) => api.send<Question>('POST', `${path}/questions`, body),
    onSuccess: (question, { id }) => {
      put(id, question)
      onAnswer(id, question)
    },
    onError: () => say('This answer could not be saved. It is gone when you leave.'),
  })
  const restore = useMutation({
    scope,
    mutationFn: () => api.send<Question[]>('POST', `${path}/questions/restore`),
    onSuccess: (list) => client.setQueryData(key, list),
    onError: (error) => {
      say(`The questions did not come back. ${explain(error)}`)
      void client.invalidateQueries({ queryKey: key })
    },
  })
  const clearing = useMutation({
    scope,
    mutationFn: (_kept: { kept: Question[] }) => api.send<void>('DELETE', `${path}/questions`),
    onError: (error, { kept }) => {
      client.setQueryData(key, kept)
      say(`The questions were not cleared. ${explain(error)}`)
    },
  })

  const pending = useMutationState({
    filters: { mutationKey: deepKey, status: 'pending' },
    select: (mutation) => mutation.state.variables as Deep,
  })[0]

  const { mutate: askDeep } = deep
  const { mutate: saveAnswer } = save
  /** Returns the id to show. `replace` answers an earlier question again, in its place. */
  const ask = useCallback(
    (question: string, mode: Mode, replace?: string): Question => {
      hide()
      const id = replace ?? localId()
      const base = { id: serverId(id), question, textVersion: document.textVersion }
      const { passages, near } =
        mode === 'deep' ? askPassages(paragraphs, question) : { passages: [], near: [] }
      if (passages.length) {
        const request: AskRequest = { ...base, passages, near }
        askDeep({ id, request })
        return failed(id, request)
      }
      const found =
        mode === 'fast'
          ? fastScan(paragraphs, question)
          : { status: 'missing' as const, short: '', citations: [], near }
      const body: SaveQuestion = {
        ...base,
        ...found,
        mode,
        status: found.status === 'done' ? 'done' : 'missing',
      }
      const shown: Question = { ...body, id, paragraphsRead: [], createdAt: new Date().toISOString() }
      put(id, shown)
      saveAnswer({ id, body })
      return shown
    },
    [document.textVersion, paragraphs, put, askDeep, saveAnswer, hide],
  )

  const clear = () => {
    const kept = client.getQueryData(key) ?? []
    client.setQueryData(key, [])
    clearing.mutate({ kept })
    say('Questions cleared', () => {
      client.setQueryData(key, kept)
      restore.mutate()
    })
  }

  return { ask, clear, pending }
}
