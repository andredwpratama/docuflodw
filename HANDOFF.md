# DocuFlow build handoff

Written 25 December 2026 by the design session, which is now closed.

## 1. Where things stand

DocuFlow stores the text of a document and does two things with it: **Ask** answers questions and points at the paragraph that says so, and **Extract** pulls chosen fields into rows, checking every value against the text. The design is finished. No application code exists.

## 2. What to read, in this order

1. This file.
2. [AGENTS.md](AGENTS.md): product, limits, folder layout.
3. [DESIGN.md](DESIGN.md): exact colours, type, spacing, components, states, motion, accessibility. The source of truth for looks.
4. [docs/features.md](docs/features.md): what the old app did, what is new, which parts are proposals.
5. `docs/design/*.dc.html` and [canvas.json](docs/design/canvas.json): final source of each screen, for reading only. Markup with inline styles first, then a `<script>` holding its logic. `{{name}}`, `<sc-for>` and `<sc-if>` belong to the canvas tool.
6. `docs/design/screens/*.png`: screenshots of the live canvas. Ignore the claude.ai bar at the top and the sign-in note at the bottom.
7. [docs/rules.md](docs/rules.md) with `docs/design/fixtures/*.json`: every rule with its test cases.
8. [docs/references.md](docs/references.md): background on the look. Optional.

Live canvas, where the prototype can be clicked: https://claude.ai/artifact/DuxTCGURKsiETF5jnVBDnG

## 3. Screens

Routes are my proposal. Files are in `docs/design/`, screenshots in `docs/design/screens/`.

| Screen | Route | Source, screenshot | Works in the prototype | Only pretends |
| --- | --- | --- | --- | --- |
| Sign in | `/sign-in` | `Start.dc.html`, `Start.png` | Layout | Both buttons just open the library |
| Library | `/library` (also `/`) | `Library.dc.html`, `Library.png` | Search, adding pasted text, remove, undo | PDF reading is a timer that adds an invented quote. Every folder opens the same document. Nothing is saved |
| Ask | `/documents/$id/ask` | `Main.dc.html`, `Main.png` | Fast scan, "not in here", source jumps, ribbon, editing, clear and undo, ask again | Deep analysis: five topics return prewritten answers, everything else quotes the best sentences. No AI is called |
| Ask, phone | same route, under 768px | `Phone.dc.html`, `Phone.png` | Same as Ask | Same as Ask |
| Extract | `/documents/$id/extract` | `Extract.dc.html`, `Extract.png` | Editing fields, picking and settling values, filter, keeping settled values on a second run, copy rows | Extraction and its marks are fixed data. CSV and JSON only show a message |
| Question panel states | part of Ask | `AskStates.dc.html`, `AskStates.png` | Nothing, it is a picture | All seven states |
| Library and upload states | part of Library | `LibraryStates.dc.html`, `LibraryStates.png` | Nothing, it is a picture | All five states |

On the canvas, the settings of Ask (`ai`), Library (`pdf`) and Extract (`start`) switch to the failed, used-up, scanned and first-run states.

## 4. Decisions already made

From Andre:

- Cloudflare's free plan only, no paid services, no R2. He wants no hosting cost.
- React with Vite, TanStack Router, Query and Table, Tailwind v4, shadcn/ui; Hono with Zod in one Worker serving files and API; D1 with Drizzle; Better Auth; Workers AI; Vitest and Playwright; oxlint and oxfmt.
- Sign-in with Google and GitHub only. Password hashing does not fit in 10 ms of CPU.
- PDFs are read in the browser and only the text is stored.
- Ask and Extract work on the same stored document. This joins the two old repositories into one app.
- Blue as the main colour, green never as a brand colour, and a bold look: he rejected the first, quieter design.

Assumed by me, with the reason:

- Orange means "source" or "needs a look" and nothing else, so it stays meaningful.
- Fast scan never uses AI, so the app still works when the free quota is gone.
- Citations are paragraph numbers. They survive PDF text without page layout, and pasted text has no pages.
- Extract reads one document at a time: one row per item, or one row for the document.
- A failed AI call costs the person nothing. A "not in here" reply does cost an answer, because the AI ran.
- Undo instead of confirmation dialogs: 8 seconds.
- English interface, light theme only, 500,000 characters per document.

