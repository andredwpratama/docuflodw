/** The ribbon from a passage to its tab. Decorative: the numbers already say the same. */
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import type { Ask } from './use-ask'

type Refs = {
  stage: RefObject<HTMLElement | null>
  text: RefObject<HTMLDivElement | null>
  answer: RefObject<HTMLDivElement | null>
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

/** The shape from a band (left, from `top` to `bottom`) to a tab (right), in stage coordinates. */
function shape(x0: number, top: number, bottom: number, x1: number, tabTop: number, tabBottom: number) {
  const m = (x0 + x1) / 2
  return `M${x0} ${top}C${m} ${top} ${m} ${tabTop} ${x1} ${tabTop}L${x1} ${tabBottom}C${m} ${tabBottom} ${m} ${bottom} ${x0} ${bottom}Z`
}

export function Ribbon({ ask, stage, text, answer }: { ask: Ask } & Refs) {
  const svg = useRef<SVGSVGElement>(null)
  const trace = useRef(() => {
    const [stageBox, textEl, answerEl] = [
      stage.current?.getBoundingClientRect(),
      text.current,
      answer.current,
    ]
    if (!stageBox || !svg.current) return
    for (const path of svg.current.querySelectorAll('path')) {
      const n = path.dataset['ribbon']
      const tab = answerEl?.querySelector(`[data-source="${n}"]`)?.getBoundingClientRect()
      const band = textEl?.querySelector(`[data-p="${n}"]`)?.getBoundingClientRect()
      if (!tab || !band || !textEl || !answerEl) {
        path.setAttribute('d', '')
        continue
      }
      const box = textEl.getBoundingClientRect()
      const panel = answerEl.getBoundingClientRect()
      const low = Math.min(box.bottom, stageBox.bottom)
      const top = clamp(band.top, box.top, low) - stageBox.top
      const bottom = Math.max(clamp(band.bottom, box.top, low) - stageBox.top, top + 3)
      const tabY = (y: number) => clamp(y, panel.top, panel.bottom) - stageBox.top
      const x0 = box.left + textEl.clientWidth - stageBox.left - 1
      const x1 = tab.left - stageBox.left + 1
      path.setAttribute('d', shape(x0, top, bottom, x1, tabY(tab.top), tabY(tab.bottom)))
    }
  })

  useLayoutEffect(() => trace.current())
  useEffect(() => {
    const run = () => trace.current()
    const [stageEl, textEl, answerEl] = [stage.current, text.current, answer.current]
    const sizes = new ResizeObserver(run)
    for (const el of [stageEl, textEl?.firstElementChild, answerEl?.firstElementChild])
      if (el) sizes.observe(el)
    textEl?.addEventListener('scroll', run, { passive: true })
    answerEl?.addEventListener('scroll', run, { passive: true })
    return () => {
      sizes.disconnect()
      textEl?.removeEventListener('scroll', run)
      answerEl?.removeEventListener('scroll', run)
    }
    // Another view or answer has other elements in the refs.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [ask.view, ask.active?.id, stage, text, answer])

  // The focused one is drawn last, so it lies on top.
  const order = ask.sources.toSorted((a, b) => Number(a === ask.focus) - Number(b === ask.focus))
  return (
    <div
      key={ask.fresh ? `flow-${ask.active?.id}` : 'still'}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[2] overflow-hidden max-[1081px]:hidden ${ask.fresh ? 'flow' : ''}`}
    >
      <svg ref={svg} className="block size-full">
        {order.map((n) => (
          <path
            key={n}
            data-ribbon={n}
            fill={n === ask.focus ? 'var(--color-hot)' : 'var(--color-hot-soft)'}
          />
        ))}
      </svg>
    </div>
  )
}
