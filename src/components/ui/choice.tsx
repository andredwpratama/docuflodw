import { cn } from '../cn'

/** Radios in a track. The selected one sits on white and its radio stays visible. */
export function Choice<T extends string>(props: {
  name: string
  legend: string
  /** Show the legend above the track instead of only to assistive technology. */
  showLegend?: boolean
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; disabled?: boolean }[]
  tone: 'ice' | 'ink' | 'cobalt'
  className?: string
  optionClassName?: string
}) {
  const track = { ice: 'bg-ice text-ink', ink: 'bg-well-ink text-white', cobalt: 'bg-cobalt text-white' }[
    props.tone
  ]
  return (
    <fieldset className="min-w-0">
      <legend className={props.showLegend ? 'pb-1 text-sm' : 'sr-only'}>{props.legend}</legend>
      <div className={cn('grid grid-cols-2 rounded-[14px] p-1', track, props.className)}>
        {props.options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex min-h-11 items-center gap-2 rounded-[11px] px-2.5 font-semibold',
              option.value === props.value && 'on-sheet bg-white text-ink',
              props.optionClassName,
            )}
          >
            <input
              type="radio"
              className="size-[18px] shrink-0"
              name={props.name}
              value={option.value}
              checked={option.value === props.value}
              disabled={option.disabled}
              onChange={() => props.onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
