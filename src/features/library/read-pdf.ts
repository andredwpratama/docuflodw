/** Reads a PDF in the browser with pdf.js. The file never leaves this computer. */
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { itemsToBlocks, type PdfItem } from '@/lib/pdf-text'
import type { Block } from '@/lib/types'

export class PdfError extends Error {
  constructor(readonly code: 'locked' | 'broken') {
    super(code)
  }
}

export async function readPdf(
  file: File,
  options: { signal: AbortSignal; onProgress: (read: number, total: number) => void },
): Promise<{ blocks: Block[]; pages: number }> {
  const { signal, onProgress } = options
  const { getDocument, GlobalWorkerOptions, Util } = await import('pdfjs-dist')
  GlobalWorkerOptions.workerSrc = workerUrl
  const data = new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()

  // Text only: nothing is drawn, so no fonts, images or WebAssembly are fetched.
  const task = getDocument({
    data,
    useWasm: false,
    useWorkerFetch: false,
    disableFontFace: true,
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
    verbosity: 0,
  })
  const stop = () => void task.destroy()
  signal.addEventListener('abort', stop)
  try {
    const document = await task.promise
    const pages: PdfItem[][] = []
    /** pdf.js names fonts by number. The real name says whether a line is bold. */
    const fonts = new Map<string, string>()
    onProgress(0, document.numPages)
    for (let n = 1; n <= document.numPages; n += 1) {
      const page = await document.getPage(n)
      const view = page.getViewport({ scale: 1 })
      const content = await page.getTextContent()
      const words = content.items.filter((item) => 'str' in item)

      const unnamed = new Set(words.map((w) => w.fontName).filter((id) => !fonts.has(id)))
      if (unnamed.size) {
        await page.getOperatorList()
        for (const id of unnamed) {
          const font = page.commonObjs.has(id) ? (page.commonObjs.get(id) as { name?: string }) : undefined
          fonts.set(id, font?.name ?? id)
        }
      }

      pages.push(
        words.flatMap((word) => {
          const [a, b, c, d, x, y] = Util.transform(view.transform, word.transform) as number[]
          // Text set sideways is a stamp or a margin note.
          if (Math.abs(b!) > Math.abs(a!)) return []
          return {
            text: word.str,
            x: x!,
            y: view.height - y!,
            width: word.width,
            height: Math.hypot(c!, d!),
            fontName: fonts.get(word.fontName) ?? word.fontName,
            hasEOL: word.hasEOL,
          }
        }),
      )
      page.cleanup()
      signal.throwIfAborted()
      onProgress(n, document.numPages)
    }
    return { blocks: itemsToBlocks(pages), pages: pages.length }
  } catch (error) {
    signal.throwIfAborted()
    const name = error instanceof Error ? error.name : ''
    throw new PdfError(name === 'PasswordException' ? 'locked' : 'broken')
  } finally {
    signal.removeEventListener('abort', stop)
    void task.destroy()
  }
}
