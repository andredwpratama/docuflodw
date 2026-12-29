import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { LogoMark, Spinner } from '@/components/art'
import { cn } from '@/components/cn'
import { Button } from '@/components/ui/button'
import { MAX_QUESTION } from '@/lib/limits'
import { sourceLabel } from './answer'
import { DocumentText, EditText } from './document-text'
import { Failed, ModeChoice, placeholder, Removed } from './parts'
import { type Ask, type Entry, useCopy } from './use-ask'
import { useShowFocus } from './use-show-focus'
import { giantSize, howAnswered, plural, shortAnswer, whyMissing } from './words'

type Tab = 'answer' | 'document'

export function AskPhone({ ask }: { ask: Ask }) {
  const [tab, setTab] = useState<Tab>('answer')
  // An edit in progress must stay in sight.
  const shown: Tab = ask.locked ? 'document' : tab
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-cobalt text-white">
      <header className="on-blue flex shrink-0 flex-col gap-2 px-5 pt-3.5 pb-2.5">
        <div className="flex items-center justify-between gap-3">
          <Link to="/library" aria-label="Library" className="flex min-h-11 min-w-11 items-center">
            <LogoMark />
          </Link>
          <h1 className="-mb-1 line-clamp-2 min-w-0 flex-1 pb-1 font-doc text-[17px] leading-[1.2] font-bold wrap-anywhere">
            {ask.document.name}
          </h1>
          <p className="text-right leading-[1.1]">
            <span className="block font-display text-[22px]">{ask.left}</span>
            <span className="text-xs">{ask.noAi ? `AI back at ${ask.backAt}` : 'AI answers left'}</span>
          </p>
        </div>
        <nav aria-label="View" className="grid grid-cols-2 rounded-[14px] bg-cobalt-deep p-1">
          {(['answer', 'document'] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-current={shown === name ? 'page' : undefined}
              disabled={ask.locked && name === 'answer'}
              onClick={() => setTab(name)}
              className={cn(
                'press min-h-11 rounded-[11px] font-bold capitalize',
                shown === name && 'on-sheet bg-white text-ink',
              )}
            >
              {name}
            </button>
          ))}
        </nav>
      </header>
      {shown === 'answer' ? (
        <AnswerTab ask={ask} onOpen={() => setTab('document')} />
      ) : (
        <DocumentTab ask={ask} />
      )}
    </div>
  )
}

function DocumentTab({ ask }: { ask: Ask }) {
  const text = useRef<HTMLDivElement>(null)
  useShowFocus(ask, text)
  const button = 'min-h-11 rounded-[10px] px-3'
  return (
    <main className="on-sheet relative mx-3.5 mt-3.5 flex min-h-0 flex-1 flex-col text-ink">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 -top-1 -bottom-10 -rotate-[1.6deg] rounded-[4px] bg-sky"
      />
      <div className="relative flex min-h-0 flex-1 flex-col rounded-t-[4px] bg-white shadow-[0_0_40px_rgba(10,15,61,0.4)]">
        {ask.view === 'read' && (
          <>
            <div className="flex justify-end px-2 py-1.5">
              <Button tone="quiet" className={button} onClick={ask.startEdit}>
                Edit text
              </Button>
              <Button tone="quiet" className={button} disabled={ask.moving} onClick={ask.remove}>
                Remove
              </Button>
            </div>
            <DocumentText ask={ask} ref={text} compact />
          </>
        )}
        {ask.view === 'edit' && ask.editing && (
          <EditText from={ask.editing} ask={ask} className="px-4 pt-4 pb-5">
            <div className="grid grid-cols-2 gap-2">
              <Button
                tone="quiet"
                className="border-2 border-cobalt font-bold"
                disabled={ask.saving}
                onClick={ask.cancelEdit}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={ask.saving}>
                {ask.saving ? 'Saving…' : 'Save text'}
              </Button>
            </div>
          </EditText>
        )}
        {ask.view === 'removed' && <Removed ask={ask} compact />}
      </div>
    </main>
  )
}

