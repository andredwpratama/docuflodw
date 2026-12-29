import { type DragEvent, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { cn } from '@/components/cn'
import { Choice } from '@/components/ui/choice'
import type { NewDocument } from './actions'
import { PasteForm } from './paste-form'
import { PdfPanel } from './pdf-panel'
import { usePdfReader } from './use-pdf-reader'

type How = 'paste' | 'pdf'
export type AddPanelHandle = { show: (how: How) => void }

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')

export function AddPanel({
  ref,
  onAdd,
}: {
  ref: Ref<AddPanelHandle>
  onAdd: (document: NewDocument) => Promise<void>
}) {
  const [how, setHow] = useState<How>('paste')
  const [over, setOver] = useState(false)
  const reader = usePdfReader(onAdd)
  const chooseRef = useRef<HTMLButtonElement>(null)

  const change = (next: How) => {
    if (next === 'paste') reader.stop()
    setHow(next)
  }
  useImperativeHandle(ref, () => ({
    show: (next) => {
      flushSync(() => change(next))
      if (next === 'paste') document.getElementById('doc-name')?.focus()
      else chooseRef.current?.focus()
    },
  }))

  return (
    // Dropping a file is an extra: Choose PDF does the same from the keyboard.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section
      aria-label="Add a document"
      onDragOver={(event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        setOver(false)
        const file = event.dataTransfer.files[0]
        if (!file) return
        setHow('pdf')
        void reader.read(file)
      }}
      className={cn(
        'on-blue slim flex min-h-0 flex-[0_0_412px] flex-col gap-5 overflow-x-hidden overflow-y-auto rounded-tl-[36px] bg-ink px-10 pt-9 pb-8 text-white',
        'max-[1081px]:flex-none max-[1081px]:rounded-t-[28px] max-md:px-5',
        over && 'outline-3 -outline-offset-12 outline-ice outline-dashed',
      )}
    >
      <h2 className="font-display text-[40px] leading-[1.02] tracking-[-0.02em]">Add a document</h2>
      <Choice
        name="how"
        legend="Where the text comes from"
        tone="ink"
        value={how}
        onChange={change}
        options={[
          { value: 'paste', label: 'Paste text' },
          { value: 'pdf', label: 'Upload PDF' },
        ]}
        className="rounded-2xl"
        optionClassName="min-h-12 gap-2.5 rounded-xl px-3.5"
      />
      <PasteForm hidden={how !== 'paste'} onAdd={onAdd} />
      {how === 'pdf' && <PdfPanel reader={reader} onPaste={() => change('paste')} chooseRef={chooseRef} />}
    </section>
  )
}
