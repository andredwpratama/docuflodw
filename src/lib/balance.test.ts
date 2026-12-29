import { describe, expect, it } from 'vitest'
import { after, litBars, resetLabel, resetsAt, usageDay } from './balance'

describe('balance after, starting at 31 (rule 6)', () => {
  it.each([
    ['fast', 'done', 31],
    ['fast', 'missing', 31],
    ['deep', 'done', 30],
    ['deep', 'missing', 30],
    ['deep', 'failed', 31],
    ['extract', 'done', 29],
    ['extract', 'failed', 31],
  ] as const)('%s %s', (call, outcome, left) => {
    expect(after(31, call, outcome)).toBe(left)
  })

  it('never goes below zero', () => {
    expect(after(0, 'deep', 'done')).toBe(0)
  })
})

describe('bars', () => {
  it.each([
    [31, 16],
    [40, 20],
    [1, 1],
    [0, 0],
  ])('%i left lights %i', (left, lit) => {
    expect(litBars(left)).toBe(lit)
  })

  it('scales to another allowance', () => {
    expect(litBars(15, 30)).toBe(10)
    expect(litBars(1, 100)).toBe(1)
  })
})

describe('days and reset', () => {
  it('uses the UTC day', () => {
    expect(usageDay(new Date('2026-12-31T23:59:59.999Z'))).toBe('2026-12-31')
    expect(usageDay(new Date('2027-01-01T06:00:00+07:00'))).toBe('2026-12-31')
  })

  it('resets at the next 00:00 UTC', () => {
    expect(resetsAt(new Date('2026-12-31T23:59:59Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z')
    expect(resetsAt(new Date('2026-12-29T00:00:00Z')).toISOString()).toBe('2026-12-30T00:00:00.000Z')
  })

  it('shows the reset in local time', () => {
    expect(resetLabel('2026-12-30T00:00:00.000Z', 'Asia/Jakarta')).toBe('07:00')
    expect(resetLabel(new Date('2026-12-30T00:00:00Z'), 'UTC')).toBe('00:00')
  })
})
