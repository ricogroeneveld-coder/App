import { useEffect, useState } from 'react'
import { ROLES, SPECIALS } from '../shared/roles.js'

const Choice = ({ label, value, options, onPick }) => (
  <fieldset className="keuze"><legend>{label}</legend>
    <div>{options.map(([v, t]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{t}</button>)}</div>
  </fieldset>
)
/** Shows a tap at once; the TV's answer follows a moment later and wins. */
function Check({ label, hint, on, onChange }) {
  const [shown, setShown] = useState(on)
  useEffect(() => setShown(on), [on])
  return <label className="vink"><input type="checkbox" checked={shown} onChange={(e) => { setShown(e.target.checked); onChange(e.target.checked) }} /><span>{label}<small>{hint}</small></span></label>
}

export function HostSettings({ v, act }) {
  const s = v.settings
  const h = (a, extra) => act({ t: 'host', a, ...extra })
  const zet = (key) => (value) => h('zet', { key, value })
  return (
    <div className="instellingen">
      <button className="vast" disabled={!!v.problem} onClick={() => h('start')}>{v.problem || 'Begin het spel'}</button>
      {v.players.length < 20 && <button className="stil" onClick={() => h('bot')}>Oefenspeler toevoegen</button>}
      <details>
        <summary>Rollen en regels</summary>
        <div className="teller"><span>Weerwolven</span>
          <button type="button" aria-label="Minder weerwolven" onClick={() => h('rol', { role: 'weerwolf', n: s.roles.weerwolf - 1 })}>−</button><b>{s.roles.weerwolf}</b>
          <button type="button" aria-label="Meer weerwolven" onClick={() => h('rol', { role: 'weerwolf', n: s.roles.weerwolf + 1 })}>+</button></div>
        {SPECIALS.map((r) => <Check key={r} label={ROLES[r].naam} hint={ROLES[r].kort} on={!!s.roles[r]} onChange={(on) => h('rol', { role: r, n: on ? 1 : 0 })} />)}
        {!s.auto && <button className="stil" onClick={() => h('auto')}>Kies de rollen voor mij</button>}
        <Check label="Uitleg vooraf" hint="De verteller legt het spel uit, één keer per avond." on={s.uitleg} onChange={zet('uitleg')} />
        <Check label="Burgemeester" hint="De stem van de burgemeester telt dubbel." on={s.burgemeester} onChange={zet('burgemeester')} />
        <Check label="Rollen tonen bij de dood" hint="Uit is moeilijker: niemand hoort wie er dood is." on={s.onthul} onChange={zet('onthul')} />
        <Choice label="Tijd om te overleggen" value={s.praat} options={[[60, '1 min'], [120, '2'], [180, '3'], [300, '5'], [420, '7']]} onPick={zet('praat')} />
        <Choice label="Tijd om te stemmen" value={s.stem} options={[[30, '30 sec'], [60, '60'], [90, '90']]} onPick={zet('stem')} />
        <Choice label="Tijd per rol in de nacht" value={s.nacht} options={[[30, '30 sec'], [45, '45'], [60, '60'], [90, '90']]} onPick={zet('nacht')} />
      </details>
    </div>
  )
}

export function HostSheet({ v, act, onClose }) {
  const [sure, setSure] = useState(null)
  const h = (a, extra) => act({ t: 'host', a, ...extra })
  const twice = (key, fn) => () => { if (sure === key) { fn(); onClose() } else setSure(key) }
  return (
    <div className="vel" role="dialog" aria-label="Spelleider" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div>
        <h2>Spelleider</h2>
        <button onClick={() => { h('pauze', { on: !v.paused }); onClose() }}>{v.paused ? 'Ga verder' : 'Pauze'}</button>
        {v.hostStep && v.hostStep.kind === 'overleg' && <button className="stil" onClick={() => h('tijd')}>Eén minuut langer overleggen</button>}
        <button className="stil" disabled={v.paused} onClick={twice('verder', () => h('verder', { step: v.hostStep && v.hostStep.id }))}>{sure === 'verder' ? 'Zeker weten? Tik nog een keer' : 'Sla dit onderdeel over'}</button>
        <button className="stil" onClick={twice('stop', () => h('lobby'))}>{sure === 'stop' ? 'Zeker weten? Tik nog een keer' : 'Stop dit spel'}</button>
        <h2>Moet er iemand weg?</h2>
        <p className="zacht">Het huis van die speler gaat bij de volgende ochtend of avond dicht.</p>
        <div className="namen">{v.players.filter((p) => p.alive && p.id !== v.me.id).map((p) => <button key={p.id} className="naamknop" onClick={twice(p.id, () => h('weg', { who: p.id }))}>{sure === p.id ? 'Zeker weten?' : p.name}</button>)}</div>
        <button className="link" onClick={onClose}>Sluiten</button>
      </div>
    </div>
  )
}
