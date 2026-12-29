/** Small drawings used on more than one screen. All decorative. */

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
      <path d="M4 3h15l5 5v23H4z" fill="currentColor" />
      <path d="M4 14h20c4 0 3 6 10 6v8c-8 0-6-7-10-7H4z" fill="var(--color-hot)" />
    </svg>
  )
}

const CLIP = 'M12 34v44a11 11 0 0 0 22 0V22a15 15 0 0 0-30 0v58'

export function PaperClip({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="44" height="104" viewBox="0 0 44 104" className={className}>
      <g fill="none" strokeLinecap="round">
        <path
          d={CLIP}
          stroke="var(--color-ink)"
          strokeOpacity="0.25"
          strokeWidth="6"
          transform="translate(2 4)"
        />
        <path d={CLIP} stroke="var(--color-ice-strong)" strokeWidth="6" />
        <path d={CLIP} stroke="#fff" strokeWidth="2" />
      </g>
    </svg>
  )
}

export function Spinner({ size, stroke = 7 }: { size: number; stroke?: number }) {
  return (
    <svg className="spin shrink-0" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" stroke="var(--color-cobalt-deep)" strokeWidth={stroke} />
      <path d="M16 4a12 12 0 0 1 12 12" fill="none" stroke="var(--color-hot)" strokeWidth={stroke} />
    </svg>
  )
}
