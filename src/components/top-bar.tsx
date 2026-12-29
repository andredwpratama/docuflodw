import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { api } from '@/api/client'
import { documentsQuery, useMe } from '@/api/queries'
import type { Balance } from '@/lib/api-types'
import { litBars, resetLabel } from '@/lib/balance'
import { LogoMark } from './art'
import { cn } from './cn'
import { useToast } from './toast'
import { Popover } from './ui/popover'

type Tone = 'cobalt' | 'ice'
type Page = 'library' | 'ask' | 'extract'

export function TopBar({ tone, page }: { tone: Tone; page?: Page }) {
  const me = useMe()
  const hover = tone === 'cobalt' ? 'h-to-deep' : 'h-to-ice'
  return (
    <header
      className={cn(
        'relative z-10 flex min-h-20 shrink-0 flex-wrap items-center justify-between gap-x-6 pr-12 pl-14 max-[1081px]:gap-x-3',
        'max-md:gap-y-2 max-md:px-5 max-md:py-3',
        tone === 'cobalt' ? 'on-blue text-white' : 'on-sheet text-ink',
      )}
    >
      <Link
        to="/library"
        className="flex min-h-11 flex-[1_1_300px] items-center gap-3 text-[22px] font-bold no-underline max-[1081px]:flex-auto max-md:text-lg"
      >
        <LogoMark />
        DocuFlow
      </Link>
      <Tabs tone={tone} page={page} />
      <div className="flex flex-[1_1_300px] items-center justify-end gap-2 max-[1081px]:flex-none max-[1081px]:gap-0">
        {me && <Quota balance={me.balance} hover={hover} />}
        <Account provider={me?.provider} hover={hover} />
      </div>
    </header>
  )
}

/** Outside a document, Ask and Extract open the last one read. With an empty library they are off. */
function Tabs({ tone, page }: { tone: Tone; page?: Page }) {
  const { documentId } = useParams({ strict: false })
  const { data: documents } = useQuery(documentsQuery)
  const target = documentId ?? documents?.[0]?.id
  const link = (current: boolean) =>
    cn(
      'flex min-h-11 items-center justify-center rounded-xl px-5.5 no-underline max-[1081px]:px-3.5 max-md:flex-1 max-md:px-2',
      !current && 'press',
      current && (tone === 'cobalt' ? 'bg-white font-bold text-ink' : 'bg-cobalt font-bold text-white'),
    )
  const tool = (name: 'ask' | 'extract', label: string) =>
    target ? (
      <Link
        to={name === 'ask' ? '/documents/$documentId/ask' : '/documents/$documentId/extract'}
        params={{ documentId: target }}
        className={link(page === name)}
        aria-current={page === name ? 'page' : undefined}
      >
        {label}
      </Link>
    ) : (
      <span
        aria-disabled="true"
        className={cn(
          link(false),
          'cursor-not-allowed',
          tone === 'cobalt' ? 'text-ice-strong' : 'text-ink-soft',
        )}
      >
        {label}
      </span>
    )
  return (
    <nav
      aria-label="Main"
      className={cn(
        'flex gap-1 rounded-2xl p-[5px] max-md:order-last max-md:w-full',
        tone === 'cobalt' ? 'bg-cobalt-deep' : 'bg-white',
      )}
    >
      <Link
        to="/library"
        className={link(page === 'library')}
        aria-current={page === 'library' ? 'page' : undefined}
      >
        Library
      </Link>
      {tool('ask', 'Ask')}
      {tool('extract', 'Extract')}
    </nav>
  )
}

function Quota({ balance, hover }: { balance: Balance; hover: string }) {
  const { left, allowance, resetsAt } = balance
  const back = resetLabel(resetsAt)
  const lit = litBars(left, allowance)
  return (
    <Popover
      label="Free AI answers"
      origin="70% 0"
      className="w-80 max-w-[calc(100vw-32px)] p-6"
      trigger={
        <button
          type="button"
          className={cn(
            'press flex min-h-12 items-center gap-3 rounded-xl px-3',
            'max-md:flex-col max-md:items-end max-md:justify-center max-md:gap-1 max-md:px-2',
            hover,
          )}
        >
          <span className="font-display text-2xl max-md:leading-none">{left}</span>
          <span className="flex flex-col items-start gap-[5px]">
            <span className="text-[13px] leading-none max-md:text-xs max-md:leading-none">
              {left === 0 ? `AI back at ${back}` : 'AI answers left'}
              <span className="sr-only">{left === 0 ? ', none left today' : ' today'}</span>
            </span>
            <span aria-hidden="true" className="flex gap-0.5 max-md:hidden">
              {Array.from({ length: 20 }, (_, bar) => (
                <span
                  key={bar}
                  className={cn('h-2.5 w-1 rounded-[1px] bg-current', bar >= lit && 'opacity-30')}
                />
              ))}
            </span>
          </span>
        </button>
      }
    >
      <p className="mb-2 text-lg font-bold">Free AI answers, back at {back}</p>
      <p className="text-[15px] text-ink-soft">
        Deep analysis and Extract use them. Fast scan never does, so you can always search a document.
      </p>
    </Popover>
  )
}

const PROVIDER = { google: 'Google', github: 'GitHub' }

function Account({ provider, hover }: { provider?: 'google' | 'github'; hover: string }) {
  const { say } = useToast()
  const signOut = async () => {
    try {
      await api.send('POST', '/api/auth/sign-out')
      // A full load drops every cached document from memory.
      window.location.assign('/sign-in')
    } catch {
      say('Signing out did not work. Try again.')
    }
  }
  const item = 'h-to-ice flex min-h-11 w-full items-center rounded-[10px] px-3 text-left no-underline'
  return (
    <Popover
      label="Account"
      origin="85% 0"
      className="flex w-[230px] flex-col p-2.5"
      trigger={
        <button type="button" className={cn('press min-h-12 rounded-xl px-3.5', hover)}>
          Account
        </button>
      }
    >
      <p className="px-3 py-2 text-sm text-ink-soft">
        {provider ? `Signed in with ${PROVIDER[provider]}` : 'Signed in'}
      </p>
      <Link to="/security" className={item}>
        Security
      </Link>
      <Link to="/privacy" className={item}>
        Privacy
      </Link>
      <button type="button" className={item} onClick={() => void signOut()}>
        Sign out
      </button>
    </Popover>
  )
}