function AnswerTab({ ask, onOpen }: { ask: Ask; onOpen: () => void }) {
  const q = ask.active
  const top = useRef<HTMLElement>(null)
  useEffect(() => {
    top.current?.scrollTo({ top: 0 })
    // Another answer starts at its top.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [q?.id])
  return (
    <>
      <main
        ref={top}
        className="on-blue flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-2 pb-5 [scrollbar-width:none] [&>*]:shrink-0"
      >
        {q ? <Current ask={ask} q={q} onOpen={onOpen} /> : <Empty ask={ask} />}
        {q && (
          <div className="mt-7 flex min-h-11 items-center justify-between">
            <h3 className="text-[15px] font-semibold">{ask.others.length ? 'Asked before' : ''}</h3>
            <Button
              tone="quietOnBlue"
              className="-mr-3 min-h-11 rounded-[10px] px-3 text-[15px] font-bold"
              disabled={ask.busy}
              onClick={ask.clear}
            >
              Clear questions
            </Button>
          </div>
        )}
        {ask.others.map((other) => (
          <button
            key={other.id}
            type="button"
            onClick={() => ask.show(other.id)}
            className="press mb-2 flex min-h-18 items-center justify-between gap-4 rounded-2xl bg-cobalt-deep px-4.5 py-3 text-left"
          >
            <span className="line-clamp-3 min-w-0 text-[15px] leading-[1.35] wrap-anywhere">
              {other.question}
            </span>
            <span className="line-clamp-2 max-w-[45%] shrink-0 pb-[0.15em] font-display text-[22px] leading-none wrap-anywhere">
              {other.working ? 'Reading' : shortAnswer(other)}
            </span>
          </button>
        ))}
      </main>
      <form
        data-phone-composer
        aria-label="Ask a question"
        onSubmit={(event) => {
          event.preventDefault()
          ask.ask(ask.input, ask.mode)
        }}
        className="on-sheet relative flex shrink-0 flex-col gap-2.5 rounded-t-3xl bg-white px-4 pt-3.5 pb-5.5 text-ink shadow-rise-composer"
      >
        <div className="flex items-center gap-2.5">
          <input
            aria-label="Ask this document"
            maxLength={MAX_QUESTION}
            value={ask.input}
            onChange={(event) => ask.setInput(event.target.value)}
            placeholder={placeholder(ask)}
            enterKeyHint="go"
            autoComplete="off"
            className="h-13 min-w-0 flex-1 rounded-[14px] border-2 border-edge bg-white px-3.5"
          />
          <Button
            type="submit"
            className="min-h-13 w-19 px-0 text-[17px]"
            disabled={ask.busy || !ask.input.trim()}
          >
            Ask
          </Button>
        </div>
        <ModeChoice ask={ask} />
      </form>
    </>
  )
}

function Empty({ ask }: { ask: Ask }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h2 className="mt-2 font-display text-[44px] leading-none tracking-[-0.03em]">
        What do you need to know?
      </h2>
      <p className="text-ice">Answers come from this document only.</p>
      {ask.examples.map((q) => (
        <button
          key={q}
          type="button"
          onClick={() => ask.ask(q, ask.mode)}
          className="press min-h-13 w-full rounded-[14px] bg-cobalt-deep px-4.5 py-2 text-left"
        >
          {q}
        </button>
      ))}
    </div>
  )
}

function Current({ ask, q, onOpen }: { ask: Ask; q: Entry; onOpen: () => void }) {
  const { copy, copyLabel } = useCopy(q)
  const quote = q.mode === 'fast'
  const canDeep = quote && !ask.noAi && !q.stale
  const tabs = ask.sources.length ? ask.sources : ask.near
  return (
    <>
      <h2 className="text-lg leading-[1.3] font-semibold wrap-anywhere">{q.question}</h2>
      {q.working && (
        <p role="status" className="my-6 flex items-center gap-3.5 text-lg">
          <Spinner size={32} stroke={6} />
          Reading {plural(q.paragraphsRead.length, 'paragraph')}
        </p>
      )}
      {!q.working && q.status === 'done' && (
        <div className={ask.fresh ? 'enter' : undefined}>
          {q.short && (
            <p
              data-giant
              style={{ fontSize: giantSize(q.short).phone }}
              className={cn(
                'mt-2 mb-2.5 font-display leading-none tracking-[-0.04em] wrap-anywhere',
                q.stale && 'text-ice-strong',
              )}
            >
              {q.short}
            </p>
          )}
          <p className={cn('leading-[1.45] whitespace-pre-line wrap-anywhere', quote && 'font-doc')}>
            {q.citations.map((c) => c.text).join(' ')}
          </p>
        </div>
      )}
      {!q.working && q.status === 'missing' && (
        <>
          <p className="my-2 font-display text-5xl leading-none tracking-[-0.035em]">Not in here</p>
          <p>The document does not say. {whyMissing(q.mode)}</p>
          {canDeep && (
            <Button
              tone="white"
              className="mt-3 self-start"
              disabled={ask.busy}
              onClick={() => ask.askAgain('deep')}
            >
              Try Deep analysis
            </Button>
          )}
        </>
      )}
      {q.status === 'failed' && !q.working && <Failed ask={ask} compact />}
      {(tabs.length > 0 || (q.status === 'done' && !q.working)) && (
        <div className="mt-4 flex items-end justify-between">
          <div className="flex gap-3">
            {tabs.map((n, i) => {
              const on = n === (ask.focus ?? tabs[0]) || (i === 0 && !tabs.includes(ask.focus ?? 0))
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  aria-label={sourceLabel(ask, n)}
                  onClick={() => ask.goTo(n)}
                  className={cn(
                    'press h-12 w-13 rounded-t-[14px] font-display text-lg text-ink',
                    !ask.sources.length ? (on ? 'bg-ice' : 'bg-ice-strong') : on ? 'bg-hot' : 'bg-hot-soft',
                  )}
                >
                  {n}
                </button>
              )
            })}
          </div>
          {q.status === 'done' && (
            <Button
              tone="quietOnBlue"
              className="min-h-11 rounded-[10px] px-3 font-bold"
              onClick={() => void copy()}
            >
              {copyLabel}
            </Button>
          )}
        </div>
      )}
      {tabs.length > 0 && <Passage ask={ask} tabs={tabs} onOpen={onOpen} />}
      {q.stale && (
        <>
          <p className="my-3.5 text-[15px]">{howAnswered(q, true, ask.paragraphs.length)}</p>
          <Button
            tone="white"
            className="self-start"
            disabled={ask.busy}
            onClick={() => ask.askAgain(q.mode)}
          >
            Ask again
          </Button>
        </>
      )}
    </>
  )
}

