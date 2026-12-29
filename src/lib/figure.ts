// Copied from the prototype: a dollar amount, percentage, °C, or a number of hours, days or months.
const FIGURE =
  /\$\d(?:[\d,]*\d)?(?:\.\d+)?|\d+(?:\.\d+)?%|\u2212?\d+ \u00b0C|\b\d+ (?:hours|days|months)\b|\b(?:two|three|four|five|six|eight|ten) (?:hours|days|months)\b/

export function figure(sentence: string): string {
  const found = sentence.match(FIGURE)?.[0]
  return found ? found.charAt(0).toUpperCase() + found.slice(1) : ''
}
