import { type KeyboardEvent, type RefObject, useRef } from 'react'
import { PaperClip } from '@/components/art'
import { TopBar } from '@/components/top-bar'
import { Button } from '@/components/ui/button'
import { MAX_QUESTION } from '@/lib/limits'
import { facts } from '@/lib/split'
import { Answer } from './answer'
import { DocumentText, EDIT_FORM, EditText } from './document-text'
import { ModeChoice, placeholder, Removed } from './parts'
import { Ribbon } from './ribbon'
import type { Ask } from './use-ask'
import { useShowFocus } from './use-show-focus'
import { plural } from './words'

export function AskDesktop({ ask }: { ask: Ask }) {
  const stage = useRef<HTMLElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const answer = useRef<HTMLDivElement>(null)
  useShowFocus(ask, text)
  return (
    <div className="flex h-dvh min-h-[780px] flex-col overflow-hidden bg-cobalt max-[1081px]:h-auto max-[1081px]:min-h-dvh">
      <TopBar tone="cobalt" page="ask" />
      <main
        ref={stage}
        className="relative flex min-h-0 flex-1 gap-[104px] pt-5 pr-12 pl-14 max-[1081px]:flex-col-reverse max-[1081px]:gap-10 max-[1081px]:px-4 max-[1081px]:pt-2"
      >
        <Sheet ask={ask} text={text} />
        <Ribbon ask={ask} stage={stage} text={text} answer={answer} />
        <section
          aria-label="Questions and answers"
          className="on-blue relative z-[3] flex min-w-0 flex-1 flex-col justify-between gap-5 pb-7 text-white max-[1081px]:pb-0"
        >
          <Answer ask={ask} ref={answer} />
          <Composer ask={ask} />
        </section>
      </main>
    </div>
  )
}

const quiet = 'min-h-11 rounded-[10px] px-3 text-[15px]'

function Sheet({ ask, text }: { ask: Ask; text: RefObject<HTMLDivElement | null> }) {
  const { document } = ask
  const { paragraphs, characters, tokens } = facts(document.blocks)
  const kind = document.source === 'pdf' ? `PDF, ${plural(document.pages ?? 1, 'page')}` : 'Pasted text'
  return (
    <section
      aria-label="Document"
      className="relative min-w-0 flex-[0_0_40vw] text-ink max-[1081px]:h-[640px] max-[1081px]:w-full max-[1081px]:flex-none"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-2.5 -bottom-15 origin-bottom -rotate-[3.4deg] rounded-[4px] bg-sky"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-1.5 -bottom-15 origin-bottom rotate-[1.8deg] rounded-[4px] bg-ice-strong shadow-[0_10px_40px_rgba(10,15,61,0.3)]"
      />
      <PaperClip className="absolute -top-[34px] right-[34px] z-[3]" />
      <div className="on-sheet absolute inset-x-0 top-0 -bottom-5 flex flex-col rounded-t-[4px] bg-white pb-5 shadow-sheet">
        <div className="flex flex-col gap-3 pt-7.5 pr-7 pb-4.5 pl-18">
          <h1
            title={document.name}
            className="-mb-1 line-clamp-3 pr-16 pb-1 font-doc text-[32px] leading-[1.12] font-bold tracking-[-0.01em] text-balance wrap-anywhere"
          >
            {document.name}
          </h1>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-sm text-ink-soft">
              {kind}, {plural(paragraphs, 'paragraph')}, {plural(characters, 'character')},{' '}
              {plural(tokens, 'token')}
            </p>
            {ask.view === 'read' && (
              <div className="-ml-3 flex gap-1">
                <Button tone="quiet" className={quiet} onClick={ask.startEdit}>
                  Edit text
                </Button>
                <Button tone="quiet" className={quiet} disabled={ask.moving} onClick={ask.remove}>
                  Remove
                </Button>
              </div>
            )}
            {ask.view === 'edit' && (
              <div className="flex gap-2">
                <Button tone="quiet" className={quiet} disabled={ask.saving} onClick={ask.cancelEdit}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form={EDIT_FORM}
                  className="min-h-11 rounded-[10px] px-4.5"
                  disabled={ask.saving}
                >
                  {ask.saving ? 'Saving…' : 'Save text'}
                </Button>
              </div>
            )}
          </div>
        </div>
        {ask.view === 'read' && <DocumentText ask={ask} ref={text} />}
        {ask.view === 'edit' && ask.editing && (
          <EditText from={ask.editing} ask={ask} className="pr-7 pb-6 pl-18" />
        )}
        {ask.view === 'removed' && <Removed ask={ask} />}
      </div>
    </section>
  )
}

function Composer({ ask }: { ask: Ask }) {
  const cannot = ask.locked || ask.busy || !ask.input.trim()
  const submit = () => ask.ask(ask.input, ask.mode)
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      className="on-sheet flex shrink-0 flex-col gap-3 rounded-[22px] bg-white p-4.5 text-ink shadow-composer"
    >
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="q" className="block px-1.5 text-sm text-ink-soft">
            Ask this document
          </label>
          <textarea
            id="q"
            rows={1}
            maxLength={MAX_QUESTION}
            value={ask.input}
            onChange={(event) => ask.setInput(event.target.value)}
            onKeyDown={onKey}
            disabled={ask.locked}
            placeholder={placeholder(ask)}
            className="slim field-sizing-content block -outline-offset-2 max-h-31 min-h-10 w-full resize-none rounded-lg bg-transparent p-1.5 text-[19px] leading-7"
          />
        </div>
        <Button type="submit" size="lg" className="min-w-27 text-[19px]" disabled={cannot}>
          Ask
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <ModeChoice ask={ask} />
        <p className="flex-[1_1_180px] text-sm leading-[1.35] text-ink-soft">
          {ask.noAi
            ? `Free AI answers are used up until ${ask.backAt}. Fast scan still works.`
            : ask.mode === 'fast'
              ? 'Quotes the line that fits best. Uses no AI.'
              : 'Writes an answer from the closest paragraphs. Uses 1 AI answer.'}
        </p>
        {ask.entries.length > 0 && (
          <Button tone="quiet" className={quiet} disabled={ask.busy || ask.locked} onClick={ask.clear}>
            Clear questions
          </Button>
        )}
      </div>
    </form>
  )
}