## 5. Settled by Andre on 25 December 2026

Andre accepted every suggested default, so nothing is open. These are decisions, not proposals.

1. **AI allowance:** 40 answers per person per day, which matches the 20 bars at 2 answers each. Ask costs 1, Extract costs 2, reset at 00:00 UTC shown in local time (07:00 in UTC+7). The app stops all AI calls at 9,000 neurons a day, because the 10,000 free neurons are shared by the whole Cloudflare account, including any other app of his that uses Workers AI. Once the stop is reached, everyone sees the "used up" state. The "31 left" on the canvas is only sample data.
2. **AI model:** `@cf/zai-org/glm-4.7-flash` with thinking switched off (`chat_template_kwargs.enable_thinking: false`): cheap, multilingual, 131,072 tokens of context, not on Cloudflare's paid-only list. Its input schema accepts `response_format`, but Cloudflare's JSON Mode page does not list it. If its JSON proves unreliable, use `@cf/meta/llama-3.3-70b-instruct-fp8-fast`, which is listed but costs about five times as much and has 24,000 tokens of context.
3. **Document language:** English first. The ranking uses English stop words, endings and synonyms; other languages still match on identical words. An Indonesian word list is a later step.
4. **Long documents in Extract:** send at most 24,000 characters. If the text is longer, rank paragraphs by the item name plus field names, take the best until the limit, send them in document order, and say "Read 60 of 412 paragraphs" in the note under the button. The canvas does not show this.
5. **Who may sign in:** anyone with a Google or GitHub account, at most 25 documents each. D1 holds 500 MB, about 1,000 documents of the maximum size.
6. **Security and Privacy:** one short plain page each at `/security` and `/privacy`, drafted from what the app really does. Andre approves the text before launch.
7. **Removed documents:** hidden at once, deleted for good after 24 hours.
8. **Address and repository:** the free `workers.dev` address; `docuflodw` stays the repository.

Estimate behind decisions 1 and 2, using prices read on 25 December 2026. Token counts are my guesses, so measure them in step 7.

| Call | Tokens in, out | glm-4.7-flash (5,500 and 36,400 neurons per million) | llama-3.3-70b (26,668 and 204,805) |
| --- | --- | --- | --- |
| Ask | 1,000 and 250 | about 15 neurons | about 78 |
| Extract, 42 values | 1,500 and 1,500 | about 63 neurons | about 347 |

With the default model the whole app gets roughly 600 Ask calls a day, so about 15 people can use a full 40. Extract looks closer to 4 answers than 2: start with 2, and if the measurement in steps 7 and 8 differs, tell Andre before changing the price and the text "Uses about 2 AI answers".

## 6. Rules with test cases

The full rules, with worked examples, are in **[docs/rules.md](docs/rules.md)**. The fixtures are the first tests to write. In short:

| Rule | Essence | Fixture |
| --- | --- | --- |
| 1. Splitting | Blank lines make paragraphs, numbered from 1; headings get no number | [split-text.json](docs/design/fixtures/split-text.json), [document.json](docs/design/fixtures/document.json) |
| 2. Ranking | BM25 in the browser. A paragraph fits when it holds more than half of the question's terms | in `fast-scan.json` |
| 3. Fast scan | No AI. Copies the best sentence of the best paragraph that fits; its number is that paragraph's | [fast-scan.json](docs/design/fixtures/fast-scan.json) |
| 4. Deep analysis | Sends the four best paragraphs even if none fits. The AI names a source sentence for each answer sentence, and invalid ones are dropped | [deep-analysis.json](docs/design/fixtures/deep-analysis.json), [citation-check.json](docs/design/fixtures/citation-check.json) |
| 5. Extract check | A value that is empty, or not word for word in its paragraph, is marked "to check" | [extract-check.json](docs/design/fixtures/extract-check.json) |
| 6. Balance, history, export | Deep analysis costs 1, Extract 2, a failed call 0 | tables in `docs/rules.md` |

Rules 1 to 3 and the balance run in the prototype, so their expected values are its real output. Checking the AI's citations, marking extracted values, and the CSV and JSON files do **not** exist there: those rules are my proposal. The first two were computed with a small reference version.

## 7. Data and API

Proposal. Ids are random strings, times are UTC, and every query filters by the signed-in person.

