import { type ComponentProps, useState } from 'react'

/**
 * A text field for a value kept in the query cache. The cache tells React about a change a moment
 * later, and by then React has put the old text back, so fast typing would lose letters. This keeps
 * what is typed, and follows the value when it changes elsewhere.
 */
export function DraftInput({
  value,
  onText,
  ...props
}: Omit<ComponentProps<'input'>, 'value' | 'onChange'> & { value: string; onText: (text: string) => void }) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(value)
  }
  return (
    <input
      {...props}
      value={draft}
      onChange={(event) => {
        setDraft(event.target.value)
        onText(event.target.value)
      }}
    />
  )
}
