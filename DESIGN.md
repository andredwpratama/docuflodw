# DocuFlow design

Canvas (public by link): https://claude.ai/artifact/DuxTCGURKsiETF5jnVBDnG

Artboards: Ask a document (1440x900, primary), Ask a document, phone (390x844), Sign in (1280x844), Document library (1440x900), Extract fields into rows (1440x900), Question panel states (2160x900), Library and upload states (2600x560).

Final source and screenshot of each artboard: `docs/design/`. Sources of the look: `docs/references.md`.

## Direction

A sheet of paper in a cobalt room. The answer is the headline, and an orange ribbon runs from the exact passage to it.

1. **The ribbon is the product.** It joins a passage to the answer or value it supports. It is the one memorable device; keep everything around it quiet.
2. **Orange means source, or needs a look.** It marks the focused passage, the value to check, progress and the line in the logo. Never a button, link or decoration.
3. **Three voices.** Answers and big messages in the expanded display face, the interface in Special Gothic, the document's own words in Literata.
4. **Paper is an object.** Tilted sheets, a clip, folders, soft depth. App surfaces are flat colour.
5. **One focal point per screen**, 56px or larger, in uneven colour blocks. No rows of equal white boxes.
6. Plain sentence-case copy. No all-caps labels, eyebrows, badges or sparkle icons.

Green may only mean success, never brand, header or ground. The design uses none. Light theme only.

## Color

| Token | Hex | Use |
| --- | --- | --- |
| cobalt | `#1427EB` | Ground of Ask, Extract, Sign in; primary buttons on light; selected cell border |
| cobalt-deep | `#0E1BB0` | Wells, earlier-question tiles, Extract setup panel, back of the main folder |
| ink | `#0A0F3D` | Text on light and orange, Add panel, toast, strongest button, marked words |
| ice | `#DCE7FF` | Library ground, choice track, disabled button, hover on light, secondary text on cobalt |
| ice-strong | `#B4CBFF` | Folder fronts, second sheet, confirmed value block, table rules, scrollbars |
| sheet | `#FFFFFF` | Paper, composer, table, main text and buttons on cobalt |
| hot | `#FF7138` | Focused source, value to check, progress |
| hot-soft | `#FFD0BC` | Other sources, paragraphs being read, cells to check, error panels |
| ink-soft | `#4A5280` | Secondary text and placeholders on white or ice |
| edge | `#6D78B5` | Input borders on light |
| sky | `#6E8BFF` | Back sheet, drawings only |
| sky-light | `#8FAEFF` | Folder backs, unmarked map bars and value dots, field underline |
| well-ink | `#1D2560` | Choice track and disabled button on ink |
| spent | `#2A3480` | Used or unread bars on ink |
| rule-deep | `#3D50F5` | Dividers on cobalt-deep |

Measured contrast: white on cobalt 8.3, on cobalt-deep 11.7, on ink 18.3; ice on cobalt 6.7; ink on hot 6.7, on hot-soft 13.1, on ice 14.7, on ice-strong 11.3; ink-soft on white 7.5, on ice 6.0; cobalt on white 8.3; ice-strong on well-ink 8.7; edge on white 4.2, on ice 3.4; hot on cobalt 3.0 (shapes only, never text). Text on hot is always ink.

Shadows are `rgba(10, 15, 61, a)`:

- Main sheet `0 18px 60px`, 0.45. Extract sheet `0 16px 40px`, 0.4. Folder paper `0 10px 34px`, 0.3 (small `0 6px 18px`, 0.22).
- Composer `0 18px 50px`, 0.35. Toast `0 18px 50px`, 0.45. Popover `0 24px 60px`, 0.35.
- Panels that rise cast upward: Extract table `0 -10px 40px`, 0.3; phone composer `0 -10px 34px`, 0.35.
- The sheet in the Add panel uses black, `0 16px 40px`, 0.4.

shadcn/ui mapping: `background` cobalt (Library: ice), `card` and `popover` sheet, `foreground` ink, `primary` cobalt with white, `muted` and `accent` ice, `muted-foreground` ink-soft, `border` ice-strong, `input` edge, `ring` cobalt, `destructive` hot-soft with ink.

## Type

- Display: `'Special Gothic Expanded One', 'Arial Black', sans-serif`, weight 400. Never for body text or table values.
- UI: `'Special Gothic', 'Segoe UI', system-ui, sans-serif`, 400, 600, 700.
- Document: `Literata, Georgia, 'Times New Roman', serif`, 400, 600, 700.

