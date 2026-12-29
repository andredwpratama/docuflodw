import { useCallback, useEffect, useRef } from 'react'

type Find = () => HTMLElement | null | undefined

/**
 * Moves the focus to something that is not on the page yet. The query cache tells React about a
 * change a moment later, so the element is looked for after each render until it is there.
 */
export function useFocusLater(): (find: Find) => void {
  const wanted = useRef<Find>(null)
  useEffect(() => {
    const found = wanted.current?.()
    if (!found) return
    wanted.current = null
    found.focus()
  })
  return useCallback((find) => {
    wanted.current = find
  }, [])
}
