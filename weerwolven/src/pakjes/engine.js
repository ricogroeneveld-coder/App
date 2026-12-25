// The rules of De Pakjesroof, without any screen or sound. The real presents
// lie on the floor; the TV only keeps count of who has how many.
//
// `state.queue` holds what is still to come and `state.step` what is on now:
//   { t: 'zeg' }   the narrator talks; goes on when somebody taps 'Verder'
//   { t: 'vraag' } waits for one of `opties`; `wie` is the player it is for
//   { t: 'worp' }  dice are rolling; goes on when somebody taps 'Verder'
//   { t: 'doe' }   runs a function from DO at once
import { LINES, ANTWOORDEN, GEIN, STER } from './lines.js'

export const io = { rnd: Math.random }
const dice = () => 1 + Math.floor(io.rnd() * 6)
const pick = (a) => a[Math.floor(io.rnd() * a.length)]

export const WORPEN = {
  2: ['Zwarte sneeuw', 'geef weg aan wie het minst heeft'],
  3: ['Gouden strik', 'niemand mag aan jouw pakjes komen'],
  4: ['Naar links', 'iedereen schuift er één door'],
  5: ['Ruilen', 'jij kiest met wie en wat'],
  6: ['Uitpakken', 'maak er één open'],
  7: ['Roven', 'pak er één af'],
  8: ['Weggeven', 'aan wie jij wilt'],
  9: ['Duel', 'de hoogste worp wint'],
  10: ['Naar rechts', 'iedereen schuift er één door'],
  11: ['Kerstopdracht', 'gelukt is roven'],
  12: ['Sneeuwstorm', 'alles schuift door naar links'],
}

export function createGame(names = ['Anna', 'Bram', 'Eva', 'Daan', 'Sofie']) {
  return { fase: 'start', namen: names, per: 3, minuten: 38, eerlijk: true, spelers: [], berg: 0, ronde: 0, beurt: -1, links: 0, duur: 0, gewaarschuwd: 0, pauze: false, queue: [], step: null, nr: 0, taken: [], vragen: [], gein: [], ster: [], sterren: [], sinds: 0, post: 0, extra: false, gezegd: {}, prijzen: [] }
}

const get = (s, id) => s.spelers.find((p) => p.id === id)
const others = (s, p) => s.spelers.filter((x) => x !== p)
const robbable = (s, p) => others(s, p).filter((x) => x.n > 0 && !x.strik)
const poorest = (s, p) => { const min = Math.min(...others(s, p).map((x) => x.n)); return others(s, p).filter((x) => x.n === min) }

/** A line key becomes a recorded variant, not the same one twice in a row. */
function ref(s, key) {
  const n = LINES[key].length
  let i = Math.floor(io.rnd() * n)
  if (n > 1 && i === s.gezegd[key]) i = (i + 1) % n
  s.gezegd[key] = i
  return `${key}.${i}`
}
const L = (s, keys) => [].concat(keys).map((k) => (k.startsWith('naam:') || /\.\d+$/.test(k) ? k : ref(s, `pakjes.${k}`)))
const zeg = (s, lines, more) => ({ t: 'zeg', lines: L(s, lines), ...more })
const vraag = (s, lines, more) => ({ t: 'vraag', lines: L(s, lines), ...more })
const doe = (f, args = {}) => ({ t: 'doe', f, args })
const KLAAR = [{ v: 'klaar', label: 'Klaar' }]
const people = (list) => list.map((p) => ({ v: p.id, label: p.naam }))
const first = (s, ...items) => { s.queue.unshift(...items) }
const packs = (n) => (n === 1 ? 'één pakje' : `${n} pakjes`)

function move(s, from, to, n = 1, why) {
  const k = Math.min(n, from.n)
  from.n -= k
  to.n += k
  if (why === 'roof') { to.roof += k; from.kwijt += k }
  if (why === 'geef') from.gul += k
}
/** A question or task that has not come by yet. */
function fresh(used, n) {
  if (used.length >= n) used.length = 0
  const i = pick(Array.from({ length: n }, (_, x) => x).filter((x) => !used.includes(x)))
  used.push(i)
  return i
}
function shift(s, dir, all) {
  const give = s.spelers.map((p) => (all ? p.n : Math.min(1, p.n)))
  const N = s.spelers.length
  s.spelers.forEach((p, i) => { p.n += give[(i - dir + N) % N] - give[i] })
}

const nothing = (s) => first(s, zeg(s, 'leeg', { titel: 'Niets te halen' }))