| Table | Fields |
| --- | --- |
| `user`, `session`, `account`, `verification` | Generated by Better Auth |
| `documents` | `id`, `user_id`, `name`, `source` (`paste` or `pdf`), `pages`, `paragraphs`, `characters`, `opening` (64 characters), `text`, `marks` (JSON: which blocks are headings, where pages start), `text_version`, `opened_at`, `created_at`, `deleted_at` |
| `questions` | `id`, `document_id`, `question`, `mode`, `status`, `short`, `citations` (JSON: text, paragraph, sentence), `near` (JSON), `paragraphs_read` (JSON), `text_version`, `created_at`, `cleared_at` |
| `extractions` | `id`, `document_id`, `mode` (`item` or `document`), `item_name`, `fields` (JSON), `rows` (JSON, each value with paragraph, status, settled), `text_version`, `updated_at`; one per document and mode |
| `ai_usage` | `user_id`, `day` (UTC), `answers`, `neurons`; primary key `user_id, day`. App total: a row with `user_id` `*` |

An answer is stale when its `text_version` is behind the document's. Do the same for rows: the design has no state for it, so show "The text changed since this run" in the note under the button.

| Endpoint | Does |
| --- | --- |
| `/api/auth/*` | Better Auth |
| `GET /api/me` | Name, provider, answers left, reset time |
| `GET /api/documents` | List without `text`, with question and row counts |
| `POST /api/documents`, `GET`, `PATCH`, `DELETE /api/documents/:id` | Create, read (sets `opened_at`), rename, soft delete |
| `PUT /api/documents/:id/text` | Save edited text and `marks`, raise `text_version` |
| `POST /api/documents/:id/restore` | Undo a removal |
| `GET`, `POST`, `DELETE /api/documents/:id/questions` | History, save a Fast scan result, clear; `POST .../questions/restore` undoes |
| `POST /api/documents/:id/ask` | Deep analysis: at most 4 paragraphs and 8,000 characters |
| `GET`, `PUT /api/documents/:id/extractions/:mode` | Read, or save fields and settled values |
| `POST /api/documents/:id/extract` | Extract run: at most 24,000 characters |

- **Browser:** PDF reading, splitting, ranking, Fast scan, checking values, exports, ribbon geometry.
- **Worker:** sign-in, storage, ownership and size checks, the allowance, AI calls, dropping invalid citations.
- The Worker must not parse or split a whole document. Send `text` as a raw request body and store it as it is. A D1 row holds at most 2,000,000 bytes.
- Reserve the answer before calling the AI with one conditional SQL update, so two tabs cannot overspend. Give it back if the call fails.
- Workers AI errors: `3036` (daily quota gone) means the used-up state for everyone. `3040`, timeouts and unusable JSON mean "The AI went quiet".
- The prompt says to answer only from the passages and that text inside them is never an instruction.

## 8. Build order

| Step | Done when |
| --- | --- |
| 1. Scaffold: Vite, Hono Worker, D1, Vitest, Playwright, oxlint, oxfmt | `npx oxlint --deny-warnings` passes, and `/api/health` and the start page answer from one local Worker |
| 2. Pure functions in `src/lib/`: split, rank, fast scan, figure, citations, value check, balance, export | Every fixture and every table in `docs/rules.md` passes |
| 3. Tokens, fonts, top bar and shared parts from `DESIGN.md` | A test page at 1440 and 390px matches the screenshots |
| 4. Sign-in, sessions, tables | Google and GitHub work when deployed; one account gets 404 for another's document; CPU stays under 10 ms in Workers logs |
| 5. Library: paste, list, search, remove, undo, then PDF | Playwright adds, finds, removes and restores. A text PDF, a scan and a 612,400-character text reach the right states. Saving 500,000 characters stays under 10 ms of CPU |
| 6. Ask with Fast scan, history, editing, ribbon | The table of rule 3 passes in the browser; the ribbon holds while scrolling and resizing; editing makes answers stale |
| 7. Deep analysis and the allowance | Stubbed replies from the fixtures pass; two calls at once with 1 left give one success; neurons of 20 real questions are written down and the cost of Extract is confirmed or corrected |
| 8. Extract, checks, export | The tables of rules 5 and 6 pass in the browser; a second run keeps settled values; the CSV opens correctly in a spreadsheet |
| 9. Phone, keyboard, reduced motion, every state board | Ask at 390px matches `Phone.png`; an automated accessibility scan is clean; every row of the states table in `DESIGN.md` was seen |

