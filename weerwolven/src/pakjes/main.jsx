import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/im-fell-dw-pica/latin-400.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './style.css'

const Tv = lazy(() => import('./Tv.jsx'))
const Phone = lazy(() => import('./Phone.jsx'))
const code = (new URLSearchParams(window.location.search).get('k') || '').toUpperCase()
createRoot(document.getElementById('root')).render(<Suspense fallback={null}>{code ? <Phone code={code} /> : <Tv />}</Suspense>)
