import { useEffect, useRef, useState } from 'react'
import { createSession, savedGame } from './session.js'
import { WORPEN } from './engine.js'
import { LINES } from './lines.js'
import { Pakje, Steen, Portret } from './Art.jsx'
import { Haard, Wachten } from './Haard.jsx'
import { fotoVan, GEZIN } from './foto.js'
import { Qr } from '../shared/Qr.jsx'
import { useRemote } from '../shared/remote.js'
import { keepAwake } from '../shared/awake.js'

/** The faces tumble until the narrator says the roll is over. */
function Stenen({ q, rolt }) {
  const [, tick] = useState(0)
  useEffect(() => { if (!rolt) return undefined; const t = setInterval(() => tick((n) => n + 1), 90); return () => clearInterval(t) }, [rolt])
  return <div className="stenen">{q.ogen.map((n, i) => <Steen key={i} n={rolt ? 1 + Math.floor(Math.random() * 6) : n} rood={i === 1} rolt={rolt} label={rolt ? 'rollende dobbelsteen' : undefined} />)}</div>
}

/** Presents in a heap: rows that get shorter towards the top. */
function Stapel({ n, i, basis = 3, breedte = 200 }) {
  const rows = []
  for (let left = n, w = Math.max(basis, Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2)); left > 0; w = Math.max(1, w - 1)) { const k = Math.min(w, left); rows.push(k); left -= k }
  const s = Math.min(1, breedte / ((rows[0] || 1) * 62))
  return rows.flatMap((k, r) => Array.from({ length: k }, (_, c) => <Pakje key={`${r}-${c}`} klas="plof" i={i === undefined ? r * 5 + c * 3 + r : i} scale={s} x={(c - k / 2) * 62 * s} y={-(r + 1) * 58 * s} />))
}

function Kring({ state }) {
  const q = state.step
  const N = state.spelers.length
  const w = 1500 / N
  return (
    <svg className="kring" viewBox="0 0 1600 352" aria-hidden="true">
      <path d="M0 262 Q800 236 1600 262 V352 H0 Z" fill="#0c2a23" />
      {state.spelers.map((p, i) => {
        const x = 50 + w * (i + 0.5)
        const aan = q && (q.wie === p.id || (q.duel && q.duel.includes(p.id)))
        return (
          <g key={p.id} transform={`translate(${x} 250)`} className={aan ? 'aan' : ''}>
            <ellipse className="kleed" cx="0" cy="6" rx={w * 0.45} ry="17" />
            {fotoVan(p.naam) ? (
              <>
                <g transform={`translate(${w * 0.24} 0)`}><Stapel n={p.n} i={i} basis={2} breedte={Math.min(130, w * 0.42)} /></g>
                <g className="hoofd" transform={`translate(${-w * 0.2} -66) scale(${Math.min(1, w / 300)})`}><clipPath id={`rond-${p.id}`}><circle r="62" /></clipPath><circle className="lijst-rand" r="68" /><image href={fotoVan(p.naam)} x="-62" y="-62" width="124" height="124" clipPath={`url(#rond-${p.id})`} /></g>
              </>
            ) : <Stapel n={p.n} i={i} breedte={Math.min(190, w * 0.75)} />}
            {p.strik && <g className="strik" transform={`translate(${fotoVan(p.naam) ? w * 0.24 : 0} -4)`}><path d="M0 0 Q-44 -34 -46 -6 Q-42 18 0 0 Q42 18 46 -6 Q44 -34 0 0 L-20 28 M0 0 L20 28" /><circle r="8" /></g>}
            <text y="56" className="speler" textLength={p.naam.length > 11 ? w * 0.9 : undefined} lengthAdjust="spacingAndGlyphs">{p.naam}</text>
            <text y="75" className="aantal">{p.n === 1 ? '1 pakje' : `${p.n} pakjes`}{p.strik ? ', veilig' : ''}{p.kaart && state.ronde === 2 ? ', nee-kaart' : ''}</text>
          </g>
        )
      })}
    </svg>
  )
}

const Keuze = ({ label, value, options, onPick }) => (
  <div className="keuze"><span>{label}</span>{options.map(([v, t]) => <button key={t} aria-pressed={v === value} onClick={() => onPick(v)}>{t}</button>)}</div>
)

