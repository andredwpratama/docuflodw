import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '../cn'

/** `tone` follows the ground: white and deep sit on cobalt, primary on light, ink on orange. */
const button = cva(
  'press inline-flex shrink-0 items-center justify-center text-center no-underline disabled:active:transform-none',
  {
    variants: {
      tone: {
        primary: 'h-to-ink bg-cobalt font-bold text-white disabled:bg-ice disabled:text-ink-soft',
        white: 'h-to-ink bg-white font-bold text-ink disabled:bg-ice disabled:text-ink-soft',
        deep: 'h-to-ink bg-cobalt-deep text-white',
        ink: 'bg-ink font-bold text-white disabled:bg-ice disabled:text-ink-soft',
        /** Cobalt on the ink Add panel. */
        add: 'h-to-deep bg-cobalt font-bold text-white disabled:bg-well-ink disabled:text-ice-strong',
        outlineWhite: 'border-2 border-white font-semibold text-white',
        outlineInk:
          'border-2 border-ink font-bold text-ink disabled:border-ice disabled:bg-ice disabled:text-ink-soft',
        quiet: 'h-to-ice font-semibold text-cobalt',
        quietOnBlue: 'h-to-deep font-semibold text-white',
      },
      size: {
        sm: 'min-h-11 rounded-[10px] px-3 text-[15px]',
        md: 'min-h-12 rounded-[14px] px-5',
        lg: 'min-h-14 rounded-2xl px-6 text-lg',
      },
    },
    defaultVariants: { tone: 'primary', size: 'md' },
  },
)

type Props = ComponentProps<'button'> & VariantProps<typeof button> & { asChild?: boolean }

export function Button({ tone, size, className, asChild, type, ...props }: Props) {
  if (asChild) return <Slot.Root className={cn(button({ tone, size }), className)} {...props} />
  return <button type={type ?? 'button'} className={cn(button({ tone, size }), className)} {...props} />
}
