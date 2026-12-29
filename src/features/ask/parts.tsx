/** Pieces shared by the desktop and the phone layout of Ask. */
import { Button } from '@/components/ui/button'
import { Choice } from '@/components/ui/choice'
import type { Mode } from '@/lib/types'
import type { Ask } from './use-ask'
import { isLocal } from './use-questions'
import { shortAnswer } from './words'

export function Failed({ ask, compact = false }: { ask: Ask; compact?: boolean }) {
  const { noAi, active, backAt } = ask
  const text = noAi
    ? 'Your free AI answers are used up. Fast scan still finds and quotes the right line.'
    : active && isLocal(active.id)
      ? 'The service did not respond, so your question is not saved yet.'
      : 'The service did not respond. Your question is saved and no answer was used up.'
  return (
    <div
      role="alert"
      className={`on-light flex flex-col bg-hot-soft text-ink ${compact ? 'mt-3 gap-3 rounded-[18px] p-5' : 'gap-4 rounded-[20px] p-6'}`}
    >
      <p className={`font-display leading-[1.05] ${compact ? 'text-[28px]' : 'text-[34px]'}`}>
        {noAi ? `AI is back at ${backAt}` : 'The AI went quiet'}
      </p>
      <p className="text-[17px]">{text}</p>
      <div className="flex flex-wrap gap-2">
        {!noAi && (
          <Button disabled={ask.locked || ask.busy} onClick={() => ask.askAgain('deep')}>
            Try again
          </Button>
        )}
        <Button
          tone={noAi ? 'primary' : 'outlineInk'}
          disabled={ask.locked || ask.busy}
          onClick={() => ask.askAgain('fast')}
        >
          Use Fast scan
        </Button>
      </div>
    </div>
  )
}

export function ModeChoice({ ask }: { ask: Ask }) {
  return (
    <Choice<Mode>
      name="mode"
      legend="How to answer"
      tone="ice"
      value={ask.mode}
      onChange={ask.setMode}
      options={[
        { value: 'fast', label: 'Fast scan' },
        { value: 'deep', label: 'Deep analysis', disabled: ask.noAi },
      ]}
      className="md:flex"
      optionClassName="md:pr-3.5"
    />
  )
}

export const placeholder = (ask: Ask) =>
  ask.view === 'removed'
    ? 'Restore the document to ask about it'
    : ask.view === 'edit'
      ? 'Save the text first'
      : 'Type your question'

/** Tells a screen reader that the answer has come. */
export function Announcer({ ask }: { ask: Ask }) {
  const q = ask.active
  const text =
    ask.fresh && q
      ? `${shortAnswer(q)}. ${q.citations.map((c) => c.text).join(' ')}`.replace(/^Quote\. /, '')
      : ''
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  )
}

export function Removed({ ask, compact = false }: { ask: Ask; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-start gap-4 ${compact ? 'px-6 py-8' : 'pt-6 pr-10 pb-10 pl-18'}`}>
      <h2 className="font-display text-[40px] leading-[1.05]">Removed</h2>
      <p className="max-w-[40ch] text-ink-soft">
        The text, questions and extracted rows go with it. You can bring it back until you leave this page.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={ask.moving} onClick={ask.restore}>
          Restore document
        </Button>
        <Button tone="quiet" className="font-bold" asChild>
          <a href="/library">Go to library</a>
        </Button>
      </div>
    </div>
  )
}
