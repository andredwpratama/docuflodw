import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Saver } from './saver'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('saves once after a run of changes', async () => {
  const send = vi.fn(async () => {})
  const saver = new Saver(send, () => true)
  saver.touch()
  await vi.advanceTimersByTimeAsync(300)
  saver.touch()
  await vi.advanceTimersByTimeAsync(599)
  expect(send).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(send).toHaveBeenCalledTimes(1)
  expect(saver.busy).toBe(false)
})

let finish = () => {}
it('saves again when something changed during a save', async () => {
  const send = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
  const saver = new Saver(send, () => true)
  saver.touch(true)
  saver.touch(true)
  expect(send).toHaveBeenCalledTimes(1)
  finish()
  await vi.advanceTimersByTimeAsync(1)
  expect(send).toHaveBeenCalledTimes(2)
})

it('tries again after a failure and says so once', async () => {
  const send = vi
    .fn(async () => {})
    .mockRejectedValueOnce(new Error())
    .mockRejectedValueOnce(new Error())
  const onFail = vi.fn((_error: unknown, _first: boolean) => true)
  const saver = new Saver(send, onFail)
  saver.touch(true)
  await vi.advanceTimersByTimeAsync(16_000)
  expect(send).toHaveBeenCalledTimes(3)
  expect(onFail.mock.calls.map(([, first]) => first)).toEqual([true, false])
  expect(saver.busy).toBe(false)
})

it('gives up when trying again cannot help', async () => {
  const send = vi.fn(async () => Promise.reject(new Error()))
  const saver = new Saver(send, () => false)
  saver.touch(true)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(send).toHaveBeenCalledTimes(1)
})
