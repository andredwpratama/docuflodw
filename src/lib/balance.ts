import { ALLOWANCE, COST } from './limits'
import type { AnswerStatus } from './types'

const BARS = 20

export function litBars(left: number, allowance: number = ALLOWANCE): number {
  return Math.min(BARS, Math.max(0, Math.ceil((BARS * left) / allowance)))
}

/** The UTC day an answer counts against. */
export function usageDay(now: Date): string {
  return now.toISOString().slice(0, 10)
}

export function resetsAt(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
}

export function resetLabel(at: Date | string, timeZone?: string): string {
  const format = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  })
  return format.format(new Date(at))
}

export function after(left: number, call: 'fast' | 'deep' | 'extract', outcome: AnswerStatus): number {
  if (call === 'fast' || outcome === 'failed') return left
  return Math.max(0, left - (call === 'deep' ? COST.ask : COST.extract))
}
