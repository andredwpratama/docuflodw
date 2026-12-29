import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import type { DocumentSummary } from '@/lib/api-types'
import { count, drawing, kindLabel, openedLabel, whenLabel } from './format'

type Props = { document: DocumentSummary; onRemove: (document: DocumentSummary) => void }

/** The latest document: two columns and two rows, with real text on its paper. */
export function LeadFolder({ document, onRemove }: Props) {
  const { id, name, opening, cited, questions, rows } = document
  const params = { documentId: id }
  return (
    <article className="folder relative col-span-2 row-span-2 flex min-h-[428px] min-w-0 flex-col justify-end pt-[250px] max-md:col-span-1 max-md:row-span-1">
      <div aria-hidden="true" className="absolute inset-0 top-[34px] rounded-[22px] bg-cobalt-deep" />
      <div
        aria-hidden="true"
        className="absolute top-2.5 left-0 h-[60px] w-[190px] rounded-t-[18px] bg-cobalt-deep"
      />
      <div aria-hidden="true" className="lift absolute inset-x-10 top-0 h-80 max-md:inset-x-5">
        <div className="absolute top-3.5 right-1.5 bottom-0 -left-1.5 rotate-[2.6deg] rounded-[4px] bg-ice-strong" />
        <div className="absolute inset-0 -rotate-[1.6deg] overflow-hidden rounded-[4px] bg-white pt-[26px] font-doc text-[15px] leading-[1.55] wrap-anywhere shadow-folder">
          <p className="px-[34px] pb-2.5 max-md:px-5">
            <span className="line-clamp-3">{opening}</span>
          </p>
          {cited.slice(0, 2).map((sentence, i) => (
            <p key={sentence} className={`px-[34px] py-[9px] max-md:px-5 ${i ? 'bg-hot-soft' : 'bg-hot'}`}>
              <span className="line-clamp-2">{sentence}</span>
            </p>
          ))}
        </div>
      </div>
      <div className="on-blue relative flex flex-col gap-4 rounded-[8px_22px_22px_22px] bg-cobalt px-7 pt-6 pb-[26px] text-white shadow-[0_-10px_30px_rgba(10,15,61,0.28)] max-md:px-5 max-md:pb-5">
        <div>
          <h2 className="font-doc text-[30px] leading-[1.15] font-bold max-md:text-2xl">
            <Link
              to="/documents/$documentId/ask"
              params={params}
              data-folder={id}
              className="-mb-1.5 line-clamp-2 pb-1.5 wrap-anywhere no-underline"
            >
              {name}
            </Link>
          </h2>
          <p className="mt-1 text-[15px] text-ice">
            {kindLabel(document)}. {openedLabel(document.openedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-2">
            <span className="font-display text-[56px] leading-[0.9]">{count(questions)}</span>
            <span className="pr-4">{questions === 1 ? 'question' : 'questions'}</span>
            <span className="font-display text-[56px] leading-[0.9]">{count(rows)}</span>
            <span>{rows === 1 ? 'row' : 'rows'}</span>
          </p>
          <div className="flex gap-2 max-md:w-full">
            <Button
              tone="quietOnBlue"
              className="px-3.5"
              aria-label={`Remove ${name}`}
              onClick={() => onRemove(document)}
            >
              Remove
            </Button>
            <Button tone="outlineWhite" className="h-to-deep px-[18px]" asChild>
              <Link to="/documents/$documentId/extract" params={params} aria-label={`Extract from ${name}`}>
                Extract
              </Link>
            </Button>
            <Button tone="white" className="px-[26px] max-md:flex-1" asChild>
              <Link to="/documents/$documentId/ask" params={params} aria-label={`Ask ${name}`}>
                Ask
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </article>
  )
}

const action = 'press h-to-ice flex min-h-11 items-center rounded-[10px] px-2.5 text-[15px] font-bold'

export function Folder({ document, onRemove }: Props) {
  const { id, name, questions } = document
  const paper = drawing(id)
  const params = { documentId: id }
  return (
    <article className="folder relative flex min-h-[204px] min-w-0 flex-col justify-end pt-[94px]">
      <div aria-hidden="true" className="absolute inset-0 top-5 rounded-2xl bg-sky-light" />
      <div aria-hidden="true" className="absolute top-1.5 left-0 h-[34px] w-24 rounded-t-xl bg-sky-light" />
      <div aria-hidden="true" className="lift absolute inset-x-[18px] top-0 h-[120px]">
        <div
          className="flex h-full origin-bottom flex-col gap-1.5 rounded-[3px] bg-white px-4 py-3.5 shadow-folder-small"
          style={{ rotate: paper.tilt }}
        >
          {paper.widths.map((width, line) => (
            <span
              key={line}
              className={`h-[5px] shrink-0 rounded-[1px] ${
                line === 0 ? 'bg-ink' : questions && line === paper.asked ? 'bg-hot' : 'bg-ice-strong'
              }`}
              style={{ width: `${width}%` }}
            />
          ))}
        </div>
      </div>
      <div className="relative rounded-[6px_16px_16px_16px] bg-ice-strong pt-3.5 pr-2 pb-2 pl-[18px] shadow-[0_-6px_18px_rgba(10,15,61,0.16)]">
        <h2 className="font-doc text-lg leading-[1.25] font-bold">
          {/* The name covers the whole front, so it is easy to hit. */}
          <Link
            to="/documents/$documentId/ask"
            params={params}
            data-folder={id}
            title={name}
            className="block truncate no-underline after:absolute after:inset-0"
          >
            {name}
          </Link>
        </h2>
        <p className="mt-0.5 text-sm leading-[1.4]">{kindLabel(document)}</p>
        <div className="flex flex-wrap items-center justify-between gap-x-1">
          <span className="text-sm">{whenLabel(document.openedAt)}</span>
          <span className="relative ml-auto flex">
            <Link
              to="/documents/$documentId/extract"
              params={params}
              aria-label={`Extract from ${name}`}
              className={`${action} no-underline`}
            >
              Extract
            </Link>
            <button
              type="button"
              className={action}
              aria-label={`Remove ${name}`}
              onClick={() => onRemove(document)}
            >
              Remove
            </button>
          </span>
        </div>
      </div>
    </article>
  )
}