function Start({ snap, send }) {
  const { state, code, ui, wie } = snap
  const names = state.namen
  const set = (list) => send({ t: 'zet', key: 'namen', value: list })
  const count = names.filter((n) => n.trim()).length
  const home = `${ui.base}${import.meta.env.BASE_URL}pakjes/`
  const linked = Object.values(wie).flat().length
  return (
    <div className="start">
      <section>
        <h1>De Pakjesroof</h1>
        <p>Wie speelt er mee? Zet de namen op volgorde van de kring, steeds naar links.</p>
        <ol>{names.map((n, i) => (
          <li key={i}><Portret naam={n} /><input aria-label={`Speler ${i + 1}`} value={n} maxLength={14} onChange={(e) => set(names.map((x, j) => (j === i ? e.target.value : x)))} />
            <button aria-label={`${n} eerder`} disabled={!i} onClick={() => { const l = [...names]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set(l) }}>↑</button>
            <button aria-label={`${n} weghalen`} disabled={names.length <= 3} onClick={() => set(names.filter((_, j) => j !== i))}>×</button></li>
        ))}</ol>
        {names.length < 10 && <button className="stil" onClick={() => set([...names, ''])}>Speler erbij</button>}
      </section>
      <section>
        <Keuze label="Pakjes per persoon" value={state.per} options={[1, 2, 3, 4, 5].map((n) => [n, String(n)])} onPick={(value) => send({ t: 'zet', key: 'per', value })} />
        <Keuze label="Hoe lang ongeveer?" value={state.minuten} options={[[12, 'Half uur'], [38, 'Een uur'], [65, 'Anderhalf uur']]} onPick={(value) => send({ t: 'zet', key: 'minuten', value })} />
        <Keuze label="Iedereen eindigt met evenveel" value={state.eerlijk} options={[[true, 'Ja'], [false, 'Nee']]} onPick={(value) => send({ t: 'zet', key: 'eerlijk', value })} />
        <button className="groot" autoFocus disabled={count < 3} onClick={() => send({ t: 'start' })}>{count < 3 ? 'Minstens drie spelers' : `Begin met ${count * state.per} pakjes`}</button>
        {ui.online && <div className="meedoen"><Qr text={`${home}?k=${code}`} /><p><b>Dobbelen op je telefoon?</b> Scan de code. Het hoeft niet: alles kan ook hier op de tv.{linked > 0 && <><br />Al verbonden: {linked}</>}</p></div>}
      </section>
    </div>
  )
}

function Toneel({ snap, send }) {
  const { state, ui } = snap
  const q = state.step
  const eerste = useRef(null)
  const nr = q ? q.nr : 0
  useEffect(() => { if (eerste.current) eerste.current.focus() }, [nr, ui.rolt])
  if (!q) return null
  // A second tap on the previous button must not answer this question.
  const rustig = (fn) => () => { if (Date.now() - ui.start > 450) fn() }
  const verder = <div className="opties"><button ref={eerste} onClick={rustig(() => send({ t: 'door', nr: q.nr }))}>Verder</button></div>
  if (q.t === 'worp') {
    const som = q.ogen.reduce((a, b) => a + b, 0)
    const naam = (id) => state.spelers.find((p) => p.id === id).naam
    const klaar = !ui.rolt
    return (
      <div className="toneel">
        <Stenen q={q} rolt={ui.rolt} />
        {q.duel ? <h1>{klaar ? `${naam(q.duel[0])} ${q.ogen[0]}, ${naam(q.duel[1])} ${q.ogen[1]}` : `${naam(q.duel[0])} tegen ${naam(q.duel[1])}`}</h1>
          : <h1>{klaar ? (state.ronde === 2 ? `${som}: ${WORPEN[som][0]}` : som) : naam(q.wie)}</h1>}
        {klaar && verder}
      </div>
    )
  }
  const kies = (v) => rustig(() => send({ t: 'kies', nr: q.nr, v }))()
  if (q.scene === 'dans' && ui.rolt) return <div className="toneel"><h1 className="dans">Doorgeven, doorgeven!</h1><p>Steeds naar links, tot de muziek stopt.</p></div>
  const tekst = q.taak === undefined ? q.tekst : LINES['pakjes.taak'][q.taak]
  return (
    <div className="toneel" key={q.nr}>
      {q.dan === 'gooi' ? <div className="beurt"><Portret naam={q.titel} muts /><h1>{q.titel}</h1></div> : <h1>{q.titel}</h1>}
      {tekst && <p className={q.taak === undefined && !q.groot ? '' : 'opdracht'}>{tekst}</p>}
      {q.scene === 'einde' && <ul className="prijzen">{state.prijzen.map((x) => <li key={x.titel}><Portret naam={state.spelers.find((p) => p.id === x.id).naam} muts /><b>{state.spelers.find((p) => p.id === x.id).naam}</b><span>{x.titel}</span><small>{x.tekst}</small></li>)}</ul>}
      {q.t === 'vraag' && <div className="opties">{q.opties.map((o, i) => <button key={o.v} ref={i ? null : eerste} onClick={() => kies(o.v)}><Portret naam={(state.spelers.find((p) => p.id === o.v) || {}).naam} />{o.label}</button>)}</div>}
      {q.t === 'zeg' && state.fase !== 'klaar' && verder}
      {q.dan === 'gooi' && state.ronde === 2 && <ol className="worpen">{Object.keys(WORPEN).map((n) => <li key={n}><b>{n}</b>{WORPEN[n][0]}<small>{WORPEN[n][1]}</small></li>)}</ol>}
    </div>
  )
}

