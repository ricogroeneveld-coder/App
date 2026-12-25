import { useEffect, useState } from 'react'
import { ROLES } from '../shared/roles.js'
import { Tile } from '../art/Tile.jsx'

function Clock({ deadline, offset }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [])
  if (!deadline) return null
  const s = Math.max(0, Math.ceil((deadline - Date.now() - offset) / 1000))
  return <span className={`tel-klok ${s <= 10 ? 'haast' : ''}`}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>
}

const nameOf = (v, id) => (v.players.find((p) => p.id === id) || {}).name || '?'

/** A list of names to point at. `badge` adds a small note to a name. */
function Names({ v, ids, chosen, onPick, badge = () => null, disabled }) {
  return (
    <div className="namen">
      {v.players.filter((p) => ids.includes(p.id)).map((p) => (
        <button key={p.id} type="button" className="naamknop" aria-pressed={chosen.includes(p.id)} disabled={disabled} onClick={() => onPick(p.id)}>
          {p.name}{p.id === v.me.id && <small> (jij)</small>}{badge(p.id)}
        </button>
      ))}
    </div>
  )
}

const SIMPLE = {
  beschermer: ['Wie bescherm je vannacht?', 'Bescherm'],
  verkiezing: ['Wie wordt burgemeester?', 'Stem op'],
  beslis: ['Jij beslist. Wie wordt opgehangen?', 'Hang'],
  jager: ['Op wie schiet je?', 'Schiet op'],
  opvolger: ['Wie volgt jou op als burgemeester?', 'Benoem'],
}

