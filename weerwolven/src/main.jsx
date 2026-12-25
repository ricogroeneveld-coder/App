import { lazy, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/im-fell-dw-pica/latin-400.css'
import '@fontsource/im-fell-dw-pica/latin-400-italic.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './style.css'

// A phone never needs the TV's half of the game, and the other way round.
const Tv = lazy(() => import('./tv/Tv.jsx'))
const Phone = lazy(() => import('./phone/Phone.jsx'))

const params = new URLSearchParams(window.location.search)

/** A scanned code is always a phone; otherwise guess from the device. */
function firstGuess() {
  if (params.has('k')) return 'telefoon'
  if (params.has('tv')) return 'tv'
  const isTv = /TV|Tizen|Web0S|webOS|BRAVIA|AFT[A-Z]|CrKey|GoogleTV/i.test(navigator.userAgent)
  const isPhone = window.matchMedia('(pointer: coarse)').matches && Math.min(window.innerWidth, window.innerHeight) < 820
  return isTv || !isPhone ? 'tv' : 'telefoon'
}

function App() {
  const [mode, setMode] = useState(firstGuess)
  return (
    <Suspense fallback={null}>
      {mode === 'tv' ? <Tv onBack={() => setMode('telefoon')} /> : <Phone code={(params.get('k') || '').toUpperCase()} onTv={() => setMode('tv')} />}
    </Suspense>
  )
}

createRoot(document.getElementById('root')).render(<App />)