const RONDE = ['', 'Ronde 1: de berg', 'Ronde 2: de rooftocht', 'Ronde 3: uitpakken']

export default function Tv() {
  const [saved] = useState(savedGame)
  const [snap, setSnap] = useState(null)
  const [sure, setSure] = useState(false)
  const session = useRef(null)
  useRemote()
  // Nobody touches anything for three minutes, and no question is open: show the tree.
  const rust = !!snap && !snap.ui.haard && (snap.state.fase !== 'spel' || snap.state.pauze)
  useEffect(() => {
    if (!rust) return undefined
    let t
    const opnieuw = () => { clearTimeout(t); t = setTimeout(() => session.current.haard(true), 180000) }
    const soorten = ['keydown', 'click', 'input']
    opnieuw()
    soorten.forEach((s) => window.addEventListener(s, opnieuw))
    return () => { clearTimeout(t); soorten.forEach((s) => window.removeEventListener(s, opnieuw)) }
  }, [rust])
  const begin = (from) => { session.current = createSession({ saved: from, onChange: setSnap }); keepAwake() }
  if (!snap) return (
    <main className="tv welkom">
      <Haard namen={saved ? saved.state.namen : GEZIN || []}>
        <h1>De Pakjesroof</h1>
        <p>Dobbelen, roven en uitpakken. Zet het geluid van de tv aan.</p>
        <div className="opties">
          {saved && <button autoFocus onClick={() => begin(saved)}>Verder waar we waren</button>}
          <button autoFocus={!saved} className={saved ? 'stil' : ''} onClick={() => begin(null)}>{saved ? 'Nieuw spel' : 'Naar het spel'}</button>
        </div>
      </Haard>
    </main>
  )
  const { state, ui } = snap
  const send = (ev) => session.current.send(ev)
  return (
    <main className={`tv ronde-${state.ronde} ${state.step && state.step.scene === 'spanning' ? 'spanning' : ''}`} data-fase={state.fase} data-stap={state.step ? state.step.dan || state.step.scene || state.step.t : ''}>
      {state.fase === 'start' ? <Start snap={snap} send={send} /> : (
        <>
          <p className="ronde">{state.fase === 'klaar' ? '' : RONDE[state.ronde]}</p>
          <Toneel snap={snap} send={send} />
          {state.ronde === 1 && state.berg > 0 && <svg className="berg" viewBox="-330 -310 660 320" aria-hidden="true"><Stapel n={state.berg} breedte={620} /></svg>}
          <Kring state={state} />
        </>
      )}
      {state.pauze && (
        <div className="pauze">
          <h1>Pauze</h1>
          <p>Klopt een aantal niet? Dat kun je hier aanpassen.</p>
          <ul>{state.spelers.map((p) => <li key={p.id}><span>{p.naam}</span><button aria-label={`${p.naam} één minder`} onClick={() => send({ t: 'aantal', id: p.id, d: -1 })}>−</button><b>{p.n}</b><button aria-label={`${p.naam} één meer`} onClick={() => send({ t: 'aantal', id: p.id, d: 1 })}>+</button></li>)}</ul>
          <div className="opties"><button autoFocus onClick={() => send({ t: 'pauze', aan: false })}>Verder spelen</button>
            {state.ronde === 2 && <button className="stil" onClick={() => send({ t: 'klok' })}>Laat de kerstklok nu luiden</button>}</div>
        </div>
      )}
      {ui.haard && <Wachten namen={state.namen} onDicht={() => session.current.haard(false)} />}
      <nav>
        <button onClick={() => session.current.haard(true)}>Kerstboom</button>
        {state.fase === 'spel' && !state.pauze && <button onClick={() => send({ t: 'pauze', aan: true })}>Pauze</button>}
        <button onClick={() => session.current.muziek()}>{ui.muziek ? 'Muziek uit' : 'Muziek aan'}</button>
        <button onClick={() => { const r = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (r.requestFullscreen) r.requestFullscreen().catch(() => {}) }}>Volledig scherm</button>
        {state.fase !== 'start' && <button onBlur={() => setSure(false)} onClick={() => { if (!sure) return setSure(true); session.current.close(); window.location.reload() }}>{sure ? 'Zeker weten?' : 'Stoppen'}</button>}
      </nav>
    </main>
  )
}