/** What each total of two dice does, for player p. */
const WORP = {
  2: (s, p) => (p.n ? first(s, doe('arm', { id: p.id, lijn: 'sneeuw' })) : nothing(s)),
  3(s, p) { p.strik = true; first(s, zeg(s, 'strik', { titel: `${p.naam} is veilig`, tekst: 'Tot je volgende beurt mag niemand van je roven, met je ruilen of je uitdagen.' })) },
  4(s) { shift(s, 1); first(s, vraag(s, 'links', { titel: 'Eén pakje naar links', tekst: 'Je kiest zelf welk pakje je doorgeeft.', opties: KLAAR })) },
  10(s) { shift(s, -1); first(s, vraag(s, 'rechts', { titel: 'Eén pakje naar rechts', tekst: 'Je kiest zelf welk pakje je doorgeeft.', opties: KLAAR })) },
  5(s, p) {
    const to = robbable(s, p)
    if (!p.n || !to.length) return nothing(s)
    first(s, vraag(s, 'ruil', { wie: p.id, titel: 'Met wie ruil je?', opties: people(to), dan: 'geruild' }))
  },
  6: (s, p) => (p.n ? first(s, vraag(s, 'uitpakken', { wie: p.id, titel: 'Maak één pakje open', tekst: 'Is alles van jou al open? Dan heb je mazzel, of pech.', opties: KLAAR })) : nothing(s)),
  7: (s, p) => (robbable(s, p).length ? first(s, vraag(s, 'roof', { wie: p.id, titel: 'Van wie roof je?', opties: people(robbable(s, p)), dan: 'roof' })) : nothing(s)),
  8: (s, p) => (p.n ? first(s, vraag(s, 'geef', { wie: p.id, titel: 'Aan wie geef je een pakje?', tekst: 'Je kiest zelf welk pakje.', opties: people(others(s, p)), dan: 'geef' })) : nothing(s)),
  9(s, p) {
    const to = others(s, p).filter((x) => !x.strik && (x.n || p.n))
    if (!to.length) return nothing(s)
    first(s, vraag(s, 'duel', { wie: p.id, titel: 'Wie daag je uit?', opties: people(to), dan: 'duel' }))
  },
  11(s, p) {
    const i = fresh(s.taken, LINES['pakjes.taak'].length)
    first(s, vraag(s, ['opdracht', `pakjes.taak.${i}`], { wie: p.id, titel: `Opdracht voor ${p.naam}`, taak: i, opties: [{ v: 'ja', label: 'Gelukt' }, { v: 'nee', label: 'Niet gelukt' }], dan: 'taak' }))
  },
  12(s) { shift(s, 1, true); first(s, vraag(s, 'storm', { titel: 'Sneeuwstorm', tekst: 'Al je pakjes gaan naar de speler links van je.', opties: KLAAR })) },
}

/** Robbing and swapping, once nobody stops it. */
const NU = {
  ruil(s, id, v) { get(s, id).ruil += 1; first(s, vraag(s, [], { wie: id, titel: `${get(s, id).naam} ruilt met ${get(s, v).naam}`, tekst: `${get(s, id).naam} kiest beide pakjes.`, opties: KLAAR })) },
  roof(s, id, v) { move(s, get(s, v), get(s, id), 1, 'roof'); first(s, vraag(s, [], { wie: id, titel: `${get(s, id).naam} rooft van ${get(s, v).naam}`, tekst: 'Kies een pakje uit. Tegenstribbelen mag, weigeren niet.', opties: KLAAR })) },
}
function weerbaar(s, id, v, soort) {
  const p = get(s, v), door = get(s, id)
  if (!p.kaart) return NU[soort](s, id, v)
  first(s, vraag(s, [`naam:${v}`, 'neekaart'], { wie: v, titel: soort === 'roof' ? `${door.naam} wil roven van ${p.naam}` : `${door.naam} wil ruilen met ${p.naam}`, tekst: `${p.naam}, je mag één keer per spel weigeren.`, opties: [{ v: 'ja', label: 'Vooruit dan maar' }, { v: 'nee', label: 'Nee! Kaart inzetten' }], dan: 'verweer', mee: { door: id, soort } }))
}

