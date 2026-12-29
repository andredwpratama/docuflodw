/** The Extract screen without a table: before a run, during one, after a failed one, or with no rows. */
import type { ReactNode } from 'react'
import { Spinner } from '@/components/art'
import { Button } from '@/components/ui/button'
import type { Extract } from './use-extract'

const headline =
  'font-display text-[72px] leading-[0.98] tracking-[-0.04em] max-[1081px]:text-[56px] max-md:text-[44px]'

export function NoRows({ extract }: { extract: Extract }) {
  if (extract.running) {
    return (
      <Frame>
        <div role="status">
          <h2 className={`flex items-center gap-6 ${headline}`}>
            <Spinner size={56} />
            Reading
          </h2>
        </div>
        <ProseToRows />
      </Frame>
    )
  }
  if (extract.failure) {
    return (
      <Frame>
        <RunFailed extract={extract} />
        <ProseToRows />
      </Frame>
    )
  }
  if (extract.rows) {
    return (
      <Frame>
        <Words title="No rows found">
          {extract.mode === 'item'
            ? 'The AI found no such item in the text. Try another word for the item, or fewer fields.'
            : 'The AI found none of these fields in the text. Try other names for them.'}
        </Words>
        <ProseToRows />
      </Frame>
    )
  }
  return (
    <Frame>
      <Words title="Pull rows out of prose">
        Name the fields you want <span className="max-[1081px]:hidden">on the left</span>
        <span className="min-[1081px]:hidden">above</span>. Each value is then compared with the document,
        word for word.
      </Words>
      <ProseToRows />
    </Frame>
  )
}

const Frame = ({ children }: { children: ReactNode }) => (
  <section
    aria-label="Rows"
    className="flex min-h-0 flex-1 flex-col gap-7 overflow-hidden px-12 pt-4 text-white max-[1081px]:pt-8 max-md:px-5"
  >
    {children}
  </section>
)

const Words = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex items-start justify-between gap-8 max-[1081px]:flex-col max-[1081px]:gap-4">
    <h2 className={headline}>{title}</h2>
    <p className="mt-2 flex-[0_0_270px] text-lg max-[1081px]:mt-0 max-[1081px]:flex-none">{children}</p>
  </div>
)

export function RunFailed({ extract, compact = false }: { extract: Extract; compact?: boolean }) {
  const { noAi, backAt, failure } = extract
  const text = noAi
    ? 'Your free AI answers are used up. The fields you named are kept.'
    : failure?.offline
      ? 'Check your connection. The fields you named are kept.'
      : 'The service did not respond, or its reply could not be used. The fields are kept and no answer was used up.'
  return (
    <div
      role="alert"
      className={`on-light flex max-w-2xl flex-col items-start gap-4 bg-hot-soft text-ink ${compact ? 'mx-12 mt-3 mb-5 rounded-[18px] p-5 max-md:mx-5' : 'rounded-[20px] p-6'}`}
    >
      <p className="font-display text-[34px] leading-[1.05]">
        {noAi ? `AI is back at ${backAt}` : failure?.offline ? 'No connection' : 'The AI went quiet'}
      </p>
      <p className="text-[17px]">{text}</p>
      {!noAi && (
        <Button disabled={!extract.canRun} onClick={extract.start}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Passages of a page flowing into rows. */
function ProseToRows() {
  return (
    <svg viewBox="0 0 990 560" width="100%" aria-hidden="true" className="block shrink-0">
      <path d="M20 30l330-14 24 600-330 14z" fill="var(--color-sky)" />
      <path d="M30 10h340v600H30z" fill="var(--color-sheet)" />
      <g fill="var(--color-ice-strong)">
        <rect x="66" y="50" width="190" height="16" rx="2" fill="var(--color-ink)" />
        <rect x="66" y="90" width="260" height="9" rx="1" />
        <rect x="66" y="112" width="230" height="9" rx="1" />
        <rect x="66" y="246" width="262" height="9" rx="1" />
        <rect x="66" y="268" width="180" height="9" rx="1" />
        <rect x="66" y="402" width="250" height="9" rx="1" />
        <rect x="66" y="424" width="214" height="9" rx="1" />
      </g>
      <path
        d="M30 140H370C480 140 480 60 590 60H990V150H590C480 150 480 222 370 222H30z"
        fill="var(--color-hot)"
      />
      <path
        d="M30 296H370C480 296 480 230 590 230H990V320H590C480 320 480 378 370 378H30z"
        fill="var(--color-hot-soft)"
      />
      <path
        d="M30 452H370C480 452 480 400 590 400H990V490H590C480 490 480 534 370 534H30z"
        fill="var(--color-ice-strong)"
      />
      <g fill="var(--color-ink)">
        <rect x="66" y="162" width="250" height="10" rx="1" />
        <rect x="66" y="188" width="190" height="10" rx="1" />
        <rect x="66" y="318" width="226" height="10" rx="1" />
        <rect x="66" y="344" width="262" height="10" rx="1" />
        <rect x="66" y="474" width="240" height="10" rx="1" />
        <rect x="66" y="500" width="150" height="10" rx="1" />
        <g>
          <rect x="610" y="98" width="70" height="14" rx="2" />
          <rect x="720" y="98" width="110" height="14" rx="2" />
          <rect x="870" y="98" width="84" height="14" rx="2" />
          <rect x="610" y="268" width="70" height="14" rx="2" />
          <rect x="720" y="268" width="92" height="14" rx="2" />
          <rect x="870" y="268" width="84" height="14" rx="2" />
          <rect x="610" y="438" width="70" height="14" rx="2" />
          <rect x="720" y="438" width="124" height="14" rx="2" />
          <rect x="870" y="438" width="60" height="14" rx="2" />
        </g>
      </g>
    </svg>
  )
}
