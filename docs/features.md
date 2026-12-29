# Features and rules

Paths are relative to the old chat app's repo. Only that app existed. The extract app and the platform were never built, so everything about them here is marked **Proposal** or **Assumption**.

## In the old source

### Document

| Feature | Rule | Source |
| --- | --- | --- |
| Paste text | One plain text area. Text lives in page state and is lost on reload | `app/page.tsx`, `components/DocumentPanel.tsx` |
| Edit text | The same text area stays editable at any time | `components/DocumentPanel.tsx` |
| Clear document | Empties the text at once, no confirmation or undo. Disabled when empty. Messages stay | `components/DocumentPanel.tsx:23` |
| Length | `document.length` characters, or "Empty" | `components/DocumentPanel.tsx:33` |
| Status | "Ready for query" with text, "Waiting for input" without | `components/DocumentPanel.tsx:55` |
| Token estimate | `ceil(characters / 4)` | `components/ChatPanel.tsx:38` |

There is no upload, PDF reading, storage or sign-in.

### Questions

| Feature | Rule | Source |
| --- | --- | --- |
| Ask | Needs non-blank document and question, and no answer in progress. The question field is cleared on send | `components/ChatPanel.tsx:81` |
| Mode switch | Fast Scan (default) or Deep Analysis | `components/ChatPanel.tsx:176` |
| Clear chat | Empties messages at once, no undo. Disabled when there are none | `components/ChatPanel.tsx:182` |
| Empty state | "No messages yet" with a hint | `components/ChatPanel.tsx:199` |
| Loading | Placeholder message and a spinner on the button; the field is disabled | `components/ChatPanel.tsx` |
| Failure | "The AI assistant is currently unavailable. Please try again later." | `components/ChatPanel.tsx:148` |
| Scrolling | Moves to the newest message | `components/ChatPanel.tsx` |

**Fast Scan** (`components/ChatPanel.tsx:47`) runs in the browser, no AI, with a fixed 600 ms delay. It checks lines in order and returns the first match (matching ignores case):

1. Question and line both contain "name": the line's last word.
2. Both contain "live": the text after the first "in".
3. Both contain "color": the text after the first "is".
4. The line contains the whole question: that line.
5. Otherwise: "Information not found in the current document context."

**Deep Analysis** (`components/ChatPanel.tsx:64-137`):

1. Split the text into chunks of 300 characters, with no overlap.
2. Score a chunk 1 if it contains the whole question, otherwise 0.
3. Sort by score and keep 3 chunks. With no match these are simply the first 3.
4. Send a system prompt (answer only from the context, be concise, say "not found" if absent), all earlier messages, and the question.
5. Show only the first line of the reply, or "Information not found." if it is empty.

The AI call uses temperature 0 and at most 50 output tokens (`lib/openrouter.ts`, through `app/api/chat/route.ts`). API errors return status 500 with the error message.

Unreachable code: a Fast Scan prompt over the first 600 characters, limited to 3 words (`components/ChatPanel.tsx:116`). Fast Scan returns before it.

### Page

Security and Privacy links, both placeholders, and a copyright line (`app/page.tsx:101`). Dark theme only (`app/layout.tsx:28`). A "Ready" indicator that never changes (`app/page.tsx:63`). Decorative badges "OKLCH ENGINE" and "V1.0.4" (`components/ChatPanel.tsx:264`). An open AI test endpoint (`app/api/test-openrouter/route.ts`).

## Weaknesses to avoid

- Retrieval looks for the whole question as one string, so it nearly always sends the document's opening instead of the relevant part.
- Fast Scan understands only three topics.
- Answers show no source.
- A 50-token, one-line limit cuts answers short.
- One vague error covers every failure, and there is no retry.
- Clearing is instant and permanent.

## Required by the brief for the rebuild

- Library of stored documents; add by paste or PDF. Only the text is stored.
- An error for scanned PDFs without a text layer.
- Answers with source references.
- Extract: field setup, results table, export.
- Google or GitHub sign-in.
- Workers AI replaces the old provider.

## Proposed enhancements

1. **Proposal: honest retrieval.** Split into numbered paragraphs and rank them in the browser by the question's words. Cite paragraph numbers. When nothing fits, say so and show the closest passages, if any. After an edit, earlier answers lose their sources and can be asked again.
   Canvas prototype: BM25 (k1 1.2, b 0.75) over paragraph plus section title, simple stemming and synonyms. A passage counts when it covers more than half of the question's words. Deep analysis reads up to 4 paragraphs; Fast scan quotes the best sentence. On the canvas, Deep analysis answers for five topics are prewritten. Exact rules: `docs/rules.md`.
2. **Proposal: visible AI balance with a working fallback.** Show answers left and the reset time. Fast scan never uses AI. A failed question is kept and costs nothing.
3. **Proposal: undo.** Clearing questions, removing a library document or removing a field offers Undo for 8 seconds. A document removed from its own page can be restored until the page is left.
4. **Proposal: checked extraction.** The browser looks for each value word for word in its paragraph. Values that differ or are missing are marked "to check", with the document's own value offered when known. Running again keeps values a person has settled. Exports name open values in a "To check" column. On the canvas, the marks are fixed sample data.

## Old features in the new design

| Old | New |
| --- | --- |
| Paste, edit, clear document | Library's Paste text; Edit text and Remove on the document |
| Character count and token estimate | Under the document title, in the editor and in the paste form (not on the phone) |
| Fast Scan, Deep Analysis | Same names in sentence case, with their cost stated (not on the phone) |
| Clear chat | Clear questions |
| Ready indicator | AI balance in the top bar |
| Security, Privacy, copyright | Account menu and sign-in page (copyright on sign-in only) |
| Badges, test endpoint | Dropped |

## Assumptions to confirm

- Extract works on one document at a time: one row for each item, or one row for the document.
- Field types: Text, Number, Money, Date. Export: CSV, JSON, copy for a spreadsheet.
- An extract run costs about 2 AI answers and needs at least 2 left. The sample balance of 31 is illustrative; the real cost per call must be measured. The allowance and other settled choices are in `HANDOFF.md`, section 5.
- The quota resets at 00:00 UTC, shown in local time (07:00 in the sample, UTC+7).
- A document holds up to 500,000 characters. This is a design limit, to be checked against D1 and browser speed.
- Questions and extracted rows are saved with the document.
- The interface is in English, with a light theme only.
