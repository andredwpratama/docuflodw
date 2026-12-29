Working on the app? HANDOFF.md says what is built, what is unproven and what is still needed to launch.

# DocuFlow

A document intelligence platform: two tools on one stored document.

- **Ask**: questions answered only from the document's text, each answer pointing at the paragraphs it came from.
- **Extract**: chosen fields pulled into rows, each value linked to its paragraph, then exported.

Status: built and tested locally, not deployed. No real AI call, sign-in provider or Cloudflare account has been used yet.

## Stack

- Front end: React SPA with Vite, TanStack Router, Query and Table, Tailwind v4, shadcn/ui.
- API: Hono with Zod in one Cloudflare Worker (free plan) that also serves the static files. Database: D1 with Drizzle.
- AI: Workers AI, within its free daily quota.
- Sign-in: Better Auth, Google or GitHub only.
- Tests: Vitest and Playwright. Lint and format: oxlint and oxfmt.

## Hard limits

- No paid services and no R2. Never store uploaded files, only their text.
- PDFs are read in the browser. Scanned PDFs without a text layer are not supported: show the error in the design.
- Heavy work (PDF parsing, paragraph splitting, ranking, checking values, building exports) runs in the browser, not in the Worker.
- No password form, password reset or email sign-in.
- Answers come only from the document. If it does not say, the app says so.
- Every AI call can fail or hit the quota. Fast scan must keep working without AI.

## Folder conventions

- `src/` SPA: `src/components/ui/` for controls, `src/features/{library,ask,extract,account}/` for screens and their logic, `src/api/` for requests and queries.
- `src/lib/` pure functions (split, rank, check, export) with tests beside them.
- `worker/` Hono API, tests in `worker/test/`. `migrations/` D1 migrations.
- `worker/dev.ts` and `worker/dev/` are the local entry: a stubbed AI, test sign-in and sample data. `worker/index.ts` is what ships and must never import them.
- `e2e/` Playwright tests.
- `docs/` product documentation. `docs/design/` holds the final screen sources, screenshots and test fixtures: for reading, never shipped.

## Commands

- `npm run db:migrate:local`, then `npm run dev`: http://localhost:5182. `/api/dev/sign-in?as=demo&to=/library` signs in without Google or GitHub.
- `npm run typecheck`, `npm run lint`, `npm run format`, `npm test`.
- `npm run test:e2e`: two workers and one dev server. `SHOTS=<folder>` also saves a screenshot of every state at three widths.

## Traps

- Text fields whose value lives in the query cache need `DraftInput`. A plain controlled input loses letters when someone types fast.
- `line-clamp` cuts descenders when the line height is tight. Add a little bottom padding.

## Using the documentation

- `DESIGN.md` is the source of truth for look, components, states, motion and accessibility. Take exact values from it. Where it is silent, read `docs/design/` or open the canvas it links to. If they differ, ask.
- `docs/references.md` records the visual research behind `DESIGN.md` and its limits. It is background, not a specification.
- `docs/rules.md` defines every calculation and matching rule, with test cases.
- `docs/features.md` lists what the old app did and the proposed enhancements. Entries marked **Proposal** or **Assumption** are not confirmed requirements.
- Change `DESIGN.md` in the same change as any design decision that alters it.
- Keep keys in Worker secrets, never in the repo. Use invented sample data.
