import type { CSSProperties, Ref } from 'react'
import { Spinner } from '@/components/art'
import { cn } from '@/components/cn'
import { Button } from '@/components/ui/button'
import { Failed } from './parts'
import { type Ask, type Entry, useCopy } from './use-ask'
import { type Bar, bestFit, giantSize, howAnswered, mapBars, plural, shortAnswer, whyMissing } from './words'

const tab = 'press size-14 rounded-r-[14px] font-display text-xl text-ink'

export function sourceLabel(ask: Ask, n: number): string {
  const section = ask.paragraphs[n - 1]?.section
  return `Show paragraph ${n}${section ? `, ${section}` : ''}`
}

export function Answer({ ask, ref }: { ask: Ask; ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="slim -m-1 min-h-0 overflow-y-auto p-1">
      <div className="flex flex-col gap-7">
        {ask.active ? <Current ask={ask} q={ask.active} /> : <Empty ask={ask} />}
        {ask.others.length > 0 && <Earlier ask={ask} />}
      </div>
    </div>
  )
}

function Empty({ ask }: { ask: Ask }) {
  return (
    <div className="flex flex-col items-start gap-5 pt-6">
      <h2 className="font-display text-[64px] leading-none tracking-[-0.02em]">What do you need to know?</h2>
      <p className="max-w-[44ch] text-lg text-ice">
        Every answer comes from this document only, and points at the paragraph that says it.
      </p>
      <div className="flex flex-col items-start gap-2">
        {ask.examples.map((q) => (
          <Button
            key={q}
            tone="deep"
            className="py-2 text-left text-[17px]"
            disabled={ask.locked}
            onClick={() => ask.ask(q, ask.mode)}
          >
            {q}
          </Button>
        ))}
      </div>
    </div>
  )
}

