import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createGame, dispatch, io, WORPEN } from '../src/pakjes/engine.js'
import { LINES, lineText } from '../src/pakjes/lines.js'

function seed(a) { io.rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

test('duizend kerstavonden: geen pakje raakt zoek, en iedereen eindigt gelijk', () => {
  const seen = new Set()
  let turns = 0, berg = 0
  for (let g = 0; g < 1000; g++) {
    seed(g)
    const s = createGame(g % 4 ? undefined : ['A', 'B', 'C', 'D', 'E', 'F', 'G'].slice(0, 3 + (g % 5)))
    const total = s.namen.length * 3
    dispatch(s, { t: 'start' })
    for (let i = 0; s.fase !== 'klaar'; i++) {
      assert.ok(i < 5000, 'stopt niet')
      const q = s.step
      for (const r of q.lines || []) assert.ok(r.startsWith('naam:') || lineText(r), r)
      assert.equal(s.berg + s.spelers.reduce((n, p) => n + p.n, 0), total)
      assert.ok(s.berg >= 0 && s.spelers.every((p) => p.n >= 0))
      if (q.dan === 'roof' || q.dan === 'geruild') for (const o of q.opties) { const p = s.spelers.find((x) => x.id === o.v); assert.ok(p.n > 0 && !p.strik) }
      if (q.t === 'worp' && !q.duel && s.ronde === 2) seen.add(q.ogen[0] + q.ogen[1])
      if (q.dan === 'gooi') { turns++; if (s.ronde === 1) berg++ }
      if (q.t === 'vraag') { for (let k = 0; k < 30; k++) dispatch(s, { t: 'tijd', ms: 1000 }); assert.ok(q.opties.length); dispatch(s, { t: 'kies', nr: q.nr, v: q.opties[Math.floor(io.rnd() * q.opties.length)].v }) }
      else dispatch(s, { t: 'door', nr: q.nr })
      assert.notEqual(s.step, q)
      JSON.parse(JSON.stringify(s))
    }
    dispatch(s, { t: 'door', nr: s.step.nr })
    assert.equal(s.step.scene, 'einde')
    assert.ok(s.spelers.every((p) => p.n === 3))
  }
  assert.equal(seen.size, Object.keys(WORPEN).length)
  console.log(`# beurten per spel ${(turns / 1000).toFixed(0)}, waarvan berg ${(berg / 1000).toFixed(0)}`)
})

test('dubbel tikken, pauze en een oude knop doen niets', () => {
  seed(1)
  const s = createGame()
  dispatch(s, { t: 'start' })
  const nr = s.step.nr
  dispatch(s, { t: 'pauze', aan: true }); dispatch(s, { t: 'kies', nr, v: 'klaar' })
  assert.equal(s.step.nr, nr)
  dispatch(s, { t: 'pauze', aan: false }); dispatch(s, { t: 'kies', nr, v: 'klaar' })
  const now = s.step.nr
  dispatch(s, { t: 'kies', nr, v: 'klaar' }); dispatch(s, { t: 'door', nr })
  assert.equal(s.step.nr, now)
})

test('elke zin van De Pakjesroof heeft een opname', () => {
  for (const [k, v] of Object.entries(LINES)) v.forEach((_, i) => assert.ok(fs.existsSync(new URL(`../public/stem/${k}.${i}.mp3`, import.meta.url)), `${k}.${i}`))
})
