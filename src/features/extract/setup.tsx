import { useRef, useState } from 'react'
import { cn } from '@/components/cn'
import { DraftInput } from '@/components/draft-input'
import { Button } from '@/components/ui/button'
import { Choice } from '@/components/ui/choice'
import { useFocusLater } from '@/components/use-focus-later'
import type { ExtractField, FieldType } from '@/lib/types'
import type { Extract } from './use-extract'
import { nameOf } from './words'

const TYPES: FieldType[] = ['Text', 'Number', 'Money', 'Date']
const dark = 'h-to-ink rounded-[10px]'

export function Setup({ extract }: { extract: Extract }) {
  const { document, mode, extraction, fields, running, rows } = extract
  const list = useRef<HTMLDivElement>(null)
  const focusLater = useFocusLater()
  const addButton = useRef<HTMLButtonElement>(null)
  /** On a phone the fields fold away once there are rows. */
  const [open, setOpen] = useState(false)
  const folded = rows !== null && !open

  const fieldInput = (id: string) => list.current?.querySelector<HTMLInputElement>(`[data-field="${id}"]`)
  const add = () => {
    setOpen(true)
    const id = extract.addField()
    focusLater(() => fieldInput(id))
  }
  const remove = (field: ExtractField) => {
    const at = fields.indexOf(field)
    const next = fields[at + 1] ?? fields[at - 1]
    extract.removeField(field)
    ;((next && fieldInput(next.id)) || addButton.current)?.focus()
  }

  return (
    <section
      aria-label="What to extract"
      className="on-blue slim flex min-h-0 flex-[0_0_352px] flex-col gap-3 overflow-y-auto rounded-tr-[36px] bg-cobalt-deep pt-6.5 pr-7 pb-4.5 pl-14 text-white max-[1081px]:flex-none max-[1081px]:overflow-visible max-[1081px]:pb-7 max-md:px-5"
    >
      <h1
        title={document.name}
        className="-mb-1 line-clamp-3 shrink-0 pb-1 font-doc text-[22px] leading-[1.2] font-bold tracking-[-0.01em] wrap-anywhere"
      >
        {document.name}
      </h1>
      <Choice
        name="shape"
        legend="One row for each"
        showLegend
        tone="cobalt"
        value={mode}
        onChange={extract.setMode}
        options={[
          { value: 'item', label: 'Item' },
          { value: 'document', label: 'Document' },
        ]}
      />
      {rows && (
        <Button
          tone="outlineWhite"
          className="h-to-ink md:hidden"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide the fields' : 'Change the fields'}
        </Button>
      )}
      <div className={cn('flex flex-col gap-3', folded && 'max-md:hidden')}>
        {mode === 'item' && (
          <label htmlFor="item-name" className="flex flex-col gap-1 text-sm">
            The item is a
            <DraftInput
              id="item-name"
              value={extraction.itemName}
              onText={extract.setItemName}
              maxLength={80}
              autoComplete="off"
              placeholder="invoice line, room, person"
              className="h-11 w-full border-b-2 border-sky-light bg-transparent text-lg font-semibold caret-white placeholder:font-normal placeholder:text-ice-strong"
            />
          </label>
        )}
        <div ref={list} className="flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-sm">
              {fields.length} {fields.length === 1 ? 'field' : 'fields'}
            </h2>
            <button
              ref={addButton}
              type="button"
              disabled={!extract.canAdd}
              onClick={add}
              className={`press -mr-3 min-h-11 px-3 text-[15px] font-bold disabled:text-ice-strong ${dark}`}
            >
              Add field
            </button>
          </div>
          {fields.map((field) => (
            <div
              key={field.id}
              className="grid grid-cols-[minmax(0,1fr)_84px_44px] items-center border-t border-rule-deep"
            >
              <DraftInput
                data-field={field.id}
                value={field.name}
                onText={(name) => extract.updateField(field.id, { name })}
                maxLength={80}
                autoComplete="off"
                aria-label="Field name"
                placeholder="Name this field"
                className="h-11 min-w-0 bg-transparent font-semibold caret-white placeholder:font-normal placeholder:text-ice-strong"
              />
              <select
                value={field.type}
                onChange={(event) => extract.updateField(field.id, { type: event.target.value as FieldType })}
                aria-label={`Type of ${nameOf(field)}`}
                className="h-11 rounded-lg bg-cobalt-deep text-[15px] text-ice"
              >
                {TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Remove field ${nameOf(field)}`}
                onClick={() => remove(field)}
                className={`press grid size-11 place-items-center ${dark}`}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M2 2l10 10M12 2L2 12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-auto flex flex-col gap-2 pt-2">
        <button
          type="button"
          disabled={!extract.canRun}
          onClick={extract.start}
          className="press h-to-ink min-h-14 rounded-2xl border-2 border-white bg-white text-lg font-bold text-ink disabled:bg-transparent disabled:text-ice"
        >
          {running
            ? 'Extracting'
            : rows
              ? 'Extract again'
              : `Extract ${fields.length} ${fields.length === 1 ? 'field' : 'fields'}`}
        </button>
        <p className="text-sm leading-[1.4] text-ice">{extract.note}</p>
      </div>
    </section>
  )
}
