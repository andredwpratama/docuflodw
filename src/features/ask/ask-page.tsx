import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { documentQuery, type OpenDocument, questionsQuery } from '@/api/queries'
import { LoadingPage } from '@/components/loading-page'
import { Trouble } from '@/components/trouble'
import { usePhone } from '@/components/use-media'
import { useTitle } from '@/components/use-title'
import type { Question } from '@/lib/api-types'
import { AskDesktop } from './desktop'
import { Announcer } from './parts'
import { AskPhone } from './phone'
import { useAsk } from './use-ask'

export function AskPage() {
  const { documentId } = useParams({ from: '/signed-in/documents/$documentId/ask' })
  const document = useQuery(documentQuery(documentId))
  const questions = useQuery(questionsQuery(documentId))
  useTitle(document.data?.name)
  if (document.data && questions.data) {
    return <Loaded key={documentId} document={document.data} questions={questions.data} />
  }
  const error = document.error ?? questions.error
  return error ? <Trouble error={error} /> : <LoadingPage page="ask" />
}

function Loaded({ document, questions }: { document: OpenDocument; questions: Question[] }) {
  const ask = useAsk(document, questions)
  const phone = usePhone()
  const client = useQueryClient()
  const { id } = document
  const removed = useRef(false)
  useEffect(() => {
    removed.current = ask.view === 'removed'
  }, [ask.view])
  // Leaving the page of a removed document forgets it.
  useEffect(
    () => () => {
      if (!removed.current) return
      for (const name of ['document', 'questions', 'extraction'])
        client.removeQueries({ queryKey: [name, id] })
    },
    [client, id],
  )
  return (
    <>
      <Announcer ask={ask} />
      {phone ? <AskPhone ask={ask} /> : <AskDesktop ask={ask} />}
    </>
  )
}
