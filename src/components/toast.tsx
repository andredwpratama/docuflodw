import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from './ui/button'

type Say = (text: string, undo?: () => void) => void
const ToastContext = createContext<{ say: Say; hide: () => void } | null>(null)

export function useToast() {
  const toast = use(ToastContext)
  if (!toast) throw new Error('useToast needs ToastProvider')
  return toast
}

/** One toast at a time: 8 seconds with Undo, otherwise 4. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [undo, setUndo] = useState<(() => void) | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const hide = useCallback(() => {
    clearTimeout(timer.current)
    setOpen(false)
  }, [])
  const say = useCallback<Say>((message, onUndo) => {
    clearTimeout(timer.current)
    setText(message)
    setUndo(() => onUndo ?? null)
    setOpen(true)
    timer.current = setTimeout(() => setOpen(false), onUndo ? 8000 : 4000)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  const value = useMemo(() => ({ say, hide }), [say, hide])
  return (
    <ToastContext value={value}>
      {children}
      <div
        role="status"
        data-open={open ? 'yes' : 'no'}
        className="toast on-blue fixed bottom-7 left-14 z-30 flex min-h-15 items-center justify-between gap-5 rounded-[18px] bg-ink py-2 pr-2 pl-6 text-white shadow-toast max-md:right-4 max-md:left-4 max-md:pl-5"
      >
        <span className={undo ? undefined : 'pr-4'}>{text}</span>
        {undo && (
          <Button
            tone="white"
            className="min-h-11 rounded-xl"
            onClick={() => {
              undo()
              hide()
            }}
          >
            Undo
          </Button>
        )}
      </div>
    </ToastContext>
  )
}
