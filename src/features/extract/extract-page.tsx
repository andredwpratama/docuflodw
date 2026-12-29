import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { documentQuery, extractionQuery, type OpenDocument } from '@/api/queries'
import { LoadingPage } from '@/components/loading-page'
import { TopBar } from '@/components/top-bar'
import { Trouble } from '@/components/trouble'
import { useTitle } from '@/components/use-title'
import type { Extraction } from '@/lib/api-types'
import type { ExtractMode } from '@/lib/types'
import { NoRows, RunFailed } from './empty'
import { Rows } from './rows'
import { Setup } from './setup'
import { Stage } from './stage'
import { useExtract } from './use-extract'

/** The cache is the working copy, so nothing may load over it while someone types. */
const KEEP = { staleTime: Number.POSITIVE_INFINITY, refetchOnWindowFocus: false, refetchOnReconnect: false }

export function ExtractPage() {
  const { documentId } = useParams({ from: '/signed-in/documents/$documentId/extract' })
  const document = useQuery(documentQuery(documentId))
  const item = useQuery({ ...extractionQuery(documentId, 'item'), ...KEEP })
  const whole = useQuery({ ...extractionQuery(documentId, 'document'), ...KEEP })
  useTitle(document.data && `Extract from ${document.data.name}`)
  if (document.data && item.data !== undefined && whole.data !== undefined) {
    return (
      <Loaded key={documentId} document={document.data} saved={{ item: item.data, document: whole.data }} />
    )
  }
  const error = document.error ?? item.error ?? whole.error
  return error ? <Trouble error={error} /> : <LoadingPage page="extract" />
}

function Loaded(props: { document: OpenDocument; saved: Record<ExtractMode, Extraction | null> }) {
  const extract = useExtract(props.document, props.saved)
  const table = extract.rows !== null && extract.rows.length > 0 && !extract.running
  return (
    <div className="flex h-dvh min-h-[780px] flex-col overflow-hidden bg-cobalt max-[1081px]:h-auto max-[1081px]:min-h-dvh max-[1081px]:overflow-x-clip max-[1081px]:overflow-y-visible">
      <TopBar tone="cobalt" page="extract" />
      <main className="flex min-h-0 flex-1 max-[1081px]:flex-col">
        <Setup extract={extract} />
        <div className="on-blue flex min-w-0 flex-1 flex-col">
          {table ? (
            <>
              {extract.failure && <RunFailed extract={extract} compact />}
              <Stage extract={extract} />
              <Rows extract={extract} />
            </>
          ) : (
            <NoRows extract={extract} />
          )}
        </div>
      </main>
    </div>
  )
}
