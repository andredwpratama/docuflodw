/** Settled limits, HANDOFF.md section 5. Shared by the browser and the Worker. */
export const MAX_CHARACTERS = 500_000
export const MAX_DOCUMENTS = 25
export const MAX_NAME = 120
export const MAX_QUESTION = 500
export const MAX_QUESTIONS_KEPT = 200

/** AI answers for each person and UTC day. */
export const ALLOWANCE = 40
export const COST = { ask: 1, extract: 2 } as const
/** Every AI call stops here. The account's free 10,000 are shared with other apps. */
export const NEURON_STOP = 9_000

export const ASK_PASSAGES = 4
export const ASK_CHARACTERS = 8_000
export const EXTRACT_CHARACTERS = 24_000
export const MAX_FIELDS = 20
export const MAX_ROWS = 300

export const PURGE_AFTER_MS = 24 * 60 * 60 * 1000
