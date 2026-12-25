import { memo, useEffect, useMemo, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import { createSession, savedGame } from './session.js'
import { connect, netConfig } from '../net/transport.js'
import { lineText } from '../shared/lines.js'
import { ROLES, lineupProblem } from '../shared/roles.js'
import { roleIsPublic, isDead, io } from '../game/engine.js'
import { Tile, House } from '../art/Tile.jsx'
import { storyOf } from '../shared/story.js'
import { keepAwake } from '../shared/awake.js'

function Qr({ text }) {
  const { path, size } = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    const n = q.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`
    return { path: d, size: n + 6 }
  }, [text])
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR-code om mee te doen" shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#f5f2e8" /><path d={path} fill="#0e1c4a" />
    </svg>
  )
}

const WINGS = [0, 90, 180, 270]
const LAYER = { viewBox: '0 0 1600 900', 'aria-hidden': true }

/** Sky, dike, mill and church. The sails are a layer of their own, so that a
    slow TV can turn them without redrawing the whole village. */
const Landscape = memo(function Landscape() {
  return (
    <>
      <svg {...LAYER}>
      <g className="sterren">
        {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={(i * 379) % 1600} cy={(i * 173) % 430} r={1 + (i % 3) * 0.7} />)}
      </g>
      <g className="maan"><circle cx="1395" cy="150" r="58" /><path d="M1372 128 q14 -10 24 2 q-6 14 -20 10 Z M1404 168 q16 -6 22 8 q-12 12 -24 2 Z M1384 180 q6 -4 10 2 q-4 6 -10 -2 Z" /></g>
      <g className="zon"><circle cx="1395" cy="150" r="46" />{Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5} 1395 150)`} d={`M1395 ${i % 2 ? 90 : 94} v${i % 2 ? -30 : -14}`} />)}</g>
      <g className="wolken">
        <path transform="translate(-110 185)" d="M150 170 q10 -34 46 -24 q22 -36 58 -10 q40 -10 44 30 q26 2 22 20 H140 q-14 -10 10 -16 Z M172 176 q14 -10 30 0 M226 160 q16 -12 34 2" />
        <path transform="translate(385 225)" d="M1010 110 q8 -24 34 -17 q18 -26 44 -6 q28 -6 32 22 q18 2 15 14 H1003 q-10 -8 7 -13 Z M1030 114 q10 -8 22 0" />
      </g>
        <path className="dijk ver" d="M0 640 Q300 590 640 625 T1240 612 T1600 632 V900 H0 Z" />
        <g transform="translate(180 628) scale(1.15)">
          <path className="silhouet" d="M-26 0 L-17 -92 H17 L26 0 Z M-20 -92 Q0 -122 20 -92 Z" />
          <path className="lijn" d="M-30 -58 H30 M-26 0 L-17 -92 H17 L26 0 M-20 -92 Q0 -122 20 -92 Z" />
        </g>
      <g transform="translate(1372 624)">
        <path className="silhouet" d="M-22 0 V-96 L0 -190 L22 -96 V0 Z M22 0 V-54 L46 -82 H112 L124 -54 V0 Z" />
        <path className="lijn" d="M-22 0 V-96 L0 -190 L22 -96 V0 M-22 -96 H22 M22 -54 L46 -82 H112 L124 -54 V0 M22 -54 H124 M0 -190 V-208 M-6 -201 H6 M-8 -58 q8 -14 16 0 v22 h-16 Z M44 -40 v26 M70 -40 v26 M96 -40 v26" />
      </g>
        <path className="wolf" transform="translate(1545 632)" d="M-26 0 L-22 -8 L-19 -34 Q-24 -52 -13 -64 L-33 -97 L-25 -101 L-9 -86 L4 -95 L4 -76 Q17 -58 21 -38 Q33 -22 28 -5 Q42 -6 47 -18 Q50 2 28 0 Z" />
      </svg>
      <svg className="wieken" viewBox="-90 -90 180 180" aria-hidden="true">
        {WINGS.map((r) => <path key={r} className="lijn" transform={`rotate(${r})`} d="M0 0 V-86 M0 -82 H15 V-22 H0 M0 -68 H15 M0 -52 H15 M0 -37 H15" />)}
      </svg>
    </>
  )
})

/** Who points at whom: votes while they are turned over, suspicions by day. */
function pointers(state, ui) {
  const q = state.step
  if (q && q.reveal && state.lastVote) return { secret: false, of: q.reveal.slice(0, ui.revealed).map((id) => [id, state.lastVote.votes[id]]) }
  if (q && q.kind === 'overleg') return { secret: true, of: Object.keys(q.inputs).filter((id) => q.inputs[id].target).map((id) => [id, q.inputs[id].target]) }
  return { of: [] }
}