/** Something for everybody, every few turns of the raid. */
const POST = {
  quiz(s) { const i = fresh(s.vragen, ANTWOORDEN.length); return [vraag(s, ['quiz', `pakjes.vraag.${i}`], { titel: 'Kerstvraag', tekst: LINES['pakjes.vraag'][i], groot: true, opties: [{ v: 'toon', label: 'Laat het antwoord zien' }], dan: 'quiz', mee: { i } })] },
  muziek: (s) => [zeg(s, 'muziekdoos', { titel: 'De muziekdoos', tekst: 'Allemaal één pakje in je hand. Druk op Verder en geef door, naar links.', scene: 'uitleg' }), zeg(s, 'muziekstop', { titel: 'Stop!', tekst: 'Wat je nu vasthoudt, is van jou.', scene: 'dans', duur: 9000 + io.rnd() * 12000 })],
  gein(s) {
    const i = fresh(s.gein, GEIN.length)
    return [vraag(s, `pakjes.gein.${i}`, { titel: GEIN[i][0], tekst: LINES['pakjes.gein'][i], groot: true, opties: KLAAR, ...(GEIN[i][1] && { dan: 'gein', mee: { i } }) })]
  },
  ster(s) {
    const i = fresh(s.ster, STER.length), p = s.spelers[fresh(s.sterren, s.spelers.length)] // everybody gets a turn on stage
    return [vraag(s, [`naam:${p.id}`, `pakjes.ster.${i}`], { wie: p.id, titel: `${p.naam}: ${STER[i][0]}`, tekst: LINES['pakjes.ster'][i], groot: true, opties: KLAAR, dan: 'ster', mee: { i } })]
  },
  foto: (s) => [vraag(s, 'foto', { titel: 'Kerstfoto', tekst: 'Pak de polaroidcamera en kruip dicht bij elkaar. Truien in beeld!', opties: KLAAR })],
  proost: (s) => [vraag(s, 'proost', { titel: 'Proost!', tekst: 'Kijk elkaar wel even aan.', opties: KLAAR })],
}
const ORDE = ['quiz', 'ster', 'gein', 'foto', 'ster', 'muziek', 'proost', 'gein', 'ster', 'quiz', 'gein', 'ster']

/** What happens after a choice; `id` is the player, `v` the answer. */
const DAN = {
  gooi(s, id) {
    const ogen = s.ronde === 1 ? [dice()] : [dice(), dice()]
    first(s, { t: 'worp', wie: id, ogen }, doe('worp', { id, ogen }))
  },
  gul(s, id, v) {
    s.berg -= 1
    get(s, v).n += 1
    first(s, vraag(s, [], { titel: `${get(s, v).naam} krijgt een pakje`, tekst: 'Pak er één van de berg. Niet je eigen pakje.', wie: v, opties: KLAAR }))
  },
  /** Robbing and swapping can be refused once, with the no-card. */
  geruild: (s, id, v) => weerbaar(s, id, v, 'ruil'),
  roof: (s, id, v) => weerbaar(s, id, v, 'roof'),
  verweer(s, id, v, { door, soort }) {
    if (v === 'ja') return NU[soort](s, door, id)
    get(s, id).kaart = false
    first(s, zeg(s, 'geblokt', { titel: `${get(s, id).naam} zegt nee!`, tekst: 'De nee-kaart is nu op.' }))
  },
  quiz(s, _, v, { i }) {
    first(s, vraag(s, [], { titel: ANTWOORDEN[i], tekst: 'Wie riep het als eerste?', opties: [...people(s.spelers), { v: 'niemand', label: 'Niemand' }], dan: 'quizwin' }))
  },
  gein(s, _, v, { i }) {
    const [titel, wie, vraagWie] = GEIN[i]
    first(s, vraag(s, [], { titel: vraagWie, tekst: titel, opties: [...people(s.spelers), { v: 'niemand', label: 'Niemand' }], dan: wie === 'winnaar' ? 'quizwin' : 'laatste' }))
  },
  ster(s, id, v, { i }) {
    const p = get(s, id)
    first(s, STER[i][1] === 'raden'
      ? vraag(s, [], { titel: 'Wie raadde het?', tekst: `Dan krijgt ${p.naam} de gouden strik.`, opties: [...people(s.spelers.filter((x) => x.id !== id)), { v: 'niemand', label: 'Niemand' }], dan: 'geraden', mee: { id } })
      : vraag(s, [], { titel: `Applaus voor ${p.naam}?`, tekst: 'De groep beslist.', opties: [{ v: 'ja', label: 'Ja, prachtig!' }, { v: 'nee', label: 'Nee, boe!' }], dan: 'applaus', mee: { id } }))
  },
  geraden(s, _, v, { id }) {
    if (v === 'niemand') return
    const p = get(s, v)
    get(s, id).strik = true
    if (!robbable(s, p).length) return nothing(s)
    first(s, vraag(s, [`naam:${v}`, 'raak'], { wie: v, titel: `${p.naam}, van wie roof je?`, opties: people(robbable(s, p)), dan: 'roof' }))
  },
  applaus(s, _, v, { id }) { if (v === 'ja') DAN.quizwin(s, _, id) },
  laatste(s, _, v) {
    if (v === 'niemand') return
    return get(s, v).n ? first(s, doe('arm', { id: v, lijn: 'mislukt' })) : nothing(s)
  },
  quizwin(s, _, v) {
    if (v === 'niemand') return
    const p = get(s, v)
    if (!robbable(s, p).length) return nothing(s)
    first(s, vraag(s, [`naam:${v}`, 'quizwin'], { wie: v, titel: `${p.naam}, van wie roof je?`, opties: people(robbable(s, p)), dan: 'roof' }))
  },
  geef(s, id, v) { move(s, get(s, id), get(s, v), 1, 'geef'); first(s, vraag(s, [], { wie: id, titel: `${get(s, id).naam} geeft aan ${get(s, v).naam}`, opties: KLAAR })) },
  duel(s, id, v) { first(s, zeg(s, 'duelgooi', { titel: `${get(s, id).naam} tegen ${get(s, v).naam}` }), doe('duel', { a: id, b: v })) },
  taak(s, id, v) {
    const p = get(s, id)
    if (v === 'nee') return p.n ? first(s, doe('arm', { id, lijn: 'mislukt' })) : nothing(s)
    const to = robbable(s, p)
    if (!to.length) return nothing(s)
    first(s, vraag(s, 'gelukt', { wie: id, titel: 'Van wie roof je?', opties: people(to), dan: 'roof' }))
  },
  kans(s, id, v) {
    if (v === 'houd') return
    get(s, id).ruil += 1
    first(s, vraag(s, 'kansruil', { wie: id, titel: `${get(s, id).naam} ruilt met ${get(s, v).naam}`, tekst: `${get(s, id).naam} kiest beide cadeaus.`, opties: KLAAR }))
  },
}

