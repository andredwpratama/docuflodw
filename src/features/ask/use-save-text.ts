import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, explain } from '@/api/client'
import { documentQuery, documentsQuery, type OpenDocument } from '@/api/queries'
import type { DocumentSummary, UpdateText } from '@/lib/api-types'
import { MAX_CHARACTERS } from '@/lib/limits'
import { editText, facts, openingOf, toStored } from '@/lib/split'
import type { Block } from '@/lib/types'

type Edit = { from: OpenDocument; blocks: Block[] }

/** `from` is the document as it was when editing began, so a change made elsewhere is noticed. */
export function useSaveText(onSaved: () => void) {
  const client = useQueryClient()
  const [refusal, setRefusal] = useState<string>()
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: ({ from, blocks }: Edit) => {
      const { text, marks } = toStored(blocks)
      const { paragraphs, characters } = facts(blocks)
      const meta: UpdateText = {
        textVersion: from.textVersion,
        pages: from.pages,
        paragraphs,
        characters,
        opening: openingOf(blocks),
        marks,
      }
      return api.sendText<DocumentSummary>('PUT', `/api/documents/${from.id}/text`, meta, text)
    },
    onSuccess: (summary, { from, blocks }) => {
      const { paragraphs, characters, opening, textVersion } = summary
      client.setQueryData(documentQuery(from.id).queryKey, {
        ...from,
        paragraphs,
        characters,
        opening,
        textVersion,
        marks: toStored(blocks).marks,
        blocks,
      })
      void client.invalidateQueries({ queryKey: documentsQuery.queryKey })
      onSaved()
    },
  })

  const save = (from: OpenDocument, draft: string) => {
    const blocks = editText(from.blocks, draft)
    const { paragraphs, characters } = facts(blocks)
    const { text } = toStored(blocks)
    const over = Math.max(text.length, characters) - MAX_CHARACTERS
    setRefusal(undefined)
    if (!paragraphs) return setRefusal('Keep at least one paragraph, or remove the document.')
    if (over > 0) {
      const limit = MAX_CHARACTERS.toLocaleString('en-US')
      return setRefusal(`${over.toLocaleString('en-US')} characters too many. A document can hold ${limit}.`)
    }
    // Nothing changed: earlier answers keep their sources.
    if (text === toStored(from.blocks).text) return onSaved()
    mutate({ from, blocks })
  }
  const forget = () => {
    setRefusal(undefined)
    reset()
  }
  return { save, forget, saving: isPending, failure: refusal ?? (error ? explain(error) : undefined) }
}
