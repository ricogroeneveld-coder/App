import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, dispatch, viewFor, botMove, targets, winner, alive, io } from '../src/game/engine.js'
import { autoRoles, lineupProblem, ROLES } from '../src/shared/roles.js'
import { lineText, LINES } from '../src/shared/lines.js'
import { nameClip } from '../src/shared/names.js'
import fs from 'node:fs'

let clock = 0
io.now = () => clock
function seed(n) {
  let a = n >>> 0
  io.rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** A running game in which the players have exactly these roles. */
function game(roles, settings = {}) {
  seed(1)
  const s = createGame('TEST')
  roles.forEach((_, i) => dispatch(s, { t: 'join', id: `p${i}`, name: `Speler${i}` }))
  Object.assign(s.settings, { auto: false, burgemeester: false, ...settings })
  s.settings.roles = Object.fromEntries(Object.keys(autoRoles(5)).map((r) => [r, roles.filter((x) => x === r).length]))
  dispatch(s, { t: 'host', id: 'p0', a: 'start' })
  assert.equal(s.phase, 'game')
  s.players.forEach((p, i) => { p.role = roles[i] })
  return s
}
const narrate = (s) => dispatch(s, { t: 'narrated', step: s.step.id })
/** Let the narrator talk until the given question is open. */
function until(s, kind) {
  for (let i = 0; i < 80; i++) {
    if (s.phase === 'over') return assert.fail(`spel al voorbij (${s.winner}) voor ${kind}`)
    if (!s.step.narrated) { const id = s.step.id; narrate(s); if (s.step?.id !== id) continue }
    if (s.step.t === 'ask' && s.step.kind === kind) return s.step
    if (s.step.t === 'ask') { clock = s.step.deadline; dispatch(s, { t: 'tick' }) }
  }
  assert.fail(`${kind} kwam niet`)
}
function finish(s) { for (let i = 0; i < 80 && s.phase !== 'over'; i++) { if (!s.step.narrated) narrate(s); else { clock = s.step.deadline; dispatch(s, { t: 'tick' }) } } }
const put = (s, i, value) => dispatch(s, { t: 'input', id: `p${i}`, step: s.step.id, value })
const point = (s, i, j) => put(s, i, { target: j === null ? 'blanco' : `p${j}`, done: true })
const lives = (s) => alive(s).map((p) => Number(p.id.slice(1)))
const B = 'burger', W = 'weerwolf'

test('duizend willekeurige potjes lopen altijd goed af', () => {
  const wins = {}
  for (let g = 0; g < 1000; g++) {
    seed(g)
    const s = createGame('TEST')
    const n = 5 + (g % 16)
    for (let i = 0; i < n; i++) dispatch(s, { t: 'join', id: `b${i}`, name: `B${i}`, bot: i > 0 })
    s.settings.onthul = g % 3 !== 0
    s.settings.burgemeester = g % 2 === 0
    dispatch(s, { t: 'host', id: 'b0', a: 'start' })
    let steps = 0
    while (s.phase !== 'over') {
      assert.ok(++steps < 5000, `spel ${g} stopt niet`)
      const step = s.step
      assert.ok(step, `spel ${g} zonder stap`)
      for (const ref of step.lines) assert.ok(ref.startsWith('naam:') || lineText(ref), ref)
      for (const p of s.players) checkSecrets(s, p)
      narrate(s)
      if (s.step !== step) continue
      // Everybody answers, except that now and then someone falls asleep.
      for (let r = 0; r < 3 && s.step === step; r++) {
        for (const id of step.actors) { if (io.rnd() < 0.05) continue; const m = botMove(s, id); if (m && s.step === step) dispatch(s, m) }
      }
      if (s.step === step) { clock = step.deadline; dispatch(s, { t: 'tick' }) }
      if (io.rnd() < 0.004) dispatch(s, { t: 'leave', id: s.players[1 + Math.floor(io.rnd() * (n - 1))].id })
      JSON.parse(JSON.stringify(s)) // must stay serialisable
    }
    wins[s.winner] = (wins[s.winner] || 0) + 1
    dispatch(s, { t: 'host', id: s.hostId, a: 'lobby' })
    assert.equal(s.phase, 'lobby')
  }
  console.log('winnaars bij willekeurig spel:', wins)
  assert.ok(wins.dorp > 50 && wins.wolven > 50)
})

function checkSecrets(s, p) {
  const v = viewFor(s, p.id)
  if (p.ghost) return
  for (const o of v.players) {
    if (!o.role || o.id === p.id) continue
    const real = s.players.find((x) => x.id === o.id)
    const allowed = (p.role === W && real.role === W) || real.shown || (!real.alive && s.settings.onthul)
    assert.ok(allowed, `${p.name} (${p.role}) ziet dat ${o.name} ${o.role} is`)
  }
}

test('wolven doden, ziener ziet, heks redt en vergiftigt', () => {
  const s = game([W, 'ziener', 'heks', B, B, B, B])
  until(s, 'ziener')
  point(s, 1, 0)
  assert.equal(viewFor(s, 'p1').ask.seen, W)
  point(s, 1, 3) // no second look
  assert.equal(s.lastVote, null)
  until(s, 'wolven')
  assert.ok(!targets(s, 'p0').includes('p0'))
  point(s, 0, 3)
  until(s, 'heks')
  assert.equal(viewFor(s, 'p2').ask.attack, 'p3')
  put(s, 2, { red: true, gif: null })
  until(s, 'overleg')
  assert.deepEqual(lives(s), [0, 1, 2, 3, 4, 5, 6])
  until(s, 'stem')
  for (let i = 0; i < 7; i++) point(s, i, null)
  until(s, 'wolven'); point(s, 0, 4)
  until(s, 'heks')
  put(s, 2, { red: true, gif: 'p5' }) // red potion is used up
  until(s, 'overleg')
  assert.deepEqual(lives(s), [0, 1, 2, 3, 6])
})

test('beschermer houdt de wolven tegen, niet twee nachten dezelfde', () => {
  const s = game([W, 'beschermer', B, B, B, B])
  until(s, 'beschermer'); point(s, 1, 2)
  until(s, 'wolven'); point(s, 0, 2)
  until(s, 'overleg')
  assert.equal(lives(s).length, 6)
  until(s, 'beschermer')
  assert.ok(!targets(s, 'p1').includes('p2'))
})

test('wolven moeten het eens zijn; anders beslist de klok', () => {
  const s = game([W, W, B, B, B, B, B])
  until(s, 'wolven')
  const step = s.step
  point(s, 0, 2); point(s, 1, 3)
  assert.equal(s.step, step)
  assert.equal(viewFor(s, 'p0').ask.pack[0].target, 'p3')
  point(s, 1, 2)
  assert.notEqual(s.step, step)
  assert.equal(s.attack, 'p2')
})

test('jager schiet, geliefde sterft mee', () => {
  const s = game([W, 'jager', B, B, B, B, B, B])
  s.lovers = ['p2', 'p3']
  until(s, 'wolven'); point(s, 0, 1)
  until(s, 'jager')
  assert.equal(viewFor(s, 'p1').me.ghost, false) // may not see roles before shooting
  point(s, 1, 2)
  until(s, 'overleg')
  assert.deepEqual(lives(s), [0, 4, 5, 6, 7])
})

test('verliefde wolf en burger winnen alleen samen', () => {
  const s = game([W, B, B, B, B])
  s.lovers = ['p0', 'p1']
  for (const i of [2, 3]) s.players[i].alive = false
  assert.equal(winner(s), null)
  s.players[4].alive = false
  assert.equal(winner(s), 'geliefden')
})

test('een dode is pas dood als de verteller het zegt', () => {
  const s = game([W, 'ziener', B, B, B, B, B])
  until(s, 'wolven'); point(s, 0, 1)
  for (let i = 0; i < 20 && s.step.scene !== 'dood'; i++) {
    for (const p of s.players) { const seen = viewFor(s, p.id).players[1]; assert.equal(seen.alive, true); assert.ok(p.role === 'ziener' || !seen.role) }
    narrate(s)
  }
  assert.equal(viewFor(s, 'p2').players[1].alive, true)
  narrate(s)
  assert.equal(viewFor(s, 'p2').players[1].alive, false)
  assert.equal(viewFor(s, 'p2').players[1].role, 'ziener')
})

test('dorpsoudste overleeft één aanval, en straft het dorp', () => {
  const s = game([W, 'oudste', 'ziener', B, B, B, B])
  until(s, 'wolven'); point(s, 0, 1)
  until(s, 'stem')
  assert.equal(lives(s).length, 7)
  for (let i = 0; i < 7; i++) if (i !== 1) point(s, i, 1); else point(s, 1, null)
  until(s, 'wolven') // the seer is skipped
  assert.equal(s.powersLost, true)
  assert.ok(!lives(s).includes(1))
})

test('dorpsgek blijft leven zonder stem', () => {
  const s = game([W, 'gek', B, B, B, B])
  until(s, 'wolven'); point(s, 0, 5)
  until(s, 'stem')
  for (const i of [0, 2, 3, 4]) point(s, i, 1)
  point(s, 1, 0)
  until(s, 'stem')
  assert.ok(!s.step.actors.includes('p1'))
  assert.equal(viewFor(s, 'p0').players[1].role, 'gek')
})

test('gelijke stand: herstemming, of de burgemeester beslist', () => {
  let s
  s = game([W, B, B, B, B, B])
  until(s, 'wolven'); point(s, 0, 5)
  until(s, 'stem')
  point(s, 0, 1); point(s, 1, 0); point(s, 2, 0); point(s, 3, 1); point(s, 4, null)
  until(s, 'stem')
  assert.deepEqual(s.step.tied.slice().sort(), ['p0', 'p1'])
  assert.deepEqual(targets(s, 'p0'), ['p1'])

  s = game([W, B, B, B, B, B], { burgemeester: true })
  until(s, 'wolven'); point(s, 0, 5)
  until(s, 'verkiezing')
  for (let i = 0; i < 5; i++) point(s, i, 4)
  assert.equal(s.mayor, 'p4')
  until(s, 'stem')
  point(s, 4, 0); point(s, 0, 1); point(s, 2, 1); point(s, 3, null); point(s, 1, null)
  // 2 (double vote) - 2 - 2 blank: nobody
  assert.equal(s.lastVote.count.p0, 2)
})

test('burgemeester hakt de knoop door en wijst opvolger aan', () => {
  const s = game([W, B, B, B, B, B, B], { burgemeester: true })
  until(s, 'wolven'); point(s, 0, 6)
  until(s, 'verkiezing'); for (let i = 0; i < 6; i++) point(s, i, 4)
  until(s, 'stem')
  point(s, 4, 1); point(s, 0, 2); point(s, 3, 2); point(s, 1, null); point(s, 2, 3); point(s, 5, 3)
  const step = until(s, 'beslis')
  assert.deepEqual(step.actors, ['p4'])
  point(s, 4, 3)
  until(s, 'wolven'); assert.ok(!lives(s).includes(3))
  point(s, 0, 4)
  until(s, 'opvolger'); point(s, 4, 1)
  assert.equal(s.mayor, 'p1')
})

test('meisje ziet drie namen waarvan precies één wolf', () => {
  const s = game([W, W, 'meisje', B, B, B, B])
  until(s, 'wolven')
  dispatch(s, { t: 'gluur', id: 'p3', step: s.step.id }) // not the girl
  assert.equal(s.step.peek, undefined)
  dispatch(s, { t: 'gluur', id: 'p2', step: s.step.id })
  const { seen } = viewFor(s, 'p2').ask
  assert.equal(seen.length, 3)
  assert.equal(seen.filter((x) => x === 'p0' || x === 'p1').length, 1)
})

test('verborgen rollen: een dode ziener wordt nog steeds geroepen', () => {
  const s = game([W, 'ziener', B, B, B, B, B], { onthul: false })
  until(s, 'wolven'); point(s, 0, 1)
  until(s, 'stem')
  assert.equal(viewFor(s, 'p2').players[1].role, null)
  until(s, 'ziener')
  assert.equal(s.step.fake, true)
  assert.deepEqual(s.step.actors, [])
})

test('spelleider weg: iemand anders neemt over; laatkomer wacht', () => {
  const s = game([W, B, B, B, B, B])
  dispatch(s, { t: 'online', id: 'p0', online: false })
  clock += 26000; dispatch(s, { t: 'tick' })
  assert.equal(s.hostId, 'p1')
  dispatch(s, { t: 'join', id: 'laat', name: 'Laat' })
  assert.equal(viewFor(s, 'laat').me.wait, true)
  assert.equal(viewFor(s, 'laat').me.role, null)
  finish(s)
  dispatch(s, { t: 'host', id: 'p1', a: 'lobby' })
  assert.equal(viewFor(s, 'laat').me.wait, false)
})

test('pauze bevriest de klok', () => {
  const s = game([W, B, B, B, B])
  until(s, 'overleg')
  const step = s.step
  dispatch(s, { t: 'host', id: 'p0', a: 'pauze', on: true })
  clock += 1e7; dispatch(s, { t: 'tick' })
  assert.equal(s.step, step)
  dispatch(s, { t: 'host', id: 'p0', a: 'pauze', on: false })
  dispatch(s, { t: 'tick' })
  assert.equal(s.step, step)
  dispatch(s, { t: 'host', id: 'p2', a: 'verder' }) // only the host may skip
  assert.equal(s.step, step)
  dispatch(s, { t: 'host', id: 'p0', a: 'verder' })
  assert.notEqual(s.step, step)
})

test('uitleg: één keer per avond, en in één tik over te slaan', () => {
  const s = game([W, B, B, B, B])
  assert.equal(s.step.scene, 'uitlegDorp')
  dispatch(s, { t: 'host', id: 'p0', a: 'verder' })
  assert.equal(s.step.kind, 'kaart')
  dispatch(s, { t: 'host', id: 'p0', a: 'lobby' })
  dispatch(s, { t: 'host', id: 'p0', a: 'start' })
  assert.equal(s.step.kind, 'kaart')
})

test('overleg: aanwijzen telt niet als stem, en mag niet op jezelf of een dode', () => {
  const s = game([W, B, B, B, B, B])
  until(s, 'wolven'); point(s, 0, 5)
  until(s, 'overleg')
  put(s, 1, { target: 'p0' })
  assert.equal(s.step.inputs.p1.target, 'p0')
  put(s, 2, { target: 'p2' })
  assert.equal(s.step.inputs.p2.target, null)
  put(s, 3, { target: 'p5' })
  assert.equal(s.step.inputs.p3.target, null)
  const step = s.step
  for (const i of [0, 1, 2, 3, 4]) put(s, i, { target: i ? 'p0' : 'p1' })
  assert.equal(s.step, step, 'aanwijzen alleen beëindigt het overleg niet')
})

test('einde: stand, eretitels, en iedere stem wordt één keer omgedraaid', () => {
  const s = game([W, B, B, B, B, B])
  until(s, 'wolven'); point(s, 0, 5)
  until(s, 'stem')
  for (const i of [1, 2, 3]) point(s, i, 0)
  point(s, 4, 1); point(s, 0, 1)
  assert.deepEqual([...s.step.reveal].sort(), ['p0', 'p1', 'p2', 'p3', 'p4'])
  finish(s)
  assert.equal(s.winner, 'dorp')
  assert.deepEqual(s.scores, { p1: 1, p2: 1, p3: 1, p4: 1, p5: 1 })
  assert.equal(viewFor(s, 'p1').won, true)
  assert.equal(viewFor(s, 'p0').won, false)
  assert.ok(s.awards.some((a) => a.id === 'p5' && a.titel === 'Pechvogel'))
  assert.ok(s.awards.some((a) => a.id === 'p1' && a.titel === 'Zwart schaap'))
  dispatch(s, { t: 'host', id: 'p0', a: 'lobby' })
  assert.equal(viewFor(s, 'p0').players.find((p) => p.id === 'p1').wins, 1)
})

test('elke zin en elke rol heeft een opname, automatische rollen kloppen', () => {
  for (const [k, v] of Object.entries(LINES)) v.forEach((_, i) => assert.ok(fs.existsSync(new URL(`../public/stem/${k}.${i}.mp3`, import.meta.url)), `${k}.${i}`))
  for (const r of Object.keys(ROLES)) assert.ok(LINES[`was.${r}`], r)
  for (let n = 5; n <= 20; n++) assert.equal(lineupProblem(autoRoles(n), n), null)
  assert.equal(nameClip('Zoë 2'), 'zoe')
  assert.equal(nameClip('Jan-Willem'), 'jan')
  assert.equal(nameClip('Xqz'), null)
})