const DO = {
  beurt(s) {
    if (s.ronde === 1 && s.berg <= 0) {
      s.ronde = 2
      s.duur = s.minuten * 60000 * (0.85 + io.rnd() * 0.25)
      s.links = s.duur
      return void s.queue.push(zeg(s, ['bergleeg', 'roofuitleg'], { titel: 'De rooftocht', scene: 'uitleg' }), zeg(s, 'neeuitleg', { titel: 'Eén nee-kaart per speler', tekst: 'Je mag één keer een roof of een ruil weigeren.', scene: 'uitleg' }), doe('beurt'))
    }
    if (s.ronde === 2) {
      if (s.links <= 0) return void s.queue.push(doe('klok'))
      const part = s.links / s.duur
      const level = part < 0.15 ? 2 : part < 0.45 ? 1 : 0
      if (level > s.gewaarschuwd) { s.gewaarschuwd = level; s.queue.push(zeg(s, level === 1 ? 'halverwege' : 'bijna', { titel: level === 1 ? 'Voetstappen op de torentrap…' : 'Een hand aan het klokkentouw…', scene: 'spanning' })) }
    }
    if (s.ronde === 2 && !s.extra && ++s.sinds > 2) {
      s.sinds = 0
      let soort = ORDE[s.post++ % ORDE.length]
      if (soort === 'muziek' && s.spelers.some((p) => !p.n)) soort = 'quiz' // everybody needs one to pass on
      return void s.queue.push(...POST[soort](s), doe('beurt'))
    }
    if (!s.extra) s.beurt = (s.beurt + 1) % s.spelers.length
    const p = s.spelers[s.beurt]
    p.strik = false
    s.queue.push(vraag(s, [`naam:${p.id}`, s.extra ? 'dubbel' : 'gooi'], { wie: p.id, titel: p.naam, tekst: s.extra ? 'Dubbel gegooid: nog een keer.' : '', opties: [{ v: 'gooi', label: 'Gooi' }], dan: 'gooi' }), doe('beurt'))
    s.extra = false
  },

  worp(s, { id, ogen }) {
    const p = get(s, id)
    if (s.ronde === 2) {
      const som = ogen[0] + ogen[1]
      s.extra = ogen[0] === ogen[1]
      return WORP[som](s, p)
    }
    const d = ogen[0]
    if (d === 1) return first(s, zeg(s, 'niets', { titel: 'Niets voor jou' }))
    const mine = d === 6 ? Math.min(2, s.berg) : 1
    s.berg -= mine
    p.n += mine
    const own = 'Een pakje dat je zelf hebt meegebracht mag niet, tenzij er niets anders meer ligt.'
    if (d === 5 && s.berg > 0) return first(s, vraag(s, 'gul', { wie: id, titel: 'Eén voor jou, en één voor…', tekst: own, opties: people(others(s, p)), dan: 'gul' }))
    first(s, vraag(s, mine === 2 ? 'twee' : 'een', { wie: id, titel: `Pak ${packs(mine)}`, tekst: own, opties: KLAAR }))
  },

  /** Give one to whoever has least; with a tie the giver picks. */
  arm(s, { id, lijn }) {
    const p = get(s, id)
    first(s, vraag(s, lijn, { wie: id, titel: 'Geef een pakje aan wie het minst heeft', tekst: 'Je kiest zelf welk pakje.', opties: people(poorest(s, p)), dan: 'geef' }))
  },

  duel(s, { a, b }) {
    const ogen = [dice(), dice()]
    const next = { t: 'worp', wie: a, ogen, duel: [a, b] }
    if (ogen[0] === ogen[1]) return first(s, next, zeg(s, 'duelgelijk', { titel: 'Gelijk!' }), doe('duel', { a, b }))
    first(s, next, doe('duelwinst', ogen[0] > ogen[1] ? { win: a, lose: b } : { win: b, lose: a }))
  },
  duelwinst(s, { win, lose }) {
    const w = get(s, win), l = get(s, lose)
    w.duels += 1
    if (!l.n) return first(s, zeg(s, [`naam:${win}`, 'leeg'], { titel: `${w.naam} wint, maar ${l.naam} heeft niets` }))
    move(s, l, w, 1, 'roof')
    first(s, vraag(s, [`naam:${win}`, 'duelwint'], { wie: win, titel: `${w.naam} wint het duel`, tekst: `Kies een pakje van ${l.naam}.`, opties: KLAAR }))
  },

  klok(s) {
    s.ronde = 3
    s.extra = false
    s.beurt = -1
    for (const p of s.spelers) p.strik = false
    s.queue = [zeg(s, 'klok', { titel: 'De kerstklok luidt', scene: 'klok' })]
    if (s.eerlijk) {
      const steps = []
      const n = Object.fromEntries(s.spelers.map((p) => [p.id, p.n]))
      for (;;) {
        const row = [...s.spelers].sort((a, b) => n[b.id] - n[a.id])
        const van = row[0], naar = row[row.length - 1]
        if (n[van.id] - n[naar.id] <= 1) break
        n[van.id] -= 1
        n[naar.id] += 1
        const same = steps.find((x) => x.van === van.id && x.naar === naar.id)
        if (same) same.k += 1
        else steps.push({ van: van.id, naar: naar.id, k: 1 })
      }
      s.queue.push(zeg(s, steps.length ? 'eerlijk' : 'gelijk', { titel: steps.length ? 'Eerlijk delen' : 'Iedereen heeft evenveel' }), ...steps.map((x) => doe('deel', x)))
    }
    s.queue.push(zeg(s, 'open', { titel: 'Uitpakken' }))
    const order = s.spelers.map((p) => p.id)
    for (const id of order) s.queue.push(doe('pakuit', { id }))
    for (const p of s.spelers) p.kaart = false
    s.queue.push(zeg(s, 'kans', { titel: 'De laatste kans', tekst: 'Heb je je eigen cadeau terug? Dan is dit het moment.' }))
    for (const id of order) s.queue.push(doe('kans', { id }))
    s.queue.push(doe('einde'))
  },
  deel(s, { van, naar, k }) {
    const a = get(s, van), b = get(s, naar)
    move(s, a, b, k)
    first(s, vraag(s, [`naam:${van}`, 'geeftaan', `naam:${naar}`], { wie: naar, titel: `${a.naam} geeft ${packs(k)} aan ${b.naam}`, tekst: `${b.naam} mag kiezen.`, opties: KLAAR }))
  },
  pakuit(s, { id }) {
    const p = get(s, id)
    s.beurt = s.spelers.indexOf(p)
    if (p.n) first(s, vraag(s, [`naam:${id}`, 'pakuit'], { wie: id, titel: `${p.naam} pakt uit`, tekst: 'Alles wat nog dicht zit mag open. Eén voor één, zodat iedereen het ziet.', opties: KLAAR }))
  },
  kans(s, { id }) {
    const p = get(s, id)
    s.beurt = s.spelers.indexOf(p)
    const to = others(s, p).filter((x) => x.n)
    if (p.n && to.length) first(s, vraag(s, [`naam:${id}`, 'kansjij'], { wie: id, titel: `${p.naam}, houden of ruilen?`, opties: [{ v: 'houd', label: 'Ik houd alles' }, ...to.map((x) => ({ v: x.id, label: `Ruil met ${x.naam}` }))], dan: 'kans' }))
  },
  einde(s) {
    s.beurt = -1
    s.prijzen = prizes(s)
    s.fase = 'klaar'
    s.queue = [zeg(s, 'einde', { titel: 'Vrolijk kerstfeest', scene: 'einde' })]
  },
}