/** The landscape, with one canal house per player in front. */
function Village({ state, ui }) {
  const players = state.players.filter((p) => state.phase === 'lobby' || !p.wait)
  const n = players.length
  const perRow = n > 14 ? Math.ceil(n / 2) : n
  const rows = n > perRow ? 2 : 1
  const scale = Math.min(rows === 2 ? 1.22 : 2.05, 1480 / (Math.max(perRow, 1) * 108))
  const q = state.step
  const { of: pointing, secret: suspicion } = pointers(state, ui)
  const answered = q && q.t === 'ask' && ['kaart', 'verkiezing', 'overleg', 'stem', 'geliefden'].includes(q.kind) ? q.inputs : null
  const spot = (q && q.scene && ui.name && q.who) || (q && q.tied) || []
  return (
    <div className="dorp">
      <Landscape />
      <svg {...LAYER}>
      <path className="dijk" d="M0 720 Q420 684 800 706 T1600 700 V900 H0 Z" />
      {players.map((p, i) => {
        const row = rows === 2 && i >= perRow ? 1 : 0
        const inRow = row ? n - perRow : Math.min(perRow, n)
        const col = row ? i - perRow : i
        const x = 800 + (col - inRow / 2) * 108 * scale
        const y = (rows === 2 && !row ? 636 : rows === 2 ? 850 : 826) - 150 * scale
        // The house changes at the moment the narrator says it, not before.
        const named = q && q.scene && q.who && q.who.includes(p.id) && ui.name === p.name
        const dead = isDead(state, p) || (ui.scene === 'dood' && named)
        const known = state.phase !== 'lobby' && p.role && (ui.scene === 'gek' && q && q.who && q.who.includes(p.id) ? ui.line.startsWith('gekOverleeft') : roleIsPublic(state, p))
        const cls = ['huis', dead ? 'dood' : '', spot.includes(p.id) ? 'aangewezen' : '', p.online || p.bot ? '' : 'weg'].join(' ')
        const by = pointing.filter(([, target]) => target === p.id).map(([id]) => id)
        const votes = by.reduce((sum, id) => sum + (!suspicion && id === state.mayor ? 2 : 1), 0)
        const voters = by.map((id) => (state.players.find((z) => z.id === id) || {}).name)
        const wins = state.phase === 'lobby' && state.scores[p.id]
        return (
          <g key={p.id} className={cls} transform={`translate(${x} ${y}) scale(${scale})`} style={{ '--wacht': `${(i * 0.23).toFixed(2)}s` }}>
            <g className="binnen">
              <House kind={p.kleur} />
              {dead && <path className="planken" d="M12 80 L88 100 M88 78 L12 104 M54 122 L84 146 M84 122 L54 146" />}
              {known && <g transform="translate(24 62)"><svg width="52" height="52"><Tile name={p.role} /></svg></g>}
              {state.mayor === p.id && !dead && <g className="keten" transform="translate(50 8)"><path d="M-15 -20 Q0 14 15 -20" /><circle cx="0" cy="0" r="7.500" /></g>}
              {answered && !dead && answered[p.id] && (answered[p.id].done) && <g className="klaar" transform="translate(84 26)"><circle r="11" /><path d="M-5 0 L-1 5 L6 -5" /></g>}
              {votes > 0 && <g key={votes} className={`stemmen ${suspicion ? 'verdenking' : ''}`} transform={`translate(50 ${rows === 2 ? 46 : 6})`}><g className="stempel"><circle r="19" /><text y="8">{votes}</text></g></g>}
            </g>
            <text className="naam" x="50" y="164" textLength={p.name.length > 9 ? 100 : undefined} lengthAdjust="spacingAndGlyphs">{p.name}</text>
            {wins > 0 && <text className="stemmers" x="50" y="175">{wins}× gewonnen</text>}
            {voters.length > 0 && <text className="stemmers" x="50" y="175">{voters.length > 3 ? `${voters.slice(0, 2).join(', ')} +${voters.length - 2}` : voters.join(', ')}</text>}
          </g>
        )
      })}
      </svg>
    </div>
  )
}

const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

const WINNERS = { dorp: 'De burgers winnen', wolven: 'De weerwolven winnen', geliefden: 'De liefde wint', niemand: 'Niemand wint' }