/** Beyond this only the cited sentences are shown. The document tab has the rest. */
const LONG = 420
const TAB = { width: 52, step: 64 }

function Passage({ ask, tabs, onOpen }: { ask: Ask; tabs: number[]; onOpen: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(350)
  useEffect(() => {
    const sizes = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    if (box.current) sizes.observe(box.current)
    return () => sizes.disconnect()
  }, [])
  const at = Math.max(0, tabs.indexOf(ask.focus ?? 0))
  const paragraph = ask.paragraphs[tabs[at]! - 1]
  if (!paragraph) return null
  const x = at * TAB.step
  const end = x + TAB.width
  const sources = ask.sources.length > 0
  const cited = ask.cited.get(paragraph.number)
  const text =
    cited && paragraph.text.length > LONG
      ? [...new Set(cited)].map((i) => paragraph.sentences[i]).join(' … ')
      : paragraph.text
  const paged = ask.document.source === 'pdf'
  const where = [
    paragraph.section || `Paragraph ${paragraph.number}`,
    ...(paged ? [`page ${paragraph.page}`] : []),
  ].join(', ')
  return (
    <div ref={box} className="on-sheet relative text-ink">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-7.5 -bottom-2 rotate-[2.2deg] rounded-[4px] bg-sky"
      />
      <svg width={width} height="44" aria-hidden="true" className="relative -my-px block">
        <path
          d={`M${x} 0C${x} 34 0 12 0 44H${width}C${width} 10 ${end} 40 ${end} 0Z`}
          fill={sources ? 'var(--color-hot)' : 'var(--color-ice)'}
        />
      </svg>
      <div className="relative rounded-b-[4px] bg-white shadow-[0_14px_30px_rgba(10,15,61,0.35)]">
        <p
          className={cn(
            'px-5 pt-2 pb-4 font-doc leading-normal whitespace-pre-line wrap-anywhere',
            sources ? 'bg-hot' : 'bg-ice',
          )}
        >
          <span className="line-clamp-[12]">{text}</span>
        </p>
        <div className="flex items-center justify-between gap-2 py-1.5 pr-2 pl-5">
          <span className="line-clamp-2 text-sm leading-[1.3] text-ink-soft">{where}</span>
          <Button
            tone="quiet"
            className="min-h-11 rounded-[10px] px-3 text-[15px] font-bold"
            onClick={() => {
              ask.goTo(paragraph.number)
              onOpen()
            }}
          >
            {paged ? 'Open page' : 'Open text'}
          </Button>
        </div>
      </div>
    </div>
  )
}
