import { useEffect, useRef, useState } from 'react'
import { createPhone } from '../net/phone.js'
import { newKeys } from '../net/crypto.js'
import { connect, netConfig } from '../net/transport.js'
import { keepAwake } from '../shared/awake.js'
import { ROLES, SPECIALS } from '../shared/roles.js'
import { storyOf } from '../shared/story.js'
import { Tile, House } from '../art/Tile.jsx'
import { Ask } from './Ask.jsx'
import { HostSheet, HostSettings } from './Host.jsx'

const store = {
  get(k) { try { return localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, v) } catch { /* private mode */ } },
}
// ?s=2 gives a second player on the same device, handy for trying things out.
const slot = new URLSearchParams(window.location.search).get('s') || ''
function myKeys() {
  try { const k = JSON.parse(store.get(`weerwolven-sleutel${slot}`)); if (k && k.sec) return k } catch { /* make new ones */ }
  const k = newKeys()
  store.set(`weerwolven-sleutel${slot}`, JSON.stringify(k))
  return k
}

export default function Phone({ code: given, onTv }) {
  const [name, setName] = useState(() => store.get(`weerwolven-naam${slot}`) || '')
  const [code, setCode] = useState(given)
  const [net, setNet] = useState(null)
  const [s, setS] = useState(null)
  const line = useRef(null)

  const join = async (e) => {
    e.preventDefault()
    if (!name.trim() || code.length !== 4) return
    store.set(`weerwolven-naam${slot}`, name.trim())
    keepAwake()
    const { kind } = await netConfig()
    if (kind === 'geen') return setS({ mis: true })
    window.history.replaceState(null, '', `?k=${code}${slot ? `&s=${slot}` : ''}`)
    line.current = createPhone({ code, keys: myKeys(), name: name.trim(), connect, onChange: setS })
    setNet(line.current)
    setS({ up: false, tv: false, view: null })
  }
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible' && line.current) line.current.wake() }
    document.addEventListener('visibilitychange', wake)
    return () => { document.removeEventListener('visibilitychange', wake); if (line.current) line.current.close() }
  }, [])

  if (!net) return (
    <main className="tel dag deur-scherm">
      <form onSubmit={join}>
        <div className="kop-tegel"><Tile name="burger" /></div>
        <h1>Weerwolven</h1>
        <label>Je naam<input value={name} onChange={(e) => setName(e.target.value)} maxLength={14} autoComplete="given-name" autoCapitalize="words" required autoFocus={!!given} /></label>
        <label>Code op de tv<input className="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} autoComplete="off" autoCapitalize="characters" spellCheck="false" required /></label>
        {s && s.mis && <p className="fout">Dit adres is nog niet met een server verbonden. Zie README.md.</p>}
        <button disabled={!name.trim() || code.length !== 4}>Ga het dorp in</button>
        <button type="button" className="link" onClick={onTv}>Dit is de tv</button>
      </form>
    </main>
  )

  const v = s && s.view
  const lost = v && v.onbekend && s.known
  if (!v || v.onbekend) return (
    <main className="tel dag deur-scherm">
      <div className="wacht"><div className="kop-tegel"><Tile name="leeg" /></div>
        <h1>{v && v.vol ? 'Het dorp is vol' : lost ? 'Je bent niet meer in het dorp' : 'Kloppen aan de poort…'}</h1>
        <p>{v && v.vol ? 'Er passen twintig spelers in één dorp.' : lost ? 'De spelleider heeft je weggehaald, of je bent zelf vertrokken.' : `We zoeken de tv met code ${code}. Klopt de code, en staat het spel open op de tv?`}</p>
        <button className="stil" onClick={() => { window.location.href = window.location.pathname }}>{lost ? 'Terug' : 'Andere code'}</button>
      </div>
    </main>
  )
  return <Game s={s} v={v} act={net.act} />
}

