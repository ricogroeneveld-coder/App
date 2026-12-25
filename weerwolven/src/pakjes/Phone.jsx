import { useEffect, useRef, useState } from 'react'
import { createPhone } from '../net/phone.js'
import { newKeys } from '../net/crypto.js'
import { connect, netConfig } from '../net/transport.js'
import { Portret } from './Art.jsx'
import { keepAwake } from '../shared/awake.js'

function myKeys() {
  try { const k = JSON.parse(localStorage.getItem('pakjesroof-sleutel')); if (k && k.sec) return k } catch { /* make new ones */ }
  const k = newKeys()
  try { localStorage.setItem('pakjesroof-sleutel', JSON.stringify(k)) } catch { /* private mode */ }
  return k
}

export default function Phone({ code }) {
  const [s, setS] = useState(null)
  const [ik, setIk] = useState([])
  const [klaar, setKlaar] = useState(false)
  const line = useRef(null)
  const view = useRef(null)
  const [tik, setTik] = useState(0)
  useEffect(() => {
    let weg = false
    netConfig().then(({ kind }) => { if (weg) return; if (kind === 'geen') return setS({ mis: true }); line.current = createPhone({ code, keys: myKeys(), name: 'telefoon', connect, onChange: setS }) })
    const wake = () => { if (document.visibilityState === 'visible' && line.current) line.current.wake() }
    document.addEventListener('visibilitychange', wake)
    return () => { weg = true; document.removeEventListener('visibilitychange', wake); if (line.current) line.current.close() }
  }, [code])
  const v = s && s.view
  view.current = v
  // If the TV did not take the answer, show the buttons again.
  useEffect(() => { if (!tik) return undefined; const t = setTimeout(() => setTik(0), 4000); return () => clearTimeout(t) }, [tik])
  const kies = (o) => { const now = view.current; setTik(now.nr); line.current.act({ t: 'input', step: now.nr, value: { v: o } }) }
  useEffect(() => { if (v && v.ik.length && !klaar && !ik.length) setIk(v.ik) }, [v]) // eslint-disable-line
  const myTurn = v && v.opties.some((o) => o.v === 'gooi') && v.mij.includes(v.wie)
  useEffect(() => { if (myTurn && navigator.vibrate) navigator.vibrate([60, 60, 60]) }, [myTurn, v && v.nr]) // eslint-disable-line
  // Shaking the phone rolls the dice too.
  useEffect(() => {
    if (!myTurn) return undefined
    let hits = 0
    const shake = (e) => { const a = e.accelerationIncludingGravity; if (a && Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 24 && ++hits === 3) kies('gooi') }
    window.addEventListener('devicemotion', shake)
    return () => window.removeEventListener('devicemotion', shake)
  }, [myTurn, v && v.nr]) // eslint-disable-line

  if (!v) return <main className="tel"><section><h1>De Pakjesroof</h1><p>{s && s.mis ? 'Telefoons kunnen hier niet verbinden. Speel op de tv.' : `We zoeken de tv met code ${code}…`}</p></section></main>
  if (!klaar) return (
    <main className="tel"><section>
      <h1>Wie ben jij?</h1><p>Deel je deze telefoon, kies dan meer namen.</p>
      <div className="lijst">{v.namen.map((n) => <button key={n.id} aria-pressed={ik.includes(n.id)} onClick={() => setIk((l) => (l.includes(n.id) ? l.filter((x) => x !== n.id) : [...l, n.id]))}><Portret naam={n.naam} />{n.naam}</button>)}</div>
      <button className="groot" disabled={!ik.length} onClick={() => {
        keepAwake()
        if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) DeviceMotionEvent.requestPermission().catch(() => {})
        line.current.act({ t: 'input', step: 0, value: { ik } })
        setKlaar(true)
      }}>Ik doe mee</button>
    </section></main>
  )
  const mine = v.spelers.filter((p) => v.mij.includes(p.id))
  const open = v.opties.length > 0 && tik !== v.nr
  return (
    <main className="tel">
      <header><span>{mine.length ? mine.map((p) => `${p.naam}: ${p.n}`).join(', ') : 'Je doet mee'}</span><button onClick={() => setKlaar(false)}>Wissel naam</button></header>
      {(!s.up || !s.tv) && <p className="melding">Even geen verbinding met de tv. Op de tv kun je gewoon doorspelen.</p>}
      <section>
        <h1>{v.pauze ? 'Pauze' : v.fase === 'start' ? 'Kijk naar de tv' : v.fase === 'klaar' ? 'Vrolijk kerstfeest' : open && v.wie && v.opties[0].v === 'gooi' ? `${v.titel}, gooi!` : v.titel || 'Kijk naar de tv'}</h1>
        {v.tekst && <p>{v.tekst}</p>}
        {open && <div className="lijst">{v.opties.map((o) => <button key={o.v} className={v.opties.length < 3 ? 'groot' : ''} onClick={() => kies(o.v)}><Portret naam={(v.spelers.find((p) => p.id === o.v) || {}).naam} />{o.label}</button>)}</div>}
        {open && myTurn && <p>Schudden mag ook.</p>}
      </section>
    </main>
  )
}
