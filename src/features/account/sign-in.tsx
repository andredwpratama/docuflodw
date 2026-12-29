import { Link, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { api } from '@/api/client'
import { LogoMark } from '@/components/art'
import { cn } from '@/components/cn'
import { useTitle } from '@/components/use-title'
import { SignInArt } from './sign-in-art'

type Provider = 'google' | 'github'

const PROVIDERS: { id: Provider; name: string; look: string; path: string }[] = [
  {
    id: 'google',
    name: 'Google',
    look: 'bg-white text-ink',
    path: 'M12.2 10.2v3.9h5.5c-.3 1.3-1.7 3.9-5.5 3.9a6 6 0 1 1 0-12c1.9 0 3.2.8 3.9 1.5l2.7-2.6A9.7 9.7 0 0 0 12.2 2.3a9.7 9.7 0 1 0 0 19.4c5.6 0 9.3-3.9 9.3-9.5 0-.7 0-1.300-.2-2z',
  },
  {
    id: 'github',
    name: 'GitHub',
    look: 'bg-ink text-white',
    path: 'M12 1.500a10.500 10.500 0 0 0-3.300 20.500c.5.1.7-.2.7-.5v-1.900c-2.900.6-3.500-1.300-3.500-1.300-.5-1.200-1.200-1.500-1.200-1.500-1-.7.1-.7.1-.7 1 .1 1.600 1.100 1.600 1.100 1 1.600 2.500 1.200 3.100.9.1-.7.4-1.200.7-1.400-2.300-.3-4.800-1.200-4.800-5.200 0-1.200.4-2.100 1.100-2.800-.1-.3-.5-1.400.1-2.800 0 0 .9-.3 2.900 1.100a10 10 0 0 1 5.200 0c2-1.400 2.900-1.100 2.900-1.100.6 1.400.2 2.500.1 2.800.7.7 1.100 1.600 1.100 2.800 0 4-2.500 4.900-4.800 5.200.4.3.7.9.7 1.900v2.900c0 .3.2.6.7.5A10.500 10.500 0 0 0 12 1.500z',
  },
]

export function SignIn() {
  const { ended, error } = useSearch({ from: '/sign-in' })
  const [going, setGoing] = useState<Provider | null>(null)
  const [failed, setFailed] = useState<Provider | null>(null)
  useTitle('Sign in')

  const start = async (provider: Provider) => {
    setGoing(provider)
    setFailed(null)
    try {
      const { url } = await api.send<{ url: string }>('POST', '/api/auth/sign-in/social', {
        provider,
        callbackURL: '/library',
        errorCallbackURL: '/sign-in',
      })
      window.location.assign(url)
    } catch {
      setGoing(null)
      setFailed(provider)
    }
  }

  const trouble = failed
    ? `${PROVIDERS.find((p) => p.id === failed)?.name} did not answer. Try again, or use the other one.`
    : error
      ? 'Signing in did not finish. Try again.'
      : ''
  return (
    <main className="on-blue relative flex min-h-dvh overflow-hidden bg-cobalt text-white">
      <SignInArt />
      <p className="absolute top-8 left-12 flex items-center gap-3 text-2xl font-bold max-[900px]:left-6">
        <LogoMark />
        DocuFlow
      </p>
      <div className="relative ml-[max(760px,calc(50vw+100px))] flex w-[460px] flex-col gap-7 pb-6 max-[900px]:ml-0 max-[900px]:w-auto max-[900px]:flex-1 max-[900px]:px-6 max-[900px]:pt-24 max-[900px]:pb-8">
        <p className="mb-[18px] h-[290px] pt-[88px] pl-3 font-display text-[96px] leading-none tracking-[-0.04em] whitespace-nowrap text-ink max-[900px]:-mx-6 max-[900px]:h-auto max-[900px]:bg-hot max-[900px]:px-6 max-[900px]:pt-11 max-[900px]:pb-10 max-[900px]:text-[72px] max-[420px]:text-[60px]">
          90 days
        </p>
        <h1 className="font-display text-[52px] leading-none tracking-[-0.035em] text-balance max-[420px]:text-[44px]">
          Ask. Then see where it says so.
        </h1>
        {trouble && (
          <p role="alert" className="rounded-2xl bg-hot-soft px-5 py-4 text-ink">
            {trouble}
          </p>
        )}
        {ended && !trouble && <p role="status">You were signed out. Sign in again to go on.</p>}
        <div className="flex flex-col gap-3">
          {PROVIDERS.map((provider) => (
            <button
              key={provider.id}
              type="button"
              disabled={going !== null}
              onClick={() => void start(provider.id)}
              className={cn(
                'press h-to-ink flex min-h-15 items-center justify-center gap-3.5 rounded-[18px] text-[19px] font-bold',
                provider.look,
              )}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d={provider.path} />
              </svg>
              {going === provider.id ? `Going to ${provider.name}` : `Continue with ${provider.name}`}
            </button>
          ))}
        </div>
        <p className="max-w-[42ch]">
          PDFs are read in your browser. We save only their text, and you can delete it at any time.
        </p>
        <p className="flex flex-wrap items-center gap-x-5 text-sm">
          <span>© 2026 DocuFlow</span>
          <Link to="/security" className="flex min-h-11 items-center underline">
            Security
          </Link>
          <Link to="/privacy" className="flex min-h-11 items-center underline">
            Privacy
          </Link>
        </p>
      </div>
    </main>
  )
}
