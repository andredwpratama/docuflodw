/** The shelf when there is nothing to put on it, from LibraryStates.dc.html. */
import { Button } from '@/components/ui/button'

const headline = 'font-display leading-none tracking-[-0.035em] outline-none'

export function EmptyShelf({ onAdd }: { onAdd: (how: 'paste' | 'pdf') => void }) {
  return (
    <div className="on-blue relative flex min-h-[428px] flex-1 flex-col gap-3.5 overflow-hidden rounded-[28px] bg-cobalt p-8 text-white max-md:p-6">
      <h1
        id="shelf-title"
        tabIndex={-1}
        className={`relative max-w-[480px] text-[68px] max-md:text-[44px] ${headline}`}
      >
        An empty shelf
      </h1>
      <p className="relative max-w-[280px] text-lg">
        Add a contract, a lease or a report and ask it anything.
      </p>
      <div className="mt-auto max-md:min-h-[200px]" />
      <svg
        aria-hidden="true"
        viewBox="0 0 360 300"
        className="pointer-events-none absolute -right-6 -bottom-10 w-[380px] max-md:-right-4 max-md:bottom-10 max-md:w-[270px]"
      >
        <path d="M20 60h120l24 26h176v240H20z" fill="var(--color-cobalt-deep)" />
        <path d="M60 14h210v220H60z" fill="#fff" transform="rotate(-7 160 120)" />
        <g
          transform="rotate(-7 160 120)"
          fill="none"
          stroke="var(--color-ice-strong)"
          strokeWidth="3"
          strokeDasharray="9 9"
        >
          <path d="M84 52h160M84 82h160M84 112h130" />
        </g>
        <path d="M20 150h320v180H20z" fill="var(--color-sky)" />
      </svg>
      <div className="relative flex flex-wrap gap-2">
        <Button tone="white" className="min-h-[52px] px-[22px]" onClick={() => onAdd('paste')}>
          Paste text
        </Button>
        <Button tone="deep" className="min-h-[52px] px-[22px] font-bold" onClick={() => onAdd('pdf')}>
          Upload PDF
        </Button>
      </div>
    </div>
  )
}

const TILTS = ['-2deg', '1.6deg', '1.2deg', '-1.4deg', '2deg', '-1deg']

export function LoadingShelf() {
  return (
    <div
      role="status"
      className="flex min-h-[428px] flex-1 flex-col gap-8 rounded-[28px] bg-ice-strong p-8 max-md:p-6"
    >
      <h1 id="shelf-title" tabIndex={-1} className={`text-[46px] max-md:text-[34px] ${headline}`}>
        Getting your folders
      </h1>
      <div aria-hidden="true" className="mt-auto grid grid-cols-3 gap-3.5 max-md:grid-cols-2">
        {TILTS.map((tilt) => (
          <div key={tilt} className="relative h-[150px]">
            <div className="absolute inset-0 top-3.5 rounded-[14px] bg-sky-light" />
            <div
              className="absolute inset-x-3 top-0 h-[90px] rounded-[3px] bg-white"
              style={{ rotate: tilt }}
            />
            <div className="absolute inset-0 top-[58px] rounded-[5px_14px_14px_14px] bg-ice" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function LoadFailed({
  text,
  retrying,
  onRetry,
}: {
  text: string
  retrying: boolean
  onRetry: () => void
}) {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <div
        role="alert"
        className="on-light flex max-w-xl flex-col items-start gap-4 rounded-[20px] bg-hot-soft p-6"
      >
        <h1 id="shelf-title" tabIndex={-1} className="font-display text-[34px] leading-[1.05] outline-none">
          The shelf did not load
        </h1>
        <p className="text-[17px]">{text}</p>
        <Button disabled={retrying} onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  )
}

export function NoMatch({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-4">
      <p className="font-display text-[56px] leading-[1.02] tracking-[-0.03em] max-md:text-[40px]">
        No folder has that
      </p>
      <p className="text-lg">Search looks at names and opening lines, not the whole text.</p>
      <Button onClick={onClear}>Clear search</Button>
    </div>
  )
}
