import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/im-fell-dw-pica/latin-400.css'
import '@fontsource/im-fell-dw-pica/latin-400-italic.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './style.css'
import Tv from './tv/Tv.jsx'
import Phone from './phone/Phone.jsx'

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
  return mode === 'tv' ? <Tv onBack={() => setMode('telefoon')} /> : <Phone code={(params.get('k') || '').toUpperCase()} onTv={() => setMode('tv')} />
}

createRoot(document.getElementById('root')).render(<App />)
