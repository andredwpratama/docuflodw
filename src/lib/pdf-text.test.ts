import { describe, expect, it } from 'vitest'
import { itemsToBlocks, type PdfItem } from './pdf-text'

/** One item of invented text. A character is taken to be half its size wide. */
function item(text: string, x: number, y: number, size = 12, fontName = 'Sans'): PdfItem {
  return { text, x, y, width: (text.length * size) / 2, height: size, fontName }
}

/** Lines 15 points apart, the first at `top`. */
const lines = (texts: string[], top: number, x = 72) => texts.map((t, i) => item(t, x, top - i * 15))

const read = (pages: PdfItem[][]) =>
  itemsToBlocks(pages).map((b) => [b.kind === 'h' ? 'h' : String(b.number), b.page, b.text])

describe('itemsToBlocks', () => {
  it('joins items on one baseline and adds spaces from gaps', () => {
    const page = [item('Delivery is', 72, 700), item('due', 144, 700.4), item('on Friday.', 165, 700)]
    expect(read([page])).toEqual([['1', 1, 'Delivery is due on Friday.']])
  })

  it('does not add a space inside a word cut into two items', () => {
    expect(read([[item('Deli', 72, 700), item('very.', 96, 700)]])).toEqual([['1', 1, 'Delivery.']])
  })

  it('starts a paragraph at a gap clearly larger than the line spacing', () => {
    const page = [
      ...lines(['The first line of the', 'first paragraph ends here.'], 700),
      ...lines(['The second paragraph', 'also has two lines.'], 661),
    ]
    expect(read([page])).toEqual([
      ['1', 1, 'The first line of the first paragraph ends here.'],
      ['2', 1, 'The second paragraph also has two lines.'],
    ])
  })

  it('starts a paragraph at an indent and at a new list number', () => {
    const indented = [
      ...lines(['A sentence that fills the line and', 'ends here.'], 700),
      item('An indented one follows', 96, 670),
      item('and goes on.', 72, 655),
      item('1. The first point of the list;', 72, 640),
      item('2. the second point.', 72, 625),
    ]
    expect(read([indented]).map((b) => b[2])).toEqual([
      'A sentence that fills the line and ends here.',
      'An indented one follows and goes on.',
      '1. The first point of the list;',
      '2. the second point.',
    ])
  })

  it('reads a short line in larger or bolder type as a heading', () => {
    const page = [
      item('Parties and term', 72, 730, 18),
      ...lines(['The agreement runs for one year.'], 700),
      item('Payment', 72, 670, 12, 'Sans-Bold'),
      ...lines(['Invoices are due in thirty days.'], 655),
    ]
    expect(read([page])).toEqual([
      ['h', 1, 'Parties and term'],
      ['1', 1, 'The agreement runs for one year.'],
      ['h', 1, 'Payment'],
      ['2', 1, 'Invoices are due in thirty days.'],
    ])
    const [first] = itemsToBlocks([page]).filter((b) => b.kind === 'p')
    expect(first).toMatchObject({ section: 'Parties and term' })
  })

  it('keeps paragraphs when a document is nothing but large short lines', () => {
    expect(read([[item('A lonely line', 72, 700)]])).toEqual([['1', 1, 'A lonely line']])
  })

  it('joins a hyphenated word only when the next line starts lower-case', () => {
    const page = lines(['The mainte-', 'nance visit covers the North-', 'South line.'], 700)
    expect(read([page])[0]![2]).toBe('The maintenance visit covers the North-South line.')
  })

  it('joins a paragraph over a page break', () => {
    const one = lines(['The contractor shall visit', 'the site every'], 100)
    const two = lines(['month without fail.', 'Each visit is logged.'], 700)
    expect(read([one, two])).toEqual([
      ['1', 1, 'The contractor shall visit the site every month without fail. Each visit is logged.'],
    ])
    const ended = lines(['The first page ends here.'], 100)
    expect(read([ended, two]).map((b) => b[1])).toEqual([1, 2])
  })

  it('drops headers, footers and page numbers repeated on most pages', () => {
    const body = ['Alpha things happen.', 'Bravo things happen.', 'Charlie things happen.']
    const pages = body.map((text, i) => [
      item('Invented Company handbook', 72, 780, 9),
      item(text, 72, 700),
      item(`Page ${i + 1} of 3`, 280, 30, 9),
    ])
    expect(read(pages)).toEqual(body.map((text, i) => [String(i + 1), i + 1, text]))
  })

  it('keeps numbered lines that belong to the text', () => {
    const pages = [1, 2, 3].map((n) => lines([`Item ${n} costs ${n}0 dollars.`, 'It is in stock.'], 700))
    expect(
      read(pages)
        .map((b) => b[2])
        .join(' '),
    ).toContain('Item 3 costs 30 dollars.')
  })

  it('reads the left column before the right one', () => {
    const left = Array.from({ length: 6 }, (_, i) => `left column line number ${i} here`)
    const right = Array.from({ length: 6 }, (_, i) => `right column line number ${i} now`)
    const page = [
      item('A title that runs right across both of the two columns of this page', 72, 740, 16),
      ...left.flatMap((t, i) => [item(t, 72, 700 - i * 15), item(right[i]!, 320, 700 - i * 15)]),
    ]
    const text = read([page])
      .map((b) => b[2])
      .join(' | ')
    expect(text).toContain(`${left.join(' ')} ${right.join(' ')}`)
    expect(text.startsWith('A title')).toBe(true)
  })

  it('does not take a table of short values for two columns', () => {
    const page = Array.from({ length: 8 }, (_, i) => [
      item(`Row label number ${i}`, 72, 700 - i * 15),
      item(`${i}.00`, 400, 700 - i * 15),
    ]).flat()
    expect(read([page])[0]![2]).toMatch(/^Row label number 0 0\.00 Row label number 1/)
  })

  it('gives nothing for pages without text', () => {
    expect(itemsToBlocks([[], [item('   ', 0, 0)]])).toEqual([])
  })
})
