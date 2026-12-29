import { ApiError } from '@/api/client'
import { LogoMark } from './art'
import { Button } from './ui/button'

/** A whole page that could not load. Follows the layout of "The AI went quiet". */
export function Trouble(props: { error?: unknown; missing?: boolean }) {
  const code = props.error instanceof ApiError ? props.error.code : undefined
  const missing = props.missing || code === 'not_found'
  const title = missing ? 'Nothing here' : code === 'offline' ? 'No connection' : 'That did not load'
  const text = missing
    ? 'This page or document does not exist, or it was removed.'
    : code === 'offline'
      ? 'Check your connection and try again. What you saved is safe.'
      : 'Something went wrong on our side. What you saved is safe.'
  return (
    <main className="on-blue flex min-h-dvh flex-col bg-cobalt px-14 py-8 text-white max-md:px-5">
      <p className="flex items-center gap-3 text-[22px] font-bold">
        <LogoMark />
        DocuFlow
      </p>
      <div
        role="alert"
        className="on-light my-auto flex max-w-xl flex-col gap-4 rounded-[20px] bg-hot-soft p-6 text-ink"
      >
        <h1 className="font-display text-[34px] leading-[1.05]">{title}</h1>
        <p className="text-[17px]">{text}</p>
        <div className="flex flex-wrap gap-2">
          {!missing && <Button onClick={() => window.location.reload()}>Try again</Button>}
          <Button tone={missing ? 'primary' : 'outlineInk'} asChild>
            <a href="/library">Go to library</a>
          </Button>
        </div>
      </div>
    </main>
  )
}
