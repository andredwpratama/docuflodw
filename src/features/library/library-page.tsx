import { useCallback, useRef, useState } from 'react'
import { TopBar } from '@/components/top-bar'
import { useTitle } from '@/components/use-title'
import { type NewDocument, useLibraryActions } from './actions'
import { AddPanel, type AddPanelHandle } from './add-panel'
import { Shelf } from './shelf'

export function LibraryPage() {
  useTitle('Library')
  const [query, setQuery] = useState('')
  const panel = useRef<AddPanelHandle>(null)
  const { add, remove } = useLibraryActions()
  // A new folder must be on the shelf to be seen, whatever was being searched.
  const addAndShow = useCallback(
    async (document: NewDocument) => {
      await add(document)
      setQuery('')
    },
    [add],
  )

  return (
    <div className="flex h-dvh min-h-[860px] flex-col overflow-hidden bg-ice text-ink max-[1081px]:h-auto max-[1081px]:min-h-dvh max-[1081px]:overflow-x-clip max-[1081px]:overflow-y-visible">
      <TopBar tone="ice" page="library" />
      <main className="on-sheet flex min-h-0 flex-1 gap-[34px] max-[1081px]:flex-col">
        <Shelf
          query={query}
          onQuery={setQuery}
          onRemove={(document) => void remove(document)}
          onAdd={(how) => panel.current?.show(how)}
        />
        <AddPanel ref={panel} onAdd={addAndShow} />
      </main>
    </div>
  )
}
