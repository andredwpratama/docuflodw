# Rules with test cases

Part of [HANDOFF.md](../HANDOFF.md), section 6.

Unless marked otherwise, expected values come from running the prototype's code against `document.json`, the sample agreement with 26 paragraphs. Sentence indexes start at 0, paragraph numbers at 1.

## 1. Splitting text into paragraphs

Split on blank lines, trim, drop empty blocks, number paragraphs from 1. Headings get no number; each paragraph belongs to the last heading before it. Sentences split after `.`, `?` or `!` when white space and a capital letter A to Z follow. Size facts: characters are paragraph texts joined by two line breaks, without headings; tokens are characters divided by 4, rounded up. Fixture: [split-text.json](design/fixtures/split-text.json).

| Input | Expected |
| --- | --- |
| `One.\nTwo.\n\n\n\nThree.` | 2 paragraphs; the first has sentences `One.` and `Two.` |
| `Costs $1.50 e.g. Monday. Next one? Yes. and then` | 1 paragraph, sentences `Costs $1.50 e.g.`, `Monday.`, `Next one?`, `Yes. and then` (the break after "e.g." is a known flaw) |
| `document.json` | 26 paragraphs, 3,612 characters, 903 tokens |

When edited text is saved, a block is a heading only if its exact text was a heading before. Page numbers go by position, so they drift when a paragraph is inserted. Better: keep the page of an unchanged paragraph, and give a new one the page of the paragraph before it.

Not in the prototype, my proposal for PDFs: read text with pdf.js, start a paragraph at a vertical gap clearly larger than the line spacing, and treat a short line in larger or bolder type as a heading. If no page yields any text, show "Only pictures inside".

## 2. Ranking, shared by Fast scan and Deep analysis

Runs in the browser. Copy the word lists `STOP` and `SAME` and the functions `words`, `stem`, `terms` and `rank` from the script in [Main.dc.html](design/Main.dc.html).

1. Lower-case, turn "call-out(s)" into `callout`, take the words, drop stop words, cut endings, map synonyms (`cancel` becomes `end`).
2. Score each paragraph together with its section heading using BM25: `k1` 1.2, `b` 0.75, `idf = ln(1 + (N - df + 0.5) / (df + 0.5))`. Ties keep document order.
3. `cover` is the share of the question's different terms found in the paragraph. A paragraph **fits** when `cover` is above 0.5. Exactly half does not fit.

## 3. Fast scan

No AI, no cost, instant. Quote one sentence from the best-ranked paragraph that fits: the one with the most question terms, the first on a tie. The quote is copied, never rewritten, so its number is simply the paragraph it came from. If nothing fits, say "Not in here" and show up to two best-ranked paragraphs as closest passages.

The giant figure is the first match in the quoted sentence of: a dollar amount, a percentage, a temperature in °C, or a number of hours, days or months (digits, or the words two, three, four, five, six, eight, ten). First letter capitalised. No match: show the quote alone. Dates never count.

Fixture with 16 questions: [fast-scan.json](design/fixtures/fast-scan.json).

| Question | Status | Source | Figure |
| --- | --- | --- | --- |
| What does an emergency call-out cost? | done | paragraph 8, sentence 0 | `$185` |
| What is the late payment interest? | done | paragraph 11, sentence 1 | `1.5%` |
| annual fee F-02 | done | paragraph 21, sentence 3 | `$1,940` |
| How do we end this agreement early? | done | paragraph 19, sentence 0 | none |
| What happens if we pay late? | missing | closest: 11, 18 | none |
| What is it? | missing | closest: none | none |

Known misses, to improve and not to treat as targets: "Who is the customer?" quotes paragraph 16; "How much notice do we have to give?" quotes 4, not 17; "What is the fee for C-02?" finds paragraph 23 but quotes its first sentence without the fee. The word endings are crude: `cancelled` becomes `cancell`, `charged` becomes `charg` and `terminated` becomes `terminat`, so they miss their synonyms and "Can the agreement be cancelled?" finds nothing. If you change ranking, regenerate the fixture on purpose.

## 4. Deep analysis

1. The browser takes the **four best-ranked paragraphs, even if none fits**, or fewer if fewer score above 0. With none, show "Not in here" without calling the AI and without a charge. "Reading 4 paragraphs" uses the real count.
2. It sends the question and those paragraphs, split into numbered sentences. No earlier questions are sent.
3. The AI answers in JSON: `{ found, short, sentences: [{ text, paragraph, sentence }] }`. Each sentence of the answer names the one source sentence that supports it.

**Pairing answers with paragraph numbers.** Never trust the AI's numbers:

