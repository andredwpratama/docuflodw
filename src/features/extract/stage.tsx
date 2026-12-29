import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { useFocusLater } from '@/components/use-focus-later'
import { isOpen, rowLabel } from '@/lib/rows'
import type { Extract } from './use-extract'
import { type Dot, dotGrid, excerpt, keepLabel, nameOf, shownText, valueSize, whyText } from './words'

const DOT: Record<Dot, string> = {
  good: 'rounded-[3px] bg-sky-light',
  picked: 'rounded-[3px] bg-white',
  open: 'rounded-full bg-hot',
  empty: 'rounded-[3px] bg-cobalt-deep',
}

/** One value, joined to the passage it came from, and how many are good. */
export function Stage({ extract }: { extract: Extract }) {
  const { rows, fields, picked, summary, stale } = extract
  const focusLater = useFocusLater()
  const row = rows?.find((r) => r.id === picked?.rowId)
  const field = fields.find((f) => f.id === picked?.fieldId)
  if (!rows || !row || !field) return null
  const value = row.values[field.id]
  const open = isOpen(value)
  const ground = open ? 'bg-hot' : 'bg-ice-strong'
  const paragraph = stale ? undefined : extract.paragraphs[(value?.paragraph ?? 0) - 1]
  const part = paragraph && excerpt(paragraph.text, value?.suggestion || value?.text || '')
  const label = extract.mode === 'item' ? `${rowLabel(row, fields, rows.indexOf(row))}, ` : ''
  const shown = shownText(value)
  const grid = dotGrid(rows, fields, picked)
  return (
    <section
      aria-label="Check a value"
      className="flex flex-[0_0_336px] items-stretch px-12 pt-2 max-[1081px]:flex-none max-[1081px]:flex-col max-[1081px]:pt-7 max-[1081px]:pb-8 max-md:px-5"
    >
      <div className="relative flex-[0_0_322px] max-[1081px]:flex-none">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-3.5 -bottom-15 -rotate-3 rounded-[4px] bg-ice-strong max-[1081px]:bottom-0"
        />
        <div className="absolute inset-x-0 top-0 -bottom-10 rounded-t-[4px] bg-white font-doc text-ink shadow-sheet-extract max-[1081px]:relative">
          <p className="line-clamp-2 px-6 pt-5 pb-1 text-xl leading-[1.25] font-bold wrap-anywhere">
            {paragraph?.section || extract.document.name}
          </p>
          <p className="px-6 font-ui text-sm text-ink-soft">
            {!paragraph
              ? 'No passage'
              : extract.document.source === 'pdf'
                ? `Page ${paragraph.page}, paragraph ${paragraph.number}`
                : `Paragraph ${paragraph.number}`}
          </p>
          <div
            className={`absolute inset-x-0 top-23 flex h-43 items-center px-6 py-3 max-[1081px]:static max-[1081px]:mt-3 max-[1081px]:h-auto max-[1081px]:min-h-30 ${ground}`}
          >
            <p className="max-h-full overflow-hidden leading-[1.55] wrap-anywhere">
              {part ? (
                <>
                  {part.before}
                  {part.mark && <mark className="bg-ink px-[3px] py-px text-white">{part.mark}</mark>}
                  {part.after}
                </>
              ) : stale ? (
                'The text changed since this run.'
              ) : (
                'The AI named no passage for this value.'
              )}
            </p>
          </div>
        </div>
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 300"
        preserveAspectRatio="none"
        className="relative -mx-px h-[300px] w-[72px] flex-[0_0_72px] max-[1081px]:hidden"
      >
        <path
          d="M0 92C50 92 50 0 100 0V300C50 300 50 264 0 264Z"
          fill={open ? 'var(--color-hot)' : 'var(--color-ice-strong)'}
        />
      </svg>
      <div
        className={`on-light relative flex h-[300px] min-w-0 flex-1 flex-col justify-between gap-2 rounded-r-[28px] py-5 pr-6 pl-2 text-ink max-[1081px]:h-auto max-[1081px]:min-h-60 max-[1081px]:flex-none max-[1081px]:gap-6 max-[1081px]:rounded-b-[28px] max-[1081px]:rounded-tr-none max-[1081px]:px-6 ${ground}`}
      >
        <div className="min-h-0">
          <p className="truncate font-semibold">
            {label}
            {nameOf(field)}
          </p>
          <p
            data-value
            className="mt-1 line-clamp-3 pb-[0.12em] font-display leading-[1.02] tracking-[-0.04em] wrap-anywhere"
            style={{ fontSize: valueSize(shown) }}
          >
            {shown}
          </p>
        </div>
        <ValueForm
          key={`${row.id} ${field.id} ${value?.text} ${value?.settled}`}
          extract={extract}
          focusLater={focusLater}
          label={label + nameOf(field)}
        />
      </div>
      <div className="flex h-[300px] flex-[0_0_180px] flex-col justify-between pl-8 text-white max-[1081px]:h-auto max-[1081px]:flex-none max-[1081px]:gap-5 max-[1081px]:pt-7 max-[1081px]:pl-0">
        <p>
          <span
            className="block font-display text-[88px] leading-[0.95] tracking-[-0.04em] data-long:text-[56px]"
            data-long={summary.good > 99 || undefined}
          >
            {summary.good.toLocaleString('en-US')}
          </span>
          <span className="mt-1.5 block leading-[1.35]">
            of {summary.total.toLocaleString('en-US')} {summary.total === 1 ? 'value' : 'values'} found in the
            text or checked
          </span>
        </p>
        <div
          aria-hidden="true"
          className="grid max-w-[180px]"
          style={{ gap: grid.gap, gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 17px))` }}
        >
          {grid.dots.map((dot, i) => (
            <span key={i} data-dot={dot} className={`aspect-square ${DOT[dot]}`} />
          ))}
        </div>
      </div>
    </section>
  )
}

function ValueForm(props: { extract: Extract; label: string; focusLater: ReturnType<typeof useFocusLater> }) {
  const { extract, label, focusLater } = props
  const { rows, picked, next } = extract
  const value = rows?.find((r) => r.id === picked?.rowId)?.values[picked?.fieldId ?? '']
  const [draft, setDraft] = useState(value?.text ?? '')
  const open = isOpen(value)
  const fix = open && !extract.stale ? value?.suggestion : ''

  const settle = (text: string) => {
    extract.settle(text)
    // The form is a new one once the value is settled. Go to what comes next in it.
    focusLater(() => {
      const form = formNow()
      if (form?.dataset['settled'] !== text) return null
      return form.querySelector<HTMLElement>('[data-next]') ?? form.querySelector('input')
    })
  }
  const goNext = () => {
    if (!next) return
    flushSync(() => extract.pick(next))
    formNow()?.querySelector('input')?.focus()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    settle(draft.trim())
  }
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="line-clamp-3 leading-[1.4] wrap-anywhere">
        {whyText(value, extract.stale)}
      </p>
      <form
        id="value-form"
        data-settled={value?.settled ? value.text : undefined}
        onSubmit={submit}
        className="flex flex-wrap gap-2"
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={2_000}
          autoComplete="off"
          aria-label={label}
          className="h-12 min-w-0 flex-[1_1_88px] rounded-xl border-2 border-ink bg-white px-3 font-doc"
        />
        <Button type="submit" tone="outlineInk" className="h-to-ink rounded-xl px-3">
          {keepLabel(value, draft)}
        </Button>
        {fix && (
          <Button tone="ink" className="rounded-xl px-3.5" onClick={() => settle(fix)}>
            Use {fix}
          </Button>
        )}
        {!open && next && (
          <Button data-next tone="ink" className="rounded-xl px-4.5" onClick={goNext}>
            Next to check
          </Button>
        )}
      </form>
    </div>
  )
}

const formNow = () => document.querySelector<HTMLFormElement>('#value-form')
