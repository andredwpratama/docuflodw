import { Spinner } from './art'
import { TopBar } from './top-bar'

export function LoadingPage({ page }: { page: 'ask' | 'extract' }) {
  return (
    <div className="on-blue flex min-h-dvh flex-col bg-cobalt text-white">
      <TopBar tone="cobalt" page={page} />
      <main className="flex flex-1 items-center px-14 pb-20 max-md:px-5">
        <div role="status">
          <h1 className="flex items-center gap-6 font-display text-5xl leading-none tracking-[-0.035em] max-md:text-[34px]">
            <Spinner size={56} />
            Getting the text
          </h1>
        </div>
      </main>
    </div>
  )
}
