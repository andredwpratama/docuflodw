const WAIT_MS = 600
const RETRY_MS = 8_000

/** Saves the newest state a moment after the last change. One save at a time, and tries again. */
export class Saver {
  #timer: ReturnType<typeof setTimeout> | undefined
  #dirty = false
  #saving = false
  #told = false

  constructor(
    /** Sends what is there now, not what was there when the change was made. */
    private readonly send: () => Promise<unknown>,
    /** Called once for a run of failures. Says whether trying again can help. */
    private readonly onFail: (error: unknown, first: boolean) => boolean,
  ) {}

  get busy(): boolean {
    return this.#dirty || this.#saving
  }

  touch(now = false) {
    this.#dirty = true
    if (now) void this.flush()
    else this.#wait(WAIT_MS)
  }

  async flush(): Promise<void> {
    clearTimeout(this.#timer)
    if (!this.#dirty || this.#saving) return
    this.#dirty = false
    this.#saving = true
    let wait = 0
    try {
      await this.send()
      this.#told = false
    } catch (error) {
      if (this.onFail(error, !this.#told)) {
        this.#dirty = true
        wait = RETRY_MS
      }
      this.#told = true
    }
    this.#saving = false
    // Something changed while this was on its way, or it has to be tried again.
    if (this.#dirty) this.#wait(wait)
  }

  #wait(ms: number) {
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => void this.flush(), ms)
  }
}