function prizes(s) {
  const out = []
  const give = (key, titel, tekst) => {
    const row = s.spelers.filter((p) => !out.some((x) => x.id === p.id)).sort((a, b) => b[key] - a[key])
    if (row.length && row[0][key] > 0 && (!row[1] || row[1][key] < row[0][key])) out.push({ id: row[0].id, titel, tekst: tekst(row[0][key]) })
  }
  give('roof', 'Meesterrover', (n) => `roofde ${packs(n)}`)
  give('kwijt', 'Pechvogel', (n) => `raakte ${packs(n)} kwijt`)
  give('gul', 'Gouden hart', (n) => `gaf ${packs(n)} weg`)
  give('ruil', 'Handelaar', (n) => `ruilde ${n === 1 ? 'één keer' : `${n} keer`}`)
  return out
}

function advance(s) {
  s.step = null
  for (let i = 0; i < 50 && s.queue.length; i++) {
    const q = s.queue.shift()
    if (q.t === 'doe') { DO[q.f](s, q.args); continue }
    s.nr += 1
    s.step = { ...q, nr: s.nr }
    return
  }
}

export function dispatch(s, ev) {
  const q = s.step
  switch (ev.t) {
    case 'zet':
      if (s.fase === 'start') s[ev.key] = ev.value
      return
    case 'start': {
      const names = s.namen.map((n) => n.trim()).filter(Boolean)
      if (s.fase !== 'start' || names.length < 3) return
      Object.assign(s, { fase: 'spel', ronde: 1, berg: names.length * s.per, beurt: Math.floor(io.rnd() * names.length) })
      s.spelers = names.map((naam, i) => ({ id: `s${i}`, naam, n: 0, strik: false, kaart: true, roof: 0, kwijt: 0, gul: 0, ruil: 0, duels: 0 }))
      s.queue = [vraag(s, 'welkom', { titel: 'Alle pakjes op één berg', tekst: `Er horen ${s.berg} pakjes te liggen. Ga in een kring zitten, op volgorde van het scherm: links van ${s.spelers[0].naam} zit ${s.spelers[1].naam}.`, opties: [{ v: 'klaar', label: 'We zitten klaar' }] }), zeg(s, 'berg', { titel: 'De berg', scene: 'uitleg' }), doe('beurt')]
      return advance(s)
    }
    case 'door': // 'Verder': the players set the pace
      if (q && q.nr === ev.nr && q.t !== 'vraag' && !s.pauze && s.fase !== 'klaar') advance(s) // the last screen stays
      return
    case 'kies': {
      if (!q || q.t !== 'vraag' || q.nr !== ev.nr || s.pauze || !q.opties.some((o) => o.v === ev.v)) return
      if (q.dan) DAN[q.dan](s, q.wie, ev.v, q.mee)
      return advance(s)
    }
    case 'tijd': // time only runs during the raid
      if (s.fase === 'spel' && s.ronde === 2 && !s.pauze) s.links -= Math.max(0, Math.min(1000, ev.ms))
      return
    case 'pauze': s.pauze = s.fase === 'spel' && !!ev.aan; return
    case 'aantal': {
      const p = get(s, ev.id)
      if (p) p.n = Math.max(0, p.n + ev.d)
      return
    }
    case 'klok':
      if (s.fase === 'spel' && s.ronde === 2) { s.pauze = false; s.queue = [doe('klok')]; advance(s) }
      return
    default:
  }
}