function Lobby({ state, base, ui }) {
  const n = state.players.length
  const problem = lineupProblem(state.settings.roles, n)
  const { weerwolf, ...others } = state.settings.roles
  const lineup = [`${weerwolf} ${weerwolf === 1 ? 'weerwolf' : 'weerwolven'}`, ...Object.keys(others).filter((r) => others[r]).map((r) => ROLES[r].naam.toLowerCase())]
  const host = state.players.find((p) => p.id === state.hostId)
  // BASE_URL is "/" or, inside a bigger site, something like "/weerwolven/".
  const home = base + import.meta.env.BASE_URL
  const url = `${home}?k=${state.code}`
  return (
    <div className="lobby">
      <Qr text={url} />
      <div className="lobby-tekst">
        <h1>Weerwolven</h1>
        <p className="uitnodiging">Scan de code met je telefoon, of ga naar <b>{home.replace(/^https?:\/\//, '').replace(/\/$/, '')}</b> en vul in:</p>
        <p className="kamercode">{state.code}</p>
        <p className="lobby-status">
          {!ui.online ? 'Verbinding maken…' : !n ? 'Het dorp is nog leeg.' : problem ? `${problem}.` : `${n} spelers. ${host ? `${host.name} kan beginnen op de telefoon.` : ''}`}
        </p>
        {n > 0 && !problem && <p className="lobby-rollen">In dit spel: {lineup.join(', ')}{Object.values(state.settings.roles).reduce((a, b) => a + b, 0) < n ? ' en burgers' : ''}.</p>}
      </div>
    </div>
  )
}

function Finale({ state }) {
  const rounds = storyOf(state.log)
  return (
    <div className="finale">
      <h1>{WINNERS[state.winner]}</h1>
      {state.awards.length > 0 && <ul className="eretitels">{state.awards.map((a) => <li key={a.titel}><b>{(state.players.find((p) => p.id === a.id) || {}).name}</b><span>{a.titel}</span><small>{a.reden}</small></li>)}</ul>}
      <div className={`verloop ${state.log.length > 18 ? 'lang' : ''}`}>{rounds.map((r, i) => <section key={i}><h2>{r.key}</h2>{r.items.map((t, j) => <p key={j}>{t}</p>)}</section>)}</div>
    </div>
  )
}

// What the explanation at the start shows while the narrator talks.
const INTRO = { uitlegDorp: ['burger', 'weerwolf', 'burger'], uitlegNacht: ['ziener', 'heks', 'beschermer'], uitlegDag: ['jager', 'gek', 'meisje'], uitlegWinst: ['burger', 'weerwolf'] }

function Stage({ state, ui }) {
  const q = state.step
  const text = ui.line ? lineText(ui.line) : ''
  const left = q && q.deadline ? q.deadline - io.now() : state.paused && q && q.left
  const dead = ui.scene === 'dood' && ui.name && state.players.find((p) => p.id === q.who[0])
  const showRole = dead && state.settings.onthul && ui.line.startsWith('was.')
  const nameOf = (id) => (state.players.find((p) => p.id === id) || {}).name
  const voter = q && q.reveal && ui.revealed > 0 && q.reveal[ui.revealed - 1]
  if (voter) {
    const target = state.lastVote.votes[voter]
    return (
      <div className="toneel"><p className="ronde">Dag {state.round}</p>
        <div className="spraak" key={voter}><p className="verteller">{nameOf(voter)} stemt op</p><p className={`wie ${target === 'blanco' ? 'niemand' : ''}`}>{target === 'blanco' ? 'niemand' : nameOf(target)}</p></div>
      </div>
    )
  }
  const showClock = !state.night && left > 0 && ['overleg', 'stem', 'verkiezing', 'beslis', 'kaart'].includes(q.kind)
  return (
    <div className={`toneel ${text.length > 110 ? 'lang' : ''}`}>
      <p className="ronde">{state.round ? `${state.night ? 'Nacht' : 'Dag'} ${state.round}` : 'Het begin'}</p>
      {showClock ? (
        <div className="klok">
          <p className="tijd">{mmss(left)}</p>
          <p className="klok-tekst">{{ overleg: 'Wie is de wolf? Wijs aan op je telefoon', stem: q.tied ? 'Stem opnieuw' : 'Stem op je telefoon', verkiezing: 'Kies een burgemeester', beslis: 'De burgemeester beslist', kaart: 'Bekijk je tegel op je telefoon' }[q.kind]}</p>
        </div>
      ) : (
        <div className={`spraak ${dead ? 'met-tegel' : ''}`} key={ui.line + (dead ? 'd' : '')}>
          {INTRO[ui.scene] && <div className="uitleg-tegels">{INTRO[ui.scene].map((r, i) => <Tile key={i} name={r} />)}</div>}
          {dead && <Tile key={showRole ? 'r' : 'l'} name={showRole ? dead.role : 'leeg'} className={showRole ? 'omgedraaid' : ''} />}
          <div>
            {!(dead && showRole) && <p className="verteller">{text}</p>}
            {ui.name && <p className="wie">{ui.name}</p>}
            {showRole && <p className="verteller">{text}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

/** Arrow keys on a TV remote walk through the buttons. */
function useRemote() {
  useEffect(() => {
    const key = (e) => {
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]
      if (!d) return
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

export default function Tv({ onBack }) {
  const [saved] = useState(savedGame)
  const [snap, setSnap] = useState(null)
  const [net, setNet] = useState(null)
  const [sure, setSure] = useState(false)
  const session = useRef(null)
  useRemote()
  useEffect(() => { netConfig().then(setNet) }, [])
  useEffect(() => () => { if (session.current) session.current.close() }, [])

  // Sound needs a button press, so every session starts with one.
  const begin = (from) => {
    if (from === null && saved) localStorage.removeItem('weerwolven-tv')
    session.current = createSession({ connect, saved: from, onChange: ({ state, ui }) => setSnap({ state, ui }) })
    keepAwake()
    if (from) session.current.wakeSound()
  }
  const act = (a, extra) => session.current.send({ t: 'tv', a, ...extra })

  if (net && net.kind === 'geen') return (
    <main className="poort"><h1>Nog niet verbonden</h1><p>Vul de Supabase-gegevens in, of start het spel met <b>npm run feest</b> om op je eigen wifi te spelen. In README.md staat hoe.</p><button onClick={onBack}>Terug</button></main>
  )

  if (!snap) return (
    <main className="poort">
      <Tile name="weerwolf" />
      <h1>Weerwolven</h1>
      <p>Zet het geluid van de tv aan. De verteller leidt jullie door de nacht.</p>
      <div className="knoppen">
        {saved && <button autoFocus onClick={() => begin(saved)}>Verder met {saved.state.code}</button>}
        <button autoFocus={!saved} className={saved ? 'stil' : ''} disabled={!net} onClick={() => begin(null)}>{saved ? 'Nieuw dorp' : 'Open het dorp'}</button>
      </div>
      <button className="link" onClick={onBack}>Dit is een telefoon</button>
    </main>
  )

  const { state, ui } = snap
  const look = state.phase === 'lobby' ? 'schemer' : ui.scene === 'uitlegNacht' ? 'nacht' : ui.scene === 'uitlegDag' ? 'dag' : state.phase === 'over' ? (state.winner === 'dorp' || state.winner === 'geliefden' ? 'dag' : 'nacht') : state.night ? 'nacht' : state.round ? 'dag' : 'schemer'
  return (
    <main className={`tv ${look} fase-${state.phase} ${ui.scene === 'wolven' || (state.phase === 'over' && state.winner === 'wolven') ? 'wolf-wakker' : ''}`} data-stap={state.step ? state.step.kind || state.step.scene : ''}>
      <Village state={state} ui={ui} />
      {state.phase === 'lobby' && net && <Lobby state={state} base={net.base} ui={ui} />}
      {state.phase === 'game' && <Stage state={state} ui={ui} />}
      {state.phase === 'over' && <Finale state={state} />}
      {state.paused && <div className="pauze"><p>Pauze</p></div>}
      {!ui.online && state.phase !== 'lobby' && <p className="storing">Geen verbinding met de telefoons. Even geduld…</p>}
      <nav className="tv-knoppen">
        {state.phase === 'game' && <button onClick={() => act('pauze', { on: !state.paused })}>{state.paused ? 'Verder' : 'Pauze'}</button>}
        {state.phase === 'over' && <button onClick={() => act('lobby')}>Nog een keer</button>}
        <button onClick={() => { const r = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (r.requestFullscreen) r.requestFullscreen().catch(() => {}) }}>Volledig scherm</button>
        <button onBlur={() => setSure(false)} onClick={() => { if (!sure) return setSure(true); session.current.close(true); session.current = null; window.location.reload() }}>{sure ? 'Zeker weten?' : 'Dorp sluiten'}</button>
      </nav>
    </main>
  )
}
