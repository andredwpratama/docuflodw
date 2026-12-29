import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { LogoMark, PaperClip } from '@/components/art'
import { useTitle } from '@/components/use-title'

/** Drafts, written from what the app does. The owner approves both texts before launch. */

function PlainPage({ title, children }: { title: string; children: ReactNode }) {
  useTitle(title)
  return (
    <div className="on-blue min-h-dvh overflow-hidden bg-cobalt text-white">
      <header className="flex min-h-20 items-center px-14 max-md:px-5">
        <Link to="/" className="flex min-h-11 items-center gap-3 text-[22px] font-bold no-underline">
          <LogoMark />
          DocuFlow
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pt-5">
        <div className="relative">
          <div aria-hidden="true" className="absolute inset-0 origin-bottom -rotate-2 rounded-[4px] bg-sky" />
          <div
            aria-hidden="true"
            className="absolute inset-0 origin-bottom rotate-1 rounded-[4px] bg-ice-strong"
          />
          <PaperClip className="absolute -top-8 right-8 z-10" />
          <article className="on-sheet relative flex flex-col gap-3 rounded-[4px] bg-white px-18 pt-10 pb-16 font-doc text-ink shadow-sheet max-md:px-6 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-1 [&_p]:max-w-[62ch] [&_p]:leading-[1.6] [&_ul]:list-disc [&_ul]:pl-5">
            <h1 className="pr-14 text-[32px] leading-[1.12] font-bold tracking-[-0.01em]">{title}</h1>
            {children}
          </article>
        </div>
      </main>
    </div>
  )
}

export function Security() {
  return (
    <PlainPage title="Security">
      <p>DocuFlow keeps little and asks for little. This is how it works today.</p>
      <h2>Signing in</h2>
      <p>
        You sign in with Google or GitHub. DocuFlow has no passwords, so there is none to steal. Your session
        is kept in a cookie that scripts on the page cannot read.
      </p>
      <h2>Your documents</h2>
      <p>
        A PDF is opened by your own browser. The file never leaves your computer: only the text found in it is
        sent and saved. Every request checks that a document belongs to the person who asks for it.
      </p>
      <h2>Answers</h2>
      <p>
        An answer from Deep analysis is accepted only if it names a sentence that was really sent. Extracted
        values are compared with the document word for word, and marked when they differ. These checks prove
        that the source exists, not that the AI understood it, so read the passage before you rely on it.
      </p>
      <h2>Where it runs</h2>
      <p>The app, its database and its AI model all run at Cloudflare, over encrypted connections.</p>
    </PlainPage>
  )
}

export function Privacy() {
  return (
    <PlainPage title="Privacy">
      <p>DocuFlow has no advertising, no trackers and no analytics. It saves only what it needs to work.</p>
      <h2>What is saved</h2>
      <ul>
        <li>From Google or GitHub: your name, email address, picture address and account number.</li>
        <li>For each sign-in: when it started and when it ends. Not your address or browser.</li>
        <li>
          The text of the documents you add, their names, your questions, the answers and the extracted rows.
        </li>
        <li>How many AI answers you used each day.</li>
      </ul>
      <h2>What the AI sees</h2>
      <p>
        Fast scan runs in your browser and sends nothing to an AI. Deep analysis sends your question and up to
        four paragraphs. Extract sends the names of your fields and up to 24,000 characters of the document.
        Both go to a model run by Cloudflare.
      </p>
      <h2>Removing things</h2>
      <p>
        A document you remove disappears at once and is deleted, with its questions and rows, about 24 hours
        later. Questions you clear are deleted in the same way. Cloudflare can restore the database to an
        earlier moment for up to 7 days, so a copy can last that long.
      </p>
      <h2>Who else gets it</h2>
      <p>Nobody. Cloudflare stores and processes the data for DocuFlow. It is not sold or shared.</p>
    </PlainPage>
  )
}
