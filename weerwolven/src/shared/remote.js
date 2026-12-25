import { useEffect } from 'react'

/** Arrow keys on a TV remote walk through the buttons. */
export function useRemote() {
  useEffect(() => {
    const key = (e) => {
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]
      if (!d || (e.target.tagName === 'INPUT' && d && /Left|Right/.test(e.key))) return
      const all = Array.from(document.querySelectorAll('button:not(:disabled)'))
      if (!all.length) return
      const i = all.indexOf(document.activeElement)
      all[i < 0 ? 0 : (i + d + all.length) % all.length].focus()
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
}
