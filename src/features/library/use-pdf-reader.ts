import { useEffect, useRef, useState } from 'react'
import { explain } from '@/api/client'
import { MAX_CHARACTERS } from '@/lib/limits'
import { facts, toStored } from '@/lib/split'
import type { NewDocument } from './actions'
import { nameFromFile } from './format'
import { PdfError, readPdf } from './read-pdf'

export type Reading =
  | { at: 'idle' }
  | { at: 'reading'; file: string; read: number; total: number; saving: boolean }
  | { at: 'scan' | 'locked' | 'broken' }
  | { at: 'long'; characters: number }
  | { at: 'failed'; message: string; document: NewDocument }

export function usePdfReader(onAdd: (document: NewDocument) => Promise<void>) {
  const [state, setState] = useState<Reading>({ at: 'idle' })
  const current = useRef<AbortController>(null)
  const saving = useRef(false)
  useEffect(() => () => current.current?.abort(), [])

  const save = async (document: NewDocument) => {
    const pages = document.pages ?? 0
    saving.current = true
    setState({ at: 'reading', file: `${document.name}.pdf`, read: pages, total: pages, saving: true })
    try {
      await onAdd(document)
      setState({ at: 'idle' })
    } catch (error) {
      setState({ at: 'failed', message: explain(error), document })
    } finally {
      saving.current = false
    }
  }

  const read = async (file: File) => {
    if (saving.current) return
    current.current?.abort()
    const controller = new AbortController()
    current.current = controller
    const { signal } = controller
    const reading = (done: number, total: number) =>
      setState({ at: 'reading', file: file.name, read: done, total, saving: false })
    reading(0, 0)
    try {
      const { blocks, pages } = await readPdf(file, {
        signal,
        onProgress: (done, total) => !signal.aborted && reading(done, total),
      })
      if (signal.aborted) return
      if (!blocks.length) return setState({ at: 'scan' })
      const characters = Math.max(toStored(blocks).text.length, facts(blocks).characters)
      if (characters > MAX_CHARACTERS) return setState({ at: 'long', characters })
      await save({ name: nameFromFile(file.name), source: 'pdf', pages, blocks })
    } catch (error) {
      if (!signal.aborted) setState({ at: error instanceof PdfError ? error.code : 'broken' })
    }
  }

  /** Stops reading and clears the panel. A save that has started is left to finish. */
  const stop = () => {
    if (saving.current) return
    current.current?.abort()
    setState({ at: 'idle' })
  }

  return { state, read, stop, save }
}