export function Ask({ v, offset, act }) {
  const q = v.ask
  const [pick, setPick] = useState(q.mine && typeof q.mine.target === 'string' ? q.mine.target : null)
  const [pair, setPair] = useState([])
  const [witch, setWitch] = useState({ red: false, gif: null })
  const [seen, setSeen] = useState(false)
  const [change, setChange] = useState(false)
  const send = (value) => act({ t: 'input', step: q.step, value })
  const done = q.mine && q.mine.done
  const clock = <Clock deadline={q.deadline} offset={offset} />
  const head = (title, text) => <div className="vraag"><h1>{title}</h1>{clock}{text && <p>{text}</p>}</div>
  const sent = (text) => <section className="rust">{clock}<h1>Gedaan</h1><p>{text}</p></section>

  switch (q.kind) {
    case 'kaart': return <Card v={v} done={done} onDone={() => send({ done: true })} clock={clock} />

    case 'geliefden': {
      const lover = v.lover && nameOf(v, v.lover)
      if (done) return sent('Sluit je ogen weer.')
      return (
        <section>
          {head('Ben je verliefd?', 'Kijk alleen op je eigen scherm.')}
          {seen ? <div className="onthulling"><Tile name={lover ? 'hart' : 'leeg'} /><h2>{lover ? `Op ${lover}` : 'Nee, vannacht niet'}</h2><p>{lover ? 'Sterft één van jullie, dan sterft de ander ook.' : 'Er zijn wel twee anderen verliefd.'}</p></div>
            : <div className="onthulling"><Tile name="leeg" /><h2>&nbsp;</h2><p>&nbsp;</p></div>}
          <button className="vast" onClick={() => (seen ? send({ done: true }) : setSeen(true))}>{seen ? 'Gezien' : 'Kijken'}</button>
        </section>
      )
    }

    case 'cupido':
      if (done) return sent('Ga weer slapen.')
      return (
        <section>
          {head('Wie worden verliefd?', 'Kies twee spelers. Jezelf mag ook.')}
          <Names v={v} ids={q.targets} chosen={pair} onPick={(id) => setPair((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)))} />
          <button className="vast" disabled={pair.length < 2} onClick={() => send({ target: pair })}>{pair.length === 2 ? `${nameOf(v, pair[0])} en ${nameOf(v, pair[1])}` : 'Kies er twee'}</button>
        </section>
      )

    case 'ziener':
      if (done) return sent('Ga weer slapen.')
      if (q.mine) return (
        <section>
          {head(nameOf(v, q.mine.target))}
          <div className="onthulling"><Tile name={q.seen} /><h2>{ROLES[q.seen].naam}</h2><p>{q.seen === 'weerwolf' ? 'Een wolf. Onthoud dit goed.' : 'Hoort bij het dorp.'}</p></div>
          <button className="vast" onClick={() => send({ done: true })}>Gezien</button>
        </section>
      )
      return (
        <section>
          {head('Wie wil je bekijken?')}
          <Names v={v} ids={q.targets} chosen={[pick]} onPick={setPick} />
          <button className="vast" disabled={!pick} onClick={() => send({ target: pick })}>{pick ? `Bekijk ${nameOf(v, pick)}` : 'Kies iemand'}</button>
        </section>
      )

    case 'wolven': {
      const mine = pick
      const agree = q.pack.every((w) => w.target === mine)
      return (
        <section>
          {head('Wie is de prooi?', q.pack.length ? 'Kies allemaal dezelfde, en bevestig.' : null)}
          {q.caught && <p className="melding">Er gluurt iemand! Het meisje is {q.caught.map((id) => nameOf(v, id)).join(', ').replace(/, ([^,]*)$/, ' of $1')}.</p>}
          <Names v={v} ids={q.targets} chosen={[mine]} onPick={(id) => { setPick(id); send({ target: id, done: false }) }}
            badge={(id) => { const w = q.pack.filter((x) => x.target === id); return w.length ? <small className="wolfstem">{w.map((x) => nameOf(v, x.id)).join(', ')}</small> : null }} />
          <button className="vast bloed" disabled={!mine || (done && q.mine.target === mine)} onClick={() => send({ target: mine, done: true })}>
            {!mine ? 'Kies iemand' : done && q.mine.target === mine ? (agree ? 'Even wachten…' : 'Wacht op de andere wolven') : `Verslind ${nameOf(v, mine)}`}
          </button>
        </section>
      )
    }

    case 'meisje':
      return (
        <section>
          {head('De wolven zijn wakker', 'Durf je te gluren? Soms horen ze je.')}
          {q.seen ? <div className="onthulling"><Tile name="meisje" /><h2>{q.seen.map((id) => nameOf(v, id)).join(', ').replace(/, ([^,]*)$/, ' of $1')}</h2><p>Precies één van deze drie is een wolf.{q.caught ? ' Maar ze hebben je gehoord!' : ''}</p></div>
            : <button className="vast" onClick={() => act({ t: 'gluur', step: q.step })}>Gluren</button>}
          {!q.seen && <p className="zacht">Doe je niets, houd dan je ogen dicht.</p>}
        </section>
      )

    case 'heks': {
      if (done) return sent('Ga weer slapen.')
      const { red, gif } = witch
      return (
        <section>
          {head(q.attack ? `De wolven vielen ${q.attack === v.me.id ? 'jou' : nameOf(v, q.attack)} aan` : 'Niemand is aangevallen')}
          <h2>Genezend drankje</h2>
          {q.potions.red ? (q.attack ? <button type="button" className="naamknop breed" aria-pressed={red} onClick={() => setWitch({ red: !red, gif })}>Red {q.attack === v.me.id ? 'jezelf' : nameOf(v, q.attack)}</button> : <p className="zacht">Niet nodig vannacht.</p>) : <p className="zacht">Al gebruikt.</p>}
          <h2>Gif</h2>
          {q.potions.gif ? <Names v={v} ids={q.targets} chosen={[gif]} onPick={(id) => setWitch({ red, gif: gif === id ? null : id })} /> : <p className="zacht">Al gebruikt.</p>}
          <button className="vast" onClick={() => send({ red, gif })}>{red && gif ? `Red, en vergiftig ${nameOf(v, gif)}` : red ? 'Gebruik het drankje' : gif ? `Vergiftig ${nameOf(v, gif)}` : 'Doe niets'}</button>
        </section>
      )
    }

    case 'overleg': {
      const people = v.players.filter((p) => p.alive && !p.bot).length
      return (
        <section>
          {head('Wie is de wolf?', 'Praat met elkaar. Tik op je verdachte: dat ziet iedereen op de tv.')}
          <Names v={v} ids={q.targets} chosen={[pick]} onPick={(id) => { const target = id === pick ? null : id; setPick(target); send({ done: !!done, target }) }} />
          {q.lastVote && <details className="stemlijst"><summary>Wie stemde de vorige keer op wie?</summary>{Object.keys(q.lastVote).map((id) => <p key={id}>{nameOf(v, id)} stemde op {q.lastVote[id] === 'blanco' ? 'niemand' : nameOf(v, q.lastVote[id])}</p>)}</details>}
          <p className="zacht">{q.ready} van {people} willen stemmen. Bij meer dan de helft begint het.</p>
          <button className={`vast ${done ? 'stil' : ''}`} onClick={() => send({ done: !done, target: pick })}>{done ? 'Toch nog praten' : 'Ik wil stemmen'}</button>
        </section>
      )
    }

    case 'stem':
      if (done && !change) return (
        <section className="rust">{clock}<h1>{q.mine.target === 'blanco' ? 'Je stemt op niemand' : `Je stemt op ${nameOf(v, q.mine.target)}`}</h1><p>De uitslag komt als iedereen heeft gestemd.</p><button className="stil" onClick={() => setChange(true)}>Verander je stem</button></section>
      )
      return (
        <section>
          {head(q.tied ? 'Stem opnieuw' : 'Wie moet er hangen?', v.mayor === v.me.id ? 'Jouw stem telt dubbel.' : null)}
          <Names v={v} ids={q.targets} chosen={[pick]} onPick={setPick} />
          <button type="button" className="naamknop breed niemand" aria-pressed={pick === 'blanco'} onClick={() => setPick('blanco')}>Niemand</button>
          <button className="vast" disabled={!pick} onClick={() => { send({ target: pick }); setChange(false) }}>{!pick ? 'Kies iemand' : pick === 'blanco' ? 'Stem op niemand' : `Stem op ${nameOf(v, pick)}`}</button>
        </section>
      )

    default: {
      const [title, verb] = SIMPLE[q.kind]
      if (done) return sent(v.night ? 'Ga weer slapen.' : 'Kijk naar de tv.')
      return (
        <section>
          {head(title, q.kind === 'beschermer' && q.last ? `${q.last === v.me.id ? 'Jezelf' : nameOf(v, q.last)} mag niet twee nachten achter elkaar.` : null)}
          <Names v={v} ids={q.targets} chosen={[pick]} onPick={setPick} />
          <button className="vast" disabled={!pick} onClick={() => send({ target: pick })}>{pick ? `${verb} ${pick === v.me.id ? 'jezelf' : nameOf(v, pick)}` : 'Kies iemand'}</button>
        </section>
      )
    }
  }
}

