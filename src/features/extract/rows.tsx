import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  globalFilteringFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { memo, useCallback, useMemo } from 'react'
import { cn } from '@/components/cn'
import { useToast } from '@/components/toast'
import { Button } from '@/components/ui/button'
import { Popover } from '@/components/ui/popover'
import { fileName, toCsv, toJson, toTsv } from '@/lib/export'
import { isOpen, rowLabel } from '@/lib/rows'
import type { ExtractRow, ExtractValue } from '@/lib/types'
import type { Cell, Extract } from './use-extract'
import { cellText, nameOf } from './words'

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
})
const helper = createColumnHelper<typeof features, ExtractRow>()

export function Rows({ extract }: { extract: Extract }) {
  const { rows, fields, picked, pick, summary, onlyOpen } = extract
  const data = rows ?? NONE
  const columns = useMemo(
    () =>
      helper.columns(
        fields.map((f) => helper.accessor((row) => row.values[f.id], { id: f.id, header: nameOf(f) })),
      ),
    [fields],
  )
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (row) => row.id,
    state: { globalFilter: onlyOpen ? 'open' : '' },
    getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row) => fields.some((f) => isOpen(row.original.values[f.id])),
  })
  const shown = table.getRowModel().rows

  // Stable, so choosing a value redraws two cells and not six thousand.
  const onPick = useCallback((rowId: string, fieldId: string) => pick({ rowId, fieldId }), [pick])

  return (
    <section
      aria-label="Rows"
      className="on-sheet relative flex min-h-0 flex-1 flex-col bg-white pt-3 pl-12 text-ink shadow-rise-table max-[1081px]:flex-none max-[1081px]:pb-8 max-md:pl-5"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-5 gap-y-1 pr-12 max-md:pr-5">
        <div role="status">
          <h2 className="text-lg font-bold">{summary.text}</h2>
        </div>
        <div className="flex items-center gap-3 max-md:w-full max-md:justify-between">
          <label className="flex min-h-11 items-center gap-2.5">
            <input
              type="checkbox"
              className="size-5"
              checked={onlyOpen}
              onChange={(event) => extract.setOnlyOpen(event.target.checked)}
            />
            Only rows to check
          </label>
          <ExportMenu extract={extract} />
        </div>
      </div>
      <div
        className={cn(
          'slim min-h-0 flex-1 overflow-auto pr-12 pb-6 max-[1081px]:max-h-[70dvh] max-md:pr-5',
          extract.fresh && 'enter',
        )}
      >
        <table
          className="w-full table-fixed border-collapse tabular-nums"
          style={{ minWidth: fields.length * 128 }}
        >
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    className="sticky top-0 z-[1] h-10 truncate bg-white px-1.5 text-left text-sm font-normal text-ink-soft"
                  >
                    {String(header.column.columnDef.header)}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {shown.map((row) => {
              const label = rowLabel(row.original, fields, data.indexOf(row.original))
              return (
                <tr key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <ValueCell
                      key={cell.id}
                      rowId={row.id}
                      fieldId={cell.column.id}
                      label={`${label}, ${String(cell.column.columnDef.header)}`}
                      value={cell.getValue() as ExtractValue | undefined}
                      on={isAt(picked, row.id, cell.column.id)}
                      onPick={onPick}
                    />
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
        {onlyOpen && !shown.length && (
          <p className="mt-4 ml-2.5 font-display text-[32px] leading-[1.1]">Every value is checked</p>
        )}
      </div>
    </section>
  )
}

const NONE: ExtractRow[] = []
const isAt = (picked: Cell | null, rowId: string, fieldId: string) =>
  picked?.rowId === rowId && picked.fieldId === fieldId

const ValueCell = memo(function ValueCell(props: {
  rowId: string
  fieldId: string
  label: string
  value: ExtractValue | undefined
  on: boolean
  onPick: (rowId: string, fieldId: string) => void
}) {
  const { rowId, fieldId, value, on } = props
  const open = isOpen(value)
  const text = cellText(value)
  return (
    <td className="border-t border-ice-strong p-0">
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${props.label}: ${text}${open ? ', to check' : ''}`}
        title={text.length > 14 ? text : undefined}
        onClick={() => props.onPick(rowId, fieldId)}
        className={cn(
          'h-[53px] w-full truncate rounded-lg border-3 px-[3px] text-left text-[15px]',
          on ? 'border-cobalt' : 'border-transparent',
          open ? 'bg-hot-soft font-bold' : on ? 'bg-ice' : 'h-to-ice',
          value?.text ? 'font-doc' : !open && 'text-ink-soft',
        )}
      >
        {text}
      </button>
    </td>
  )
})

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function ExportMenu({ extract }: { extract: Extract }) {
  const { say } = useToast()
  const { fields, summary } = extract
  const rows = extract.rows ?? NONE
  const save = (extension: 'csv' | 'json') => {
    const name = fileName(extract.document.name, extension)
    if (extension === 'csv') download(name, 'text/csv;charset=utf-8', toCsv(rows, fields))
    else download(name, 'application/json', toJson(rows, fields))
    say(`${name} downloaded`)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toTsv(rows, fields))
      say(`${rows.length} ${rows.length === 1 ? 'row' : 'rows'} copied`)
    } catch {
      say('The browser did not allow copying.')
    }
  }
  const item = 'h-to-ice min-h-11 rounded-[10px] px-3 text-left'
  return (
    <Popover
      label="Export"
      origin="85% 0"
      className="flex w-[300px] flex-col p-2.5"
      trigger={
        <Button className="min-h-11 rounded-xl px-5.5" disabled={!fields.length}>
          Export
        </Button>
      }
    >
      {(close) => (
        <>
          {summary.open > 0 && (
            <p className="mb-1.5 rounded-[10px] bg-hot-soft p-3 text-[15px] leading-[1.4]">
              {summary.open === 1
                ? '1 value still needs a check.'
                : `${summary.open} values still need a check.`}{' '}
              The file marks them in a To check column.
            </p>
          )}
          {(
            [
              ['Download CSV', () => save('csv')],
              ['Download JSON', () => save('json')],
              ['Copy rows for a spreadsheet', () => void copy()],
            ] as const
          ).map(([label, act]) => (
            <button
              key={label}
              type="button"
              className={item}
              onClick={() => {
                act()
                close()
              }}
            >
              {label}
            </button>
          ))}
        </>
      )}
    </Popover>
  )
}