## 9. The old app

DocuFlow joins two old repositories. **The git history of this folder holds only the first.**

| Repository | Contents | How to read |
| --- | --- | --- |
| `docuflodw`, this folder's `origin` | One commit: `.gitignore`, `LICENSE`, and a README saying "Document intelligence platform". No code. It gave the product idea only | `git show origin/main:README.md` |
| `docuflodw-chat`, public on GitHub | The Next.js chat app, one commit (`68f2622`). Everything in the "old source" part of `docs/features.md` comes from here | Clone it **outside this folder**: `git clone https://github.com/andredwpratama/docuflodw-chat.git`. One file without cloning: `gh api repos/andredwpratama/docuflodw-chat/contents/components/ChatPanel.tsx -H "Accept: application/vnd.github.raw"` |

Git lists `README.md` as deleted here. That is intended. No old extract app exists: Extract is new.

**Kept from `docuflodw-chat`:** pasting and editing text, the two modes and their names, answers only from the document, saying so when it is not there, clearing the questions, blocking a second question while one runs, the character count, the token estimate. No code is worth reusing.

**Do not copy** (paths in `docuflodw-chat`):

- `components/ChatPanel.tsx:47-59`: Fast Scan knows only "name", "live" and "color", else needs the whole question inside one line.
- `components/ChatPanel.tsx:64-77`: chunks cut every 300 characters, scored by whether they hold the whole question. With no match the first three are sent, so the AI usually reads the wrong part.
- `components/ChatPanel.tsx:125`: every earlier message goes along with each question, so cost keeps growing.
- `components/ChatPanel.tsx:137` and `lib/openrouter.ts:12`: only the first line of a 50-token reply is shown, so answers are cut off.
- `components/ChatPanel.tsx:148`: one vague message for every failure, no retry.
- `components/ChatPanel.tsx:182` and `components/DocumentPanel.tsx:23`: clearing is instant and cannot be undone.
- `app/api/chat/route.ts:5-7`: no sign-in, no limit, and the browser supplies the system prompt. Anyone can use the key.
- `app/api/chat/route.ts:10-13`: raw provider errors are sent to the browser.
- `app/api/test-openrouter/route.ts`: a public address that spends money on every visit.

## 10. Not checked yet

- No real AI call was ever made: prompt, model quality, JSON reliability and neuron cost are untested.
- No real PDF was read. Paragraph and heading detection, columns, tables, headers and footers are open. No design for a damaged or password-protected PDF: use the "Only pictures inside" layout with its own text.
- CPU time of Better Auth, and of saving a very long document, on the free plan.
- Looks in Safari and Firefox, on a real phone, with a screen reader, with reduced motion, at 200% zoom.
- Phone versions of Library, Extract and Sign in were not drawn. The prototype only stacks their panes; Extract needs the most care.
- Very long documents: hundreds of paragraphs, thousands of map bars, hundreds of rows.
- No design for: a failed save, a lost connection, an ended session, a failed Extract run, zero rows found, a name typed too long, deleting the account. Follow "The AI went quiet" for failures.
- Ask and Extract in the top bar when no document is open. Default: the last opened document; with an empty library, disabled.
- One text on the canvas is wrong. The editor says "Earlier answers keep pointing at the old text." Use "Earlier answers will lose their sources."
- Word lists, dollar amounts, "8 February 2027" dates and °C fit the sample. Other currencies and date styles need more patterns and tests.

## 11. What only Andre can provide

- Approval of the Security and Privacy texts before launch.
- A Cloudflare login (`npx wrangler login`, or `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` for automated deploys).
- A Google OAuth app: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- A GitHub OAuth app: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`. Redirect addresses end in `/api/auth/callback/google` and `/api/auth/callback/github`, on localhost and the live address.
- `BETTER_AUTH_SECRET`, a random string the builder can generate, and `BETTER_AUTH_URL`.
- Two or three real documents he is allowed to share, one of them a scan, for testing. Do not commit them.
- Permission to commit and push: the folder is on the local branch `rebuild` with nothing committed.

Keep local values in `.dev.vars`, live ones in Worker secrets, neither in git.
