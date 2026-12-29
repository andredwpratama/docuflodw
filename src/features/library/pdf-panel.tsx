import { type Ref, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { count } from './format'
import { PictureArt, TextArt } from './pdf-art'
import { TooLong } from './too-long'
import type { Reading, usePdfReader } from './use-pdf-reader'

const UNREADABLE = {
  scan: [
    'Only pictures inside',
    'This PDF is a scan, so there is no text to read. Export it again with text recognition, or paste the text.',
  ],
  locked: [
    'This PDF is locked',
    'It needs a password to open, so its text cannot be read. Save a copy without the password, or paste the text.',
  ],
  broken: [
    'This file does not open',
    'It is not a PDF, or it is damaged. Export it again, or paste the text.',
  ],
} as const

export function PdfPanel(props: {
  reader: ReturnType<typeof usePdfReader>
  onPaste: () => void
  chooseRef: Ref<HTMLButtonElement>
}) {
  const { state, read, stop, save } = props.reader
  const input = useRef<HTMLInputElement>(null)
  const choose = () => input.current?.click()
  const picker = (
    <input
      ref={input}
      type="file"
      accept="application/pdf"
      hidden
      onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) void read(file)
      }}
    />
  )
  if (state.at === 'long') {
    return (
      <>
        {picker}
        <TooLong characters={state.characters} action="Choose another" onAction={choose} />
      </>
    )
  }
  const unreadable = state.at === 'scan' || state.at === 'locked' || state.at === 'broken'
  return (
    <div className="flex min-h-[380px] flex-1 flex-col justify-between gap-5">
      {picker}
      {unreadable ? <PictureArt /> : <TextArt />}
      {state.at === 'idle' && (
        <>
          <p>Drop a PDF here or choose one. It is read in your browser and only its text is saved.</p>
          <Button ref={props.chooseRef} tone="add" size="lg" onClick={choose}>
            Choose PDF
          </Button>
        </>
      )}
      {state.at === 'reading' && <Progress {...state} onStop={stop} />}
      {unreadable && (
        <>
          <div role="alert">
            <p className="mb-2 font-display text-[30px] leading-[1.05]">{UNREADABLE[state.at][0]}</p>
            <p>{UNREADABLE[state.at][1]}</p>
          </div>
          <div className="flex gap-2">
            <Button tone="add" size="lg" className="flex-1 text-base" onClick={props.onPaste}>
              Paste text
            </Button>
            <Button
              tone="outlineWhite"
              size="lg"
              className="h-to-deep flex-1 text-base font-bold"
              onClick={choose}
            >
              Try another
            </Button>
          </div>
        </>
      )}
      {state.at === 'failed' && (
        <>
          <p role="alert" className="on-light rounded-2xl bg-hot-soft px-4 py-3 text-ink">
            {state.message}
          </p>
          <div className="flex gap-2">
            <Button
              tone="add"
              size="lg"
              className="flex-1 text-base"
              onClick={() => void save(state.document)}
            >
              Try again
            </Button>
            <Button
              tone="outlineWhite"
              size="lg"
              className="h-to-deep flex-1 text-base font-bold"
              onClick={choose}
            >
              Choose another
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

type ProgressProps = Extract<Reading, { at: 'reading' }> & { onStop: () => void }

function Progress({ file, read, total, saving, onStop }: ProgressProps) {
  const bars = Math.min(Math.max(total, 1), 16)
  const lit = total ? Math.round((read / total) * bars) : 0
  return (
    <>
      <div role="status">
        <p className="font-display text-[56px] leading-none">
          {total ? `${count(read)} of ${count(total)}` : 'Opening'}
        </p>
        <p className="mt-1 mb-3 wrap-anywhere">
          {total ? 'pages read from ' : ''}
          {file}
        </p>
        <div
          role="progressbar"
          aria-label="Pages read"
          aria-valuemin={0}
          aria-valuemax={total || 1}
          aria-valuenow={read}
          className="grid h-[58px] auto-cols-fr grid-flow-col gap-1.5"
        >
          {Array.from({ length: bars }, (_, bar) => (
            <span key={bar} className={`rounded-[3px] ${bar < lit ? 'bg-hot' : 'bg-spent'}`} />
          ))}
        </div>
      </div>
      <Button
        tone="outlineWhite"
        size="lg"
        className="h-to-deep font-bold"
        disabled={saving}
        onClick={onStop}
      >
        {saving ? 'Saving…' : 'Stop'}
      </Button>
    </>
  )
}