- Drop any answer sentence whose `paragraph` was not sent or whose `sentence` does not exist there.
- If `found` is true but nothing is left, treat the call as failed and do not charge.
- Show `short` only if it occurs in one of the cited paragraphs, compared as in rule 5. Otherwise use the figure pattern of rule 3 on the first cited sentence, or show none.
- Source tabs are the different cited paragraphs in order of first mention; the first is focused. Cited sentences are underlined.
- These checks prove the source exists, not that the AI read it correctly.

| Question | Paragraphs to send, from the real ranking |
| --- | --- |
| What does an emergency call-out cost? | 8, 9, 6, 18 |
| How do we end this agreement early? | 19, 17, 18 |
| What happens if we pay late? | 11, 18 |

| AI reply | Expected |
| --- | --- |
| Sent 11 and 18; cites 11.1 and 10.0 | done, only 11.1 kept, short `1.5%` |
| Sent 17, 18, 19; cites 17.5 | failed, not charged |
| Sent 15; short `$25,000`, cites 15.0 | done, short replaced by `$20,000` |

Fixtures: [deep-analysis.json](design/fixtures/deep-analysis.json) (retrieval, plus the canvas answers as stubbed replies) and [citation-check.json](design/fixtures/citation-check.json). The prototype never received an AI reply, so the citation cases come from a small reference version of this rule. The "read" paragraphs shown on the canvas (17, 18, 19 and 2, for example) were chosen by hand: use the real ranking.

## 5. Marking an extracted value "to check"

The AI returns each value with its paragraph number. The browser compares it with that paragraph:

| Result | When | Shown as |
| --- | --- | --- |
| `none` | The value is empty | "Not stated", to check |
| `ok` | The value occurs in the paragraph as a whole | "Found word for word in paragraph n." |
| `differs` | Anything else, or the paragraph does not exist | "The AI wrote X, which is not in the text.", to check |

- Before comparing: treat `−` and `–` as `-`, `’` as `'`, collapse spaces, ignore case.
- "As a whole" means no letter or digit touches either end, a number is not cut out of a longer one (`$1,94` in `$1,940`), and a minus sign is not lost (`15 °C` in `−15 °C`).
- For `differs` in a Money or Date field, collect the amounts or dates in that paragraph. If there is exactly one, offer it as "Use $1,180". Otherwise offer nothing.
- Using, keeping, typing or leaving blank **settles** a value. It is no longer to check, and a new run keeps it.
- "Next to check" goes row by row, then field by field. A field added after a run shows "Extract again".

Fixture: [extract-check.json](design/fixtures/extract-check.json). Its 48 cases are the prototype's own values and marks. The prototype sets the marks by hand, so the rule above is mine; a reference version reproduces all 48 and produced the 11 edge cases.

| Value | Paragraph | Expected |
| --- | --- | --- |
| `$1,810` (Money) | 23 | differs, offers `$1,180` |
| empty (Date) | 25 | none |
| `$1,940` (Money) | 20 | ok |
| `15 °C` (Text) | 20 | differs, no offer |
| `$100` (Money) | 8 | differs, no offer because there are two amounts |

Summary line, from the prototype:

| Step | Text | Good values |
| --- | --- | --- |
| After the sample run | `6 rows, 42 values, 2 to check` | 40 |
| Then use `$1,180` | `6 rows, 42 values, 1 to check` | 41 |
| Then leave the first visit of D-01 blank | `6 rows, 42 values, all checked` | 42 |

Do not copy: after adding a field, the prototype counts its unfilled values as good. Leave them out of both numbers.

## 6. Balance, history and export

| Case, starting at 31 | Balance after |
| --- | --- |
| Fast scan, found or not | 31 |
| Deep analysis, found or "not in here" | 30 |
| Deep analysis fails | 31 |
| Extract run | 29 |

- Each of the 20 bars stands for 2 answers: `ceil(left / 2)` are lit, so 31 lights 16. If the allowance is not 40, use `ceil(20 * left / allowance)`.
- Extract needs at least 2 left. At 0, Deep analysis is disabled and Fast scan selected.
- Saving edited text marks every earlier answer as stale: no sources, "Ask again".
- Copy rows: header and rows, separated by tabs, `\n` between lines. The D-01 row is `D-01⇥display chiller⇥shop counter⇥7 °C⇥every 12 months⇥⇥$640` (⇥ is a tab).
- CSV and JSON are my proposal: CSV quoted per RFC 4180 with a byte order mark for Excel; text starting with `=`, `+`, `-` or `@` gets a leading `'` unless it is a number; a last column `To check` lists the open fields by name. JSON uses the same key.
