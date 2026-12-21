import { useEffect, useRef } from 'preact/hooks'

/** The Android back button closes whatever opened last. */
const handlers: { run: () => void }[] = []

export function useBack(action: () => void, active = true) {
  const latest = useRef(action)
  latest.current = action
  useEffect(() => {
    if (!active) return
    const handler = { run: () => latest.current() }
    handlers.push(handler)
    return () => { handlers.splice(handlers.indexOf(handler), 1) }
  }, [active])
}

declare global {
  interface Window {
    smartAssignmentsBack: () => boolean
    smartAssignmentsSaved?: (saved: boolean) => void
    AndroidHost?: { saveFile(name: string, type: string, base64: string): void }
  }
}

window.smartAssignmentsBack = () => {
  const top = handlers[handlers.length - 1]
  top?.run()
  return Boolean(top)
}