/** The start of the game: a face-down tile you turn over by holding it. */
function Card({ v, done, onDone, clock }) {
  const [open, setOpen] = useState(false)
  const [once, setOnce] = useState(false)
  const role = ROLES[v.me.role]
  const mates = v.me.role === 'weerwolf' ? v.players.filter((p) => p.role === 'weerwolf' && p.id !== v.me.id).map((p) => p.name) : []
  const show = () => { setOpen(true); setOnce(true) }
  const hide = () => setOpen(false)
  return (
    <section className="kaart">
      {clock}
      <button type="button" className={`omslag ${open ? 'open' : ''}`} aria-label="Houd vast om je tegel te zien" onPointerDown={show} onPointerUp={hide} onPointerLeave={hide} onPointerCancel={hide} onContextMenu={(e) => e.preventDefault()}>
        <Tile key={open ? 'o' : 'd'} name={open ? v.me.role : 'leeg'} label={open ? role.naam : 'Omgekeerde tegel'} className={open ? 'omgedraaid' : ''} />
      </button>
      <div className="kaart-tekst">
        {open ? <><h1>{role.naam}</h1><p>{role.uitleg}</p>{mates.length > 0 && <p>De andere wolven: <b>{mates.join(', ')}</b></p>}</>
          : <><h1>{once ? 'Weet je genoeg?' : 'Houd de tegel vast'}</h1><p>{once ? 'Je kunt je tegel overdag altijd nog een keer bekijken.' : 'Zorg dat niemand meekijkt.'}</p></>}
      </div>
      <button className="vast" disabled={!once || done} onClick={onDone}>{done ? 'Wacht op de anderen' : 'Ik weet wie ik ben'}</button>
    </section>
  )
}
