import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import type { Balance, DocumentMeta, DocumentSummary, Extraction, Me, Question } from '@/lib/api-types'
import { buildBlocks } from '@/lib/split'
import type { ExtractMode } from '@/lib/types'
import { api } from './client'

export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: ({ signal }) => api.get<Me>('/api/me', signal),
  staleTime: 60_000,
})

export const documentsQuery = queryOptions({
  queryKey: ['documents'],
  queryFn: ({ signal }) => api.get<DocumentSummary[]>('/api/documents', signal),
})

export const documentQuery = (id: string) =>
  queryOptions({
    queryKey: ['document', id],
    queryFn: async ({ signal }) => {
      const { meta, text } = await api.getText<DocumentMeta>(`/api/documents/${id}`, signal)
      return { ...meta, blocks: buildBlocks(text, meta.marks) }
    },
    staleTime: 60_000,
  })
export type OpenDocument = Awaited<ReturnType<NonNullable<ReturnType<typeof documentQuery>['queryFn']>>>

export const questionsQuery = (id: string) =>
  queryOptions({
    queryKey: ['questions', id],
    queryFn: ({ signal }) => api.get<Question[]>(`/api/documents/${id}/questions`, signal),
    staleTime: 60_000,
  })

export const extractionQuery = (id: string, mode: ExtractMode) =>
  queryOptions({
    queryKey: ['extraction', id, mode],
    queryFn: ({ signal }) => api.get<Extraction | null>(`/api/documents/${id}/extractions/${mode}`, signal),
    staleTime: 60_000,
  })

/** Puts the balance an AI call returned into `me`, so the top bar follows at once. */
export function useSetBalance() {
  const client = useQueryClient()
  return useCallback(
    (balance: Balance | undefined) => {
      if (balance) client.setQueryData(meQuery.queryKey, (me) => me && { ...me, balance })
    },
    [client],
  )
}

/** The signed-in person. Asks again once the allowance resets. */
export function useMe() {
  const query = useQuery(meQuery)
  const { refetch } = query
  const resetsAt = query.data?.balance.resetsAt
  useEffect(() => {
    if (!resetsAt) return
    const wait = new Date(resetsAt).getTime() - Date.now() + 2_000
    const timer = setTimeout(() => void refetch(), Math.max(wait, 60_000))
    return () => clearTimeout(timer)
  }, [resetsAt, refetch])
  return query.data
}
