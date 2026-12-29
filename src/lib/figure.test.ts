import { describe, expect, it } from 'vitest'
import { figure } from './figure'

describe('figure', () => {
  it.each([
    ['A call-out costs $185, which includes the first hour.', '$185'],
    ['The fee is $8,340.', '$8,340'],
    ['Interest at 1.5% a month.', '1.5%'],
    ['Alarm temperature −15 °C.', '−15 °C'],
    ['Within 24 hours of noticing it.', '24 hours'],
    ['two visits in two months', 'Two months'],
    ['first visit 8 February 2027.', ''],
    ['No figure here.', ''],
  ])('%s', (sentence, expected) => {
    expect(figure(sentence)).toBe(expected)
  })
})
