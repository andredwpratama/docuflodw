import { type FormEvent, useRef, useState } from 'react'
import { explain } from '@/api/client'
import { Button } from '@/components/ui/button'
import { MAX_CHARACTERS, MAX_NAME } from '@/lib/limits'
import { buildBlocks, facts, nameFrom, toStored } from '@/lib/split'
import type { NewDocument } from './actions'
import { count } from './format'
import { TooLong } from './too-long'

const EMPTY = { length: 0, blank: true }
const label = 'text-sm text-ink-soft'

export function PasteForm({
  hidden,
  onAdd,
}: {
  hidden: boolean
  onAdd: (document: NewDocument) => Promise<void>
}) {
  // The text stays in the textarea itself: copying 500,000 characters into state on every key is slow.
  const name = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLTextAreaElement>(null)
  const [typed, setTyped] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string>()
  const [tooLong, setTooLong] = useState<number>()
  const busy = useRef(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const text = body.current!.value
    if (busy.current || !/\S/.test(text)) return
    setFailure(undefined)
    if (text.length > MAX_CHARACTERS) return setTooLong(text.length)
    const blocks = buildBlocks(text, { headings: [], pages: [] })
    const stored = Math.max(toStored(blocks).text.length, facts(blocks).characters)
    if (stored > MAX_CHARACTERS) return setTooLong(stored)

    busy.current = true
    setSaving(true)
    try {
      await onAdd({
        name: name.current!.value.trim() || nameFrom(text),
        source: 'paste',
        pages: null,
        blocks,
      })
      name.current!.value = ''
      body.current!.value = ''
      setTyped(EMPTY)
    } catch (error) {
      setFailure(explain(error))
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  const over = typed.length - MAX_CHARACTERS
  return (
    <>
      {tooLong !== undefined && !hidden && (
        <TooLong
          characters={tooLong}
          action="Back to the text"
          onAction={() => {
            setTooLong(undefined)
            requestAnimationFrame(() => body.current?.focus())
          }}
        />
      )}
      <form
        onSubmit={(event) => void submit(event)}
        hidden={hidden || tooLong !== undefined}
        className="flex min-h-[380px] flex-1 flex-col gap-4 [&[hidden]]:hidden"
      >
        <div className="relative flex flex-1 text-ink">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 inset-y-1.5 rotate-[2.4deg] rounded-[4px] bg-sky"
          />
          <div className="on-sheet relative flex flex-1 flex-col gap-1.5 rounded-[4px] bg-white px-[22px] py-5 shadow-[0_16px_40px_rgba(0,0,0,0.4)]">
            <label htmlFor="doc-name" className={label}>
              Name
            </label>
            <input
              id="doc-name"
              ref={name}
              maxLength={MAX_NAME}
              readOnly={saving}
              autoComplete="off"
              placeholder="Uses the first line if empty"
              className="h-11 w-full shrink-0 border-b-2 border-edge bg-transparent font-doc text-lg font-semibold"
            />
            <label htmlFor="doc-body" className={`mt-2.5 ${label}`}>
              Text
            </label>
            <textarea
              id="doc-body"
              ref={body}
              readOnly={saving}
              spellCheck={false}
              onChange={(event) => {
                const { value } = event.target
                setTyped({ length: value.length, blank: !/\S/.test(value) })
                setFailure(undefined)
              }}
              placeholder="Paste the document here"
              className="slim min-h-[140px] w-full flex-1 resize-none bg-transparent font-doc text-base leading-[1.6]"
            />
            <p className="text-sm text-ink-soft">
              {count(typed.length)} of {count(MAX_CHARACTERS)} characters, about{' '}
              {count(Math.ceil(typed.length / 4))} tokens
              {over > 0 && <strong className="text-ink">, {count(over)} too many</strong>}
            </p>
          </div>
        </div>
        {failure && (
          <p role="alert" className="rounded-2xl bg-hot-soft px-4 py-3 text-ink">
            {failure}
          </p>
        )}
        <Button type="submit" tone="add" size="lg" disabled={typed.blank || saving}>
          {saving ? 'Adding…' : 'Add document'}
        </Button>
      </form>
    </>
  )
}
