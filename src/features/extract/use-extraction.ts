/** The fields and rows of one document. The query cache is the working copy, saved behind the scenes. */
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ApiError, api, explain } from '@/api/client'
import { extractionQuery, type OpenDocument } from '@/api/queries'
import { useToast } from '@/components/toast'
import type { Extraction, SaveExtraction } from '@/lib/api-types'
import type { ExtractMode } from '@/lib/types'
import { Saver } from './saver'
import { starter } from './words'

/** Belongs to one document: the page makes a new one when the document changes. */
export function useExtractionStore(document: OpenDocument) {
  const client = useQueryClient()
  const { say } = useToast()
  const [store] = useState(() => {
    const { id } = document
    const read = (mode: ExtractMode): Extraction =>
      client.getQueryData(extractionQuery(id, mode).queryKey) ?? starter(mode, document.textVersion)
    const send = (mode: ExtractMode) => {
      const { itemName, fields, rows, ranWith, paragraphsRead, textVersion } = read(mode)
      const body: SaveExtraction = { itemName, fields, rows, ranWith, paragraphsRead, textVersion }
      return api.send('PUT', `/api/documents/${id}/extractions/${mode}`, body)
    }
    const onFail = (error: unknown, first: boolean) => {
      const again = error instanceof ApiError && ['offline', 'server'].includes(error.code)
      if (first) say(`Your changes are not saved. ${again ? 'Trying again soon.' : explain(error)}`)
      return again
    }
    const savers = {
      item: new Saver(() => send('item'), onFail),
      document: new Saver(() => send('document'), onFail),
    }
    return {
      /** `now` for what must not be lost, such as a settled value. Typing waits a moment. */
      change: (mode: ExtractMode, edit: (e: Extraction) => Extraction, now = false) => {
        client.setQueryData(extractionQuery(id, mode).queryKey, edit(read(mode)))
        savers[mode].touch(now)
      },
      flush: () => {
        void savers.item.flush()
        void savers.document.flush()
      },
      busy: () => savers.item.busy || savers.document.busy,
    }
  })

  useEffect(() => {
    const onHide = () => {
      if (window.document.visibilityState === 'hidden') store.flush()
    }
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!store.busy()) return
      store.flush()
      event.preventDefault()
    }
    window.document.addEventListener('visibilitychange', onHide)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('beforeunload', onLeave)
      store.flush()
    }
  }, [store])

  return store
}