function Game({ s, v, act }) {
  const [sheet, setSheet] = useState(false)
  const night = v.phase === 'game' && (v.night || (v.ask && v.ask.kind === 'kaart'))
  const playing = v.phase === 'game' && !v.me.wait
  // During the day a new question buzzes. Never at night: others would hear.
  const step = v.ask ? v.ask.step : 0
  useEffect(() => { if (step && !v.night && navigator.vibrate) navigator.vibrate(60) }, [step]) // eslint-disable-line
  useEffect(() => { window.scrollTo(0, 0) }, [step, v.phase])

  let body
  if (v.phase === 'lobby') body = <Lobby v={v} act={act} />
  else if (v.phase === 'over') body = <Over v={v} act={act} />
  else if (v.me.wait) body = <Rest title="Je speelt het volgende potje mee" text="Dit spel is al begonnen. Blijf op dit scherm, dan gaat het vanzelf." />
  else if (v.ask) body = <Ask key={v.ask.step} v={v} offset={s.offset} act={act} />
  else if (!v.me.alive) body = <Dead v={v} />
  else if (v.night) body = <Rest title="Je slaapt" text="Ogen dicht. Luister naar de verteller." />
  else if (v.hostStep && /^uitleg./.test(v.hostStep.kind)) body = (
    <section className="rust"><h1>De verteller legt het spel uit</h1><p>Kent iedereen het al?</p><button className="stil" onClick={() => act({ t: 'host', a: 'verder', step: v.hostStep.id })}>Uitleg overslaan</button></section>
  )
  else body = <Rest title="Kijk naar de tv" text="De verteller is aan het woord." />

  return (
    <main className={`tel ${night ? 'nacht' : 'dag'}`} data-kind={v.ask ? v.ask.kind : v.phase}>
      <header>
        <span className="mijn-naam">{v.me.name}{v.mayor === v.me.id && <em>burgemeester</em>}</span>
        {v.me.host && v.phase === 'game' && <button className="klein" onClick={() => setSheet(true)}>Spelleider</button>}
      </header>
      {v.paused && <p className="melding">Het spel staat op pauze.</p>}
      {(!s.up || !s.tv) && <p className="melding">{s.up ? 'De tv reageert niet. Staat het spel nog open?' : 'Verbinding kwijt. We proberen het opnieuw…'}</p>}
      {body}
      {playing && v.me.alive && !v.night && (!v.ask || v.ask.kind !== 'kaart') && <Peek v={v} />}
      {sheet && <HostSheet v={v} act={act} onClose={() => setSheet(false)} />}
    </main>
  )
}

const Rest = ({ title, text }) => <section className="rust"><h1>{title}</h1><p>{text}</p></section>

/** Your own card: only while your finger is on it. */
function Peek({ v }) {
  const [open, setOpen] = useState(false)
  const role = ROLES[v.me.role]
  const mates = v.me.role === 'weerwolf' ? v.players.filter((p) => p.role === 'weerwolf' && p.id !== v.me.id).map((p) => p.name) : []
  const lover = v.lover && v.players.find((p) => p.id === v.lover)
  const hold = { onPointerDown: () => setOpen(true), onPointerUp: () => setOpen(false), onPointerLeave: () => setOpen(false), onPointerCancel: () => setOpen(false), onContextMenu: (e) => e.preventDefault() }
  return (
    <>
      {open && <div className="kijkje"><Tile name={v.me.role} /><h2>{role.naam}</h2><p>{role.kort}</p>{mates.length > 0 && <p>Andere wolven: {mates.join(', ')}</p>}{lover && <p>Verliefd op {lover.name}</p>}{v.powersLost && role.from && <p>Je kracht is weg.</p>}</div>}
      <button className="kaart-knop" {...hold}>Houd vast om je tegel te zien</button>
    </>
  )
}