function Current({ ask, q }: { ask: Ask; q: Entry }) {
  return (
    <article className="grid grid-cols-[56px_minmax(0,1fr)] items-start gap-x-7">
      <div className="flex flex-col gap-3 pt-[50px]">
        {ask.sources.map((n) => (
          <button
            key={n}
            type="button"
            data-source={n}
            aria-pressed={ask.focus === n}
            aria-label={sourceLabel(ask, n)}
            disabled={ask.locked}
            onClick={() => ask.goTo(n)}
            className={cn(tab, ask.focus === n ? 'bg-hot' : 'bg-hot-soft')}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-3.5">
        <h2 className="text-[22px] leading-[1.3] font-semibold wrap-anywhere">{q.question}</h2>
        {q.working ? (
          <p
            role="status"
            className="flex items-center gap-6 pt-2.5 pb-4.5 font-display text-5xl leading-none tracking-[-0.035em]"
          >
            <Spinner size={76} />
            Reading {plural(q.paragraphsRead.length, 'paragraph')}
          </p>
        ) : q.status === 'done' ? (
          <Done q={q} arriving={ask.fresh} />
        ) : q.status === 'missing' ? (
          <Missing ask={ask} q={q} />
        ) : (
          <Failed ask={ask} />
        )}
        {(q.working || q.status !== 'failed') && <Map ask={ask} q={q} />}
      </div>
    </article>
  )
}

function Done({ q, arriving }: { q: Entry; arriving: boolean }) {
  const quote = q.mode === 'fast'
  const text = q.citations.map((c) => c.text).join(' ')
  // A quote without a figure is the headline itself, unless it is too long for one.
  const large = quote && !q.short && text.length <= 220
  return (
    <div className={cn('flex flex-col gap-3.5', arriving && 'enter')}>
      {q.short && (
        <p
          data-giant
          style={{ '--giant': giantSize(q.short).desktop } as CSSProperties}
          className={cn(
            'font-display text-(length:--giant) leading-none tracking-[-0.04em] text-balance wrap-anywhere',
            q.short.length <= 18 && 'max-[1081px]:text-[64px]',
            q.stale && 'text-ice-strong',
          )}
        >
          {q.short}
        </p>
      )}
      <p
        className={cn(
          'max-w-[34em] leading-normal whitespace-pre-line wrap-anywhere',
          quote && 'font-doc',
          large ? 'text-[30px] leading-[1.35]' : 'text-[19px]',
        )}
      >
        {text}
      </p>
    </div>
  )
}

function Missing({ ask, q }: { ask: Ask; q: Entry }) {
  const canDeep = q.mode === 'fast' && !ask.noAi && !q.stale
  return (
    <>
      <p className="font-display text-[72px] leading-none tracking-[-0.03em]">Not in here</p>
      <p className="text-lg">The document does not say. {whyMissing(q.mode)}</p>
      {(ask.near.length > 0 || canDeep) && (
        <div className="flex flex-wrap items-center gap-2">
          {ask.near.length > 0 && <span className="text-[15px] text-ice">Closest passages</span>}
          {ask.near.map((n) => (
            <Button
              key={n}
              tone="deep"
              className="min-w-12 px-0 font-display"
              aria-label={sourceLabel(ask, n)}
              aria-pressed={ask.focus === n}
              disabled={ask.locked}
              onClick={() => ask.goTo(n)}
            >
              {n}
            </Button>
          ))}
          {canDeep && (
            <Button tone="white" disabled={ask.locked || ask.busy} onClick={() => ask.askAgain('deep')}>
              Try Deep analysis
            </Button>
          )}
        </div>
      )}
    </>
  )
}

const BAR: Record<Bar['kind'], string> = {
  focus: 'h-7 bg-hot',
  cited: 'h-7 bg-hot-soft',
  reading: 'h-5 bg-hot-soft',
  plain: 'h-3 bg-sky-light',
}

function Map({ ask, q }: { ask: Ask; q: Entry }) {
  const { copy, copyLabel } = useCopy(q)
  const bars = mapBars(ask.paragraphs, ask.kindOf)
  const marked = ask.sources.length ? `Marked paragraphs: ${ask.sources.join(', ')}` : 'Nothing marked.'
  return (
    <div className="flex items-center gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div
          role="img"
          aria-label={`Map of the document. ${marked}`}
          className="flex h-7 items-end gap-[3px]"
        >
          {bars.map((bar, i) => (
            <span
              key={i}
              data-bar={bar.kind}
              className={cn('min-w-px basis-0 rounded-[2px]', BAR[bar.kind])}
              style={{ flexGrow: bar.grow }}
            />
          ))}
        </div>
        <p className="text-sm text-ice">
          {q.working ? bestFit(q.paragraphsRead) : howAnswered(q, q.stale, ask.paragraphs.length)}
        </p>
      </div>
      {q.stale && (
        <Button
          tone="white"
          className="min-h-11 rounded-xl px-4"
          disabled={ask.locked || ask.busy}
          onClick={() => ask.askAgain(q.mode)}
        >
          Ask again
        </Button>
      )}
      {!q.working && q.status === 'done' && (
        <Button
          tone="outlineWhite"
          className="h-to-deep min-h-11 min-w-[84px] rounded-xl px-3.5"
          onClick={() => void copy()}
        >
          {copyLabel}
        </Button>
      )}
    </div>
  )
}

function Earlier({ ask }: { ask: Ask }) {
  return (
    <div className="flex flex-col gap-2 pl-[84px]">
      <h3 className="text-[15px] font-semibold text-ice">Asked before</h3>
      <div className="slim -m-1 flex gap-2.5 overflow-x-auto p-1">
        {ask.others.map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => ask.show(q.id)}
            className="press h-to-ink flex min-h-23 flex-[0_0_236px] flex-col justify-between gap-1.5 rounded-[18px] bg-cobalt-deep px-4.5 py-3.5 text-left"
          >
            <span className="line-clamp-3 text-sm leading-[1.35] wrap-anywhere">{q.question}</span>
            <span className="line-clamp-2 pb-[0.15em] font-display text-2xl leading-none wrap-anywhere">
              {q.working ? 'Reading' : shortAnswer(q)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