| Size | Use |
| --- | --- |
| `min(10.4vw, 52vw / characters)` | The answer on desktop, about 108px for "90 days" at 1440. 64px at 1080px and below |
| 88px | Count of good values in Extract |
| 96px, 52px | Sign-in answer, sign-in headline |
| 72px | "Not in here", Extract empty and running headline, phone answer up to 76px |
| 26 to 80px | Extract value: `430 / characters`, clamped |
| 64px | Library count, Ask empty headline |
| 56px | Folder numbers, PDF page count, no-match message |
| 48, 40, 34, 30px | Reading, Add a document, AI error, scan error |
| Literata 32, 30, 22px | Document title on Ask, on the main folder, in Extract |
| Literata 20, 18px | Headings inside the document, small folder names |
| 24 to 20px display | AI balance, earlier answers, source numbers |
| 22, 19, 18px | Question and logo, answer text and composer, panel text |
| 16px | Body and controls. Document text is Literata 16px, line height 1.6 |
| 15, 14px | Quiet buttons and table values, secondary text |
| 13, 12px | AI balance label and page marks, phone balance label. 12px is the minimum |

State boards use display sizes from 44 to 128px. Display line height is 0.85 to 1.05, with tracking of -0.02 to -0.04em and never tighter. Body line height is 1.5; labels on two lines use 1.35 to 1.4. Table figures are tabular. Lines stay under about 65 characters.

## Spacing

Steps: 4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56px. Values of 2, 5, 6, 10, 14 and 18px are only for the inside of controls and tight groups. Page margin 56px left and 48px right (phone 20px). Gaps: 8 between buttons, 14 inside an answer, 20 between folders, 28 between groups.

Layout at 1440:

- Top bar 80px on the ground colour, no bar of its own.
- Ask: sheet 40vw wide, running off the bottom edge; 104px channel for the ribbon; the answer takes the rest. Source tabs 56px, 28px gap.
- Library: 3 columns, 20px gap, the latest document spans 2 by 2; Add panel 412px.
- Extract: setup panel 352px; stage 336px high (sheet 322px, ribbon 72px, value block, count 180px); table below.
- Sign in: the right column starts at `max(760px, 50vw + 100px)`, 460px wide.

At 1080px and below panes stack, ribbons hide and wide tables scroll in their own box. Sign in drops the drawing at 900px. The phone artboard shows the intended phone version of Ask.

Under 768px the top bar of Library and Extract has two lines: logo, balance (number over label, no bars) and Account, then the navigation at full width. In Extract the fields fold behind "Change the fields" once there are rows.

## Radius

| Value | Use |
| --- | --- |
| 1 to 3px | Bars, dots, drawn text lines |
| 4px | Paper. Paper is never rounder than this |
| 8 to 12px | Table cells, quiet buttons, small buttons, inside of choices, navigation links |
| 14 to 16px | Buttons, inputs, choice tracks, navigation, small folders |
| 18 to 24px | Popovers, toasts, composer, main folder |
| 28px | Value block, state tiles |
| 36px | One large corner on the Extract setup and Add panels |

## Components

- **Top bar**: logo, navigation, AI balance, Account. On cobalt the well is cobalt-deep and the current page white. In the Library the well is white and the current page cobalt.
- **Buttons**: at least 44px high, 48 to 60px for main actions. On cobalt: white fill with ink. On light: cobalt with white. On orange: ink with white. Secondary: 2px border, no fill. Quiet: text only, 600 or 700.
- **Disabled button**: ice with ink-soft; on ink, well-ink with ice-strong. No press effect.
- **Choice**: radios in a track; the selected one sits on white. The radio stays visible.
- **Inputs**: visible label, 2px border (edge on light, ink on orange) or a 2px underline on paper and cobalt-deep. The composer field has no border; its white panel frames it. The phone question field uses an accessible name.
- **Document sheet**: white, 4px corners, sky sheet at -3.4 degrees and ice-strong sheet at 1.8 degrees behind it, paper clip top right. Numbers in the margin, 56px column, 16px gap.
- **Cited passage**: the whole paragraph is a full-width band, hot when focused and hot-soft otherwise. Cited sentences are also underlined 2px and the number turns bold.
- **Source tab**: 56px square in the display face, same colour as its band. Phone: 52 by 48px, standing on the ribbon.
- **Ribbon**: a filled SVG shape from the band to its tab with S-curves. The focused one is on top. It follows scrolling and is clamped to the visible sheet. Decorative: hidden from assistive technology and never blocks clicks. Phone: from the tab down to the passage.
- **Document map**: one bar per paragraph (26 in the sample), width by paragraph length. A long document shares 64 bars. Cited 28px high in hot or hot-soft, being read 20px in hot-soft, others 12px in sky-light. An image with a text label.
- **Earlier questions**: cobalt-deep tiles with the short answer in display type.
- **Folder**: back, paper, front. The latest is cobalt, 2 by 2, with real text and big counts. Others are ice-strong; their paper shows an orange line only if questions were asked.
- **Value block**: joined to the passage by a ribbon. Hot when it needs a look, ice-strong when confirmed. The matching words in the passage are white on ink.
- **Value dots**: one per value, smaller and grouped when there are many. Good: sky-light square. Selected: white. To check: hot circle.
- **Table**: white, 53px cell buttons, 1px ice-strong rules. To check: hot-soft and bold. Selected: 3px cobalt border.
- **Popover**: white, 18px. Closes on Escape and when focus leaves.
- **Toast**: ink. With Undo 8 seconds, otherwise 4. On a phone it sits above the question form of Ask.