function Lobby({ v, act }) {
  const { settings } = v
  const n = v.players.length
  const mine = v.players.find((p) => p.id === v.me.id)
  const chosen = SPECIALS.filter((r) => settings.roles[r])
  return (
    <section className="lobby-tel">
      <div className="mijn-huis"><svg viewBox="0 0 100 152"><House kind={mine.kleur} /></svg><div><h1>Dit is jouw huis</h1><p>{n === 1 ? 'Je bent de eerste.' : `${n} spelers in het dorp.`} {v.me.host ? 'Jij bent de spelleider.' : 'De spelleider begint het spel.'}</p></div></div>
      <ul className="bewoners">{v.players.map((p) => (
        <li key={p.id} className={p.online ? '' : 'weg'}>{p.name}{p.bot && <small> oefenspeler</small>}
          {v.me.host && p.id !== v.me.id && <button className="weghaal" aria-label={`${p.name} weghalen`} onClick={() => act({ t: 'host', a: 'weg', who: p.id })}>×</button>}
        </li>))}</ul>
      {v.me.host ? <HostSettings v={v} act={act} /> : (
        <div className="opstelling"><h2>In dit spel</h2><p>{settings.roles.weerwolf} {settings.roles.weerwolf === 1 ? 'weerwolf' : 'weerwolven'}{chosen.length ? `, ${chosen.map((r) => ROLES[r].naam.toLowerCase()).join(', ')}` : ''}, en verder burgers.</p></div>
      )}
      <Roles />
      <button className="link" onClick={() => act({ t: 'leave' })}>Dorp verlaten</button>
    </section>
  )
}

const Roles = () => (
  <details className="rollen"><summary>Wat doet elke rol?</summary>
    {Object.keys(ROLES).map((r) => <div key={r}><Tile name={r} /><p><b>{ROLES[r].naam}</b> {ROLES[r].uitleg}</p></div>)}
  </details>
)

function Dead({ v }) {
  return (
    <section className="rust">
      <h1>Je bent dood</h1>
      <p>{v.me.ghost ? 'Doden weten alles, en zeggen niets.' : 'Zeg niets meer. Vanaf vannacht zie je hier wie iedereen is.'}</p>
      {v.me.ghost && <ul className="geheimen">{v.players.filter((p) => p.role).map((p) => <li key={p.id} className={p.alive ? '' : 'dood'}><Tile name={p.role} /><span>{p.name}<small>{ROLES[p.role].naam}</small></span></li>)}</ul>}
    </section>
  )
}

function Over({ v, act }) {
  const title = !v.me.role ? 'Het spel is klaar' : v.won ? 'Je hebt gewonnen' : 'Je hebt verloren'
  const wins = v.players.filter((x) => x.wins).sort((a, b) => b.wins - a.wins)
  return (
    <section className="rust">
      <h1>{title}</h1>
      <p>{{ dorp: 'De laatste wolf is dood.', wolven: 'De wolven hebben het dorp.', geliefden: 'Alleen de geliefden bleven over.', niemand: 'Er is niemand meer over.' }[v.winner]}</p>
      {v.awards.length > 0 && <ul className="eretitels">{v.awards.map((a) => <li key={a.titel}><b>{a.titel}: {(v.players.find((x) => x.id === a.id) || {}).name}</b><small>{a.reden}</small></li>)}</ul>}
      <ul className="geheimen">{v.players.filter((p) => p.role).map((p) => <li key={p.id} className={p.alive ? '' : 'dood'}><Tile name={p.role} /><span>{p.name}<small>{ROLES[p.role].naam}</small></span></li>)}</ul>
      {v.game > 1 && wins.length > 0 && <p><b>Stand van vanavond</b><br />{wins.map((x) => `${x.name} ${x.wins}`).join(', ')}</p>}
      <details className="verslag"><summary>Wat is er gebeurd?</summary>{storyOf(v.log).map((r, i) => <div key={i}><h2>{r.key}</h2>{r.items.map((t, j) => <p key={j}>{t}</p>)}</div>)}</details>
      {v.me.host ? <button onClick={() => act({ t: 'host', a: 'lobby' })}>Nog een keer spelen</button> : <p>De spelleider kan een nieuw spel beginnen.</p>}
    </section>
  )
}
