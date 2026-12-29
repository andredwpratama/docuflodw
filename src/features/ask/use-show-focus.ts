import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import type { Ask } from './use-ask'

const ABOVE = 96

/** Keeps the focused paragraph in sight until the reader scrolls. */
export function useShowFocus(ask: Ask, text: RefObject<HTMLDivElement | null>, above = ABOVE) {
  const moved = useRef(false)
  const { focus, jump, view } = ask
  const showing = view === 'read' ? focus : undefined

  useLayoutEffect(() => {
    const box = text.current
    if (!box || showing === undefined) return
    const scroll = () => {
      const row = box.querySelector(`[data-p="${showing}"]`)
      if (!row || moved.current) return
      box.scrollBy(0, row.getBoundingClientRect().top - box.getBoundingClientRect().top - above)
    }
    moved.current = false
    scroll()
    // The text moves when the fonts arrive or the window changes.
    const sizes = new ResizeObserver(scroll)
    sizes.observe(box)
    if (box.firstElementChild) sizes.observe(box.firstElementChild)
    return () => sizes.disconnect()
    // `jump` asks for the same paragraph again.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [showing, jump, text, above])

  useEffect(() => {
    const box = text.current
    if (!box) return
    const stop = () => {
      moved.current = true
    }
    const events = ['wheel', 'pointerdown', 'keydown'] as const
    for (const event of events) box.addEventListener(event, stop, { passive: true })
    return () => {
      for (const event of events) box.removeEventListener(event, stop)
    }
    // Another view has another scroll box.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [view, text])
}