## States

| Where | State | Rule |
| --- | --- | --- |
| Ask | Empty | "What do you need to know?" and three example questions made from this document. The field says "Type your question" |
| Ask | Working | "Reading 4 paragraphs", spinner, the bars being read rise in the map |
| Ask | Not in document | "Not in here", what was tried, closest passages, Try Deep analysis after a Fast scan |
| Ask | AI used up | Balance 0 and "AI back at 07:00"; Deep analysis disabled, Fast scan selected |
| Ask | AI fails | hot-soft panel "The AI went quiet": question saved, nothing used up, Try again or Use Fast scan |
| Ask | AI fails with none left | The same panel, titled "AI is back at 07:00", with Use Fast scan only |
| Ask | Text edited | Earlier answers say so, lose their sources and offer Ask again. The editor warns "Earlier answers will lose their sources" |
| Ask | Removed | "Removed", Restore document, Go to library |
| Library | First visit | "An empty shelf" with a drawn folder, Paste text and Upload PDF |
| Library | Loading | "Getting your folders" with blank folders |
| Library | No match | "No folder has that", what search covers, Clear search |
| Upload | Reading | Large page count, progress, Stop |
| Upload | Scan | "Only pictures inside" and two ways out |
| Upload | Too long | How many characters over, the limit, and a bar showing the excess |
| Extract | Before a run, running | A drawing of passages becoming rows; the same drawing with a spinner and "Reading" |
| Extract | Results | Next value to check on stage, count of good values, filter for rows to check |
| Extract | Value found | "Found word for word in paragraph 20." and Next to check |
| Extract | Run fails | The "went quiet" panel of Ask. A table that was there stays |
| Extract | No rows | Says that nothing was found and what to change |
| Extract | Text changed | Note under the button; the stage shows no passage until the next run |
| Extract | Not saved | Toast "Your changes are not saved. Trying again soon." |
| Ask, Extract | Loading | "Getting the text" with a spinner |
| Extract | Fields changed | Note under the button; a new column says Extract again |

Hover: light controls go to ice, controls on cobalt to cobalt-deep or ink. A folder's paper lifts 10px. Focus: 3px outline, 2px offset; white on cobalt, deep and ink, cobalt on light surfaces.

## Motion

Motion confirms an action or shows what arrived. Name exact properties, never `all`.

| Motion | Duration | Easing |
| --- | --- | --- |
| Press, scale 0.97 | 140ms | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Hover fill and text colour | 120ms | `ease` |
| Folder paper lifts 10px | 180ms | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Popover in: opacity, scale from 0.96 at its trigger | 160ms | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Popover out | 100ms | opacity `ease`, scale `cubic-bezier(0.23, 1, 0.32, 1)` |
| Toast in, from its own height below | 400ms | `ease` |
| Toast out | 200ms | `ease` |
| Deep analysis answer or Extract table arrives: opacity, 8px rise | 200ms | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Ribbon runs from passage to answer, `clip-path` | 280ms | `cubic-bezier(0.77, 0, 0.175, 1)` |
| Spinner | 700ms per turn | `linear` |

- The ribbon run is the signature moment. It plays on desktop when a Deep analysis answer arrives, never when a source is clicked.
- No motion for: jumping to a source, Fast scan answers, tabs, modes, page load, or popovers opened from the keyboard.
- Hover styles apply only under `(hover: hover) and (pointer: fine)`.
- With `prefers-reduced-motion: reduce`: no movement, scale or spin. Popovers, toasts, arriving content and the ribbon fade.

## Accessibility

- Text contrast at least 4.5:1, control borders and meaningful shapes at least 3:1.
- Touch targets at least 44px.
- Real buttons, links, inputs, tables and radio groups. Icon-only buttons have names, such as "Remove field Alarm".
- Colour never works alone: numbers, underlines, bold, shape or words go with it. The ribbon repeats what the numbers already say.
- Progress and toasts use `role="status"`, failures `role="alert"`.
- Enter asks; Shift+Enter adds a line on desktop. Escape closes popovers.
