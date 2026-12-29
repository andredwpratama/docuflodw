import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { ApiError } from '@/api/client'
import { documentsQuery } from '@/api/queries'
import type { DocumentSummary } from '@/lib/api-types'
import { Folder, LeadFolder } from './folders'
import { count, matches, plural } from './format'
import { EmptyShelf, LoadFailed, LoadingShelf, NoMatch } from './shelf-states'

export function Shelf(props: {
  query: string
  onQuery: (query: string) => void
  onRemove: (document: DocumentSummary) => void
  onAdd: (how: 'paste' | 'pdf') => void
}) {
  const { data, error, isFetching, refetch } = useQuery(documentsQuery)
  const q = props.query.trim().toLowerCase()
  const shown = data?.filter((d) => !q || matches(d, q)) ?? []
  const focusAfter = useFocusAfterRemoval(data)

  const remove = (document: DocumentSummary) => {
    const at = shown.findIndex((d) => d.id === document.id)
    focusAfter(document.id, (shown[at + 1] ?? shown[at - 1])?.id)
    props.onRemove(document)
  }

  return (
    <section
      aria-label="Documents"
      className="slim flex min-w-0 flex-1 flex-col gap-6 overflow-y-auto pt-3 pr-1.5 pb-10 pl-14 max-[1081px]:flex-none max-[1081px]:overflow-visible max-[1081px]:pr-8 max-md:px-5"
    >
      {!data ? (
        error ? (
          <LoadFailed
            text={
              error instanceof ApiError && error.code === 'offline'
                ? 'Check your connection and try again. What you saved is safe.'
                : 'Something went wrong on our side. What you saved is safe.'
            }
            retrying={isFetching}
            onRetry={() => void refetch()}
          />
        ) : (
          <LoadingShelf />
        )
      ) : data.length === 0 ? (
        <EmptyShelf onAdd={props.onAdd} />
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <h1
              id="shelf-title"
              tabIndex={-1}
              className="font-display text-[64px] leading-none tracking-[-0.035em] outline-none max-md:text-[10vw]"
            >
              {q ? `${count(shown.length)} of ${count(data.length)} match` : plural(data.length, 'document')}
            </h1>
            <label className="flex flex-[0_1_300px] flex-col gap-1 text-sm max-md:flex-[1_1_100%]">
              Search names and opening lines
              <input
                type="search"
                value={props.query}
                onChange={(event) => props.onQuery(event.target.value)}
                className="h-12 w-full rounded-[14px] border-2 border-edge bg-white px-4 text-base"
              />
            </label>
          </div>
          {shown.length > 0 ? (
            <div className="grid flex-1 auto-rows-[minmax(204px,1fr)] grid-cols-3 gap-5 max-[1081px]:grid-cols-2 max-md:auto-rows-auto max-md:grid-cols-1">
              <LeadFolder key={shown[0]!.id} document={shown[0]!} onRemove={remove} />
              {shown.slice(1).map((d) => (
                <Folder key={d.id} document={d} onRemove={remove} />
              ))}
            </div>
          ) : (
            <NoMatch onClear={() => props.onQuery('')} />
          )}
        </>
      )}
    </section>
  )
}

/** A removed folder takes the focus with it: hand it to the next one, or to the headline. */
function useFocusAfterRemoval(data: DocumentSummary[] | undefined) {
  const pending = useRef<{ removed: string; next?: string } | null>(null)
  const [, setAsked] = useState(0)
  useEffect(() => {
    const wanted = pending.current
    if (!wanted || data?.some((d) => d.id === wanted.removed)) return
    pending.current = null
    if (document.activeElement && document.activeElement !== document.body) return
    const next =
      wanted.next && document.querySelector<HTMLElement>(`[data-folder="${CSS.escape(wanted.next)}"]`)
    ;(next || document.getElementById('shelf-title'))?.focus()
  })
  return (removed: string, next?: string) => {
    pending.current = { removed, next }
    setAsked((n) => n + 1)
  }
}
