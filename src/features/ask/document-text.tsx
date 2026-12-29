import { memo, type ReactNode, type Ref, useDeferredValue, useRef, useState } from 'react'
import { useBlocker } from '@tanstack/react-router'
import { cn } from '@/components/cn'
import type { OpenDocument } from '@/api/queries'
import { factsOfDraft } from '@/lib/split'
import type { Block, Paragraph } from '@/lib/types'
import type { Ask } from './use-ask'
import { plural } from './words'

type Band = 'focus' | 'cited' | 'near' | 'none'
const BAND: Record<Band, string> = {
  focus: 'bg-hot',
  cited: 'bg-hot-soft',
  near: 'bg-ice',
  none: '',
}

const PageMark = memo(({ page, compact }: { page: number; compact: boolean }) => (
  <p
    className={cn(
      'border-t-2 border-dashed border-ice-strong font-ui text-ink-soft',
      compact ? 'mt-[18px] mr-5 mb-1.5 ml-13 pt-2 text-sm' : 'mt-5.5 mr-7 mb-2 ml-18 pt-2.5 text-[13px]',
    )}
  >
    Page {page}
  </p>
))

const Row = memo(
  ({ block, band, marked, compact }: { block: Paragraph; band: Band; marked: string; compact: boolean }) => {
    const sentences = marked ? marked.split(',').map(Number) : []
    const strong = band !== 'none'
    return (
      <div
        data-p={block.number}
        className={cn(
          'grid wrap-anywhere',
          compact
            ? 'grid-cols-[40px_minmax(0,1fr)] gap-x-3 py-2 pr-5'
            : 'grid-cols-[56px_minmax(0,1fr)] gap-x-4 py-[9px] pr-7',
          BAND[band],
        )}
      >
        <span
          className={cn(
            'justify-self-end font-ui text-sm leading-[26px]',
            strong ? 'font-bold text-ink' : 'text-ink-soft',
          )}
        >
          {block.number}
        </span>
        <p className="whitespace-pre-line">
          {sentences.length
            ? block.sentences.map((sentence, i) => (
                <span key={i}>
                  {i > 0 && ' '}
                  <span
                    className={
                      sentences.includes(i) ? 'underline decoration-2 underline-offset-4' : undefined
                    }
                  >
                    {sentence}
                  </span>
                </span>
              ))
            : block.text}
        </p>
      </div>
    )
  },
)

const Heading = memo(({ text, compact }: { text: string; compact: boolean }) => (
  <h2
    className={cn(
      'text-xl leading-[1.3] font-bold wrap-anywhere',
      compact ? 'mt-3 mr-5 mb-1 ml-13' : 'mt-3.5 mr-7 mb-1 ml-18',
    )}
  >
    {text}
  </h2>
))

const pageBefore = (blocks: Block[], i: number) => (i ? blocks[i - 1]!.page : 1)

export function DocumentText({
  ask,
  ref,
  compact = false,
}: {
  ask: Ask
  ref: Ref<HTMLDivElement>
  compact?: boolean
}) {
  const { blocks } = ask.document
  const bandOf = (n: number): Band => {
    if (ask.cited.has(n)) return ask.focus === n ? 'focus' : 'cited'
    return ask.focus === n || ask.reading.includes(n) ? 'near' : 'none'
  }
  return (
    <div
      ref={ref}
      // A scrolling region must be reachable from the keyboard.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="region"
      aria-label="Document text"
      className={cn(
        'slim min-h-0 flex-1 overflow-y-auto font-doc text-base leading-[1.6]',
        compact ? 'pb-15' : 'pt-1 pb-20',
      )}
    >
      <div>
        {blocks.map((block, i) => (
          <div key={i}>
            {block.page !== pageBefore(blocks, i) && <PageMark page={block.page} compact={compact} />}
            {block.kind === 'h' ? (
              <Heading text={block.text} compact={compact} />
            ) : (
              <Row
                block={block}
                band={bandOf(block.number)}
                marked={ask.cited.get(block.number)?.join(',') ?? ''}
                compact={compact}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export const EDIT_FORM = 'edit-text'

export function EditText({
  from,
  ask,
  className,
  children,
}: {
  from: OpenDocument
  ask: Ask
  className?: string
  children?: ReactNode
}) {
  const [original] = useState(() => from.blocks.map((b) => b.text).join('\n\n'))
  const [draft, setDraft] = useState(original)
  const facts = factsOfDraft(from.blocks, useDeferredValue(draft))
  const body = useRef<HTMLTextAreaElement>(null)
  const unsaved = () => body.current !== null && body.current.value !== original
  useBlocker({
    shouldBlockFn: () => unsaved() && !window.confirm('Leave without saving the text?'),
    enableBeforeUnload: unsaved,
  })
  return (
    <form
      id={EDIT_FORM}
      onSubmit={(event) => {
        event.preventDefault()
        ask.saveEdit(body.current!.value)
      }}
      className={cn('flex min-h-0 flex-1 flex-col gap-2', className)}
    >
      <label htmlFor="doc-text" className="text-sm text-ink-soft">
        Leave a blank line between paragraphs. Earlier answers will lose their sources.
      </label>
      <textarea
        id="doc-text"
        ref={body}
        // Edit text was pressed to type here.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        defaultValue={original}
        readOnly={ask.saving}
        spellCheck={false}
        onChange={(event) => setDraft(event.target.value)}
        className="slim min-h-0 w-full flex-1 resize-none rounded-md border-2 border-cobalt bg-white p-4 font-doc leading-[1.6]"
      />
      {ask.failure && (
        <p role="alert" className="rounded-xl bg-hot-soft px-4 py-3">
          {ask.failure}
        </p>
      )}
      <p className="text-sm text-ink-soft">
        {plural(facts.paragraphs, 'paragraph')}, {plural(facts.characters, 'character')},{' '}
        {plural(facts.tokens, 'token')}
      </p>
      {children}
    </form>
  )
}
