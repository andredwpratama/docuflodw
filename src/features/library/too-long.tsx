import { Button } from '@/components/ui/button'
import { MAX_CHARACTERS } from '@/lib/limits'
import { count } from './format'

export function TooLong(props: { characters: number; action: string; onAction: () => void }) {
  const over = props.characters - MAX_CHARACTERS
  return (
    <div className="on-sheet flex min-h-[380px] flex-1 flex-col gap-3.5 rounded-[28px] bg-white p-8 text-ink">
      <div role="alert" className="flex flex-col gap-3.5">
        <p className="font-display text-[46px] leading-none tracking-[-0.035em] wrap-anywhere max-md:text-[40px]">
          {count(over)} too many
        </p>
        <p className="text-[17px] leading-[1.45]">
          A document can hold {count(MAX_CHARACTERS)} characters. This one has {count(props.characters)}.
          Split it and add the parts one by one.
        </p>
      </div>
      <div
        role="img"
        aria-label={`${count(props.characters)} of ${count(MAX_CHARACTERS)} characters`}
        className="mt-auto flex h-[34px] shrink-0 gap-1"
      >
        <span className="rounded-[4px] bg-ice-strong" style={{ flex: MAX_CHARACTERS }} />
        <span className="min-w-1 rounded-[4px] bg-hot" style={{ flex: over }} />
      </div>
      <div>
        {/* The form it replaces had the focus. */}
        {/* oxlint-disable-next-line jsx-a11y/no-autofocus */}
        <Button className="min-h-[52px] px-[22px]" autoFocus onClick={props.onAction}>
          {props.action}
        </Button>
      </div>
    </div>
  )
}
