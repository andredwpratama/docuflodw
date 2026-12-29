import { Popover as Radix } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { cn } from '../cn'

/**
 * A button with a panel under it. The panel is not portalled, so Tab moves from the button into it.
 * Opened or closed from the keyboard it appears at once.
 */
export function Popover(props: {
  trigger: ReactNode
  /** What a screen reader calls the panel. */
  label: string
  className?: string
  /** Where it grows from, near its trigger. */
  origin: string
  children: ReactNode | ((close: () => void) => ReactNode)
}) {
  const [open, setOpen] = useState(false)
  const [instant, setInstant] = useState(false)
  const close = () => setOpen(false)
  return (
    <Radix.Root open={open} onOpenChange={setOpen}>
      <Radix.Trigger asChild onClick={(event) => setInstant(event.detail === 0)}>
        {props.trigger}
      </Radix.Trigger>
      <Radix.Content
        align="end"
        aria-label={props.label}
        sideOffset={8}
        collisionPadding={16}
        data-instant={instant ? 'yes' : 'no'}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={() => setInstant(true)}
        style={{ transformOrigin: props.origin }}
        className={cn('pop on-sheet z-20 rounded-[18px] bg-white text-ink shadow-popover', props.className)}
      >
        {typeof props.children === 'function' ? props.children(close) : props.children}
      </Radix.Content>
    </Radix.Root>
  )
}
