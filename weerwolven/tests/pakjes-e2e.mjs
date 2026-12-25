// Plays De Pakjesroof on a TV with two phones. Run `npm run build` first.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { startServer } from '../server/local.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const SHOTS = process.env.SHOTS
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })
const { port } = await startServer(0)
const url = `http://localhost:${port}/pakjes/`
const browser = await chromium.launch()
const errors = []
const watch = (p, who) => { p.on('pageerror', (e) => errors.push(`${who}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && !/Wake Lock/.test(m.text()) && errors.push(`${who}: ${m.text()}`)) }
const done = new Set()
const shot = async (p, n) => { if (SHOTS && !done.has(n)) { done.add(n); await p.waitForTimeout(450); await p.screenshot({ path: `${SHOTS}/${n}.png` }) } }
const clip = fs.readFileSync(new URL('../public/stem/naam/bo.mp3', import.meta.url)).subarray(0, 1800)
const cx = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
await cx.route('**/stem/**', (r) => r.fulfill({ body: clip, contentType: 'audio/mpeg' }))
await cx.addInitScript(() => { const real = window.setTimeout; window.setTimeout = (f, ms, ...a) => real(f, (ms || 0) / 6, ...a) })
const tv = await cx.newPage()
watch(tv, 'tv')
await tv.goto(url)
await shot(tv, '0-welkom')
await tv.getByRole('button', { name: 'Naar het spel' }).click()
await tv.locator('.qr').waitFor()
const code = await tv.evaluate(() => JSON.parse(localStorage.getItem('pakjesroof-tv')).code)
const phones = []
const namen = await tv.locator('.start input').evaluateAll((l) => l.map((x) => x.value))
for (const naam of [namen[0], namen[2]]) {
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
  watch(p, naam)
  await p.goto(`${url}?k=${code}`)
  await p.getByRole('button', { name: naam }).click()
  await shot(p, 'tel-wie')
  await p.getByRole('button', { name: 'Ik doe mee' }).click()
  phones.push(p)
}
await tv.getByText('Al verbonden: 2').waitFor()
// Changing the seats afterwards must not hand a phone to someone else.
await tv.getByRole('button', { name: `${namen[1]} eerder` }).click()
await shot(tv, '1-start')
// The waiting screen: opens from the menu, any key closes it.
await tv.getByRole('button', { name: 'Kerstboom' }).click()
await tv.getByText('Druk op een knop').waitFor()
assert.equal(await tv.locator('.wachten .kerstbal').count(), namen.length)
await shot(tv, '2-kerstboom')
await tv.waitForTimeout(500)
await tv.keyboard.press('Enter')
await tv.locator('.wachten').waitFor({ state: 'detached' })
await tv.getByRole('button', { name: 'Begin met 15 pakjes' }).click()
let byPhone = 0, turns = 0, reloaded = false
const begin = Date.now()
while (await tv.locator('main').getAttribute('data-fase') !== 'klaar') {
  assert.ok(Date.now() - begin < 100e3, 'spel duurt te lang')
  const stap = await tv.locator('main').getAttribute('data-stap')
  const ronde = (await tv.locator('main').getAttribute('class')).match(/ronde-(\d)/)[1]
  if (stap === 'worp') { if (await tv.locator('.steen:not(.rolt)').count()) await shot(tv, `worp-${ronde}`); else { await tv.waitForTimeout(40); continue } }
  await shot(tv, `ronde${ronde}-${stap}`)
  if (ronde === '2' && ++turns === 12 && !reloaded) {
    reloaded = true
    await tv.reload()
    await tv.getByRole('button', { name: 'Verder waar we waren' }).click()
    await tv.getByRole('button', { name: 'Pauze' }).click()
    await shot(tv, 'pauze')
    await tv.getByRole('button', { name: 'Verder spelen' }).click()
  }
  if (ronde === '2' && turns > 70) { await tv.getByRole('button', { name: 'Pauze' }).click(); await tv.getByRole('button', { name: 'Laat de kerstklok' }).click(); turns = -1e6; continue }
  // Nothing moves until somebody taps.
  if (stap === 'uitleg' && ronde === '1') { await tv.waitForTimeout(1500); assert.equal(await tv.locator('main').getAttribute('data-stap'), 'uitleg') }
  let used = false
  for (const p of phones) { const b = p.locator('.lijst button').first(); if (await b.count()) { await shot(p, `tel-${stap}`); await b.click({ timeout: 800 }).then(() => { byPhone++; used = true }).catch(() => {}); break } }
  if (!used) { const b = tv.locator('.toneel .opties button'); const n = await b.count(); if (n) { await tv.waitForTimeout(460); await b.nth(Math.floor(Math.random() * n)).click({ timeout: 800 }).catch(() => {}) } }
  await tv.waitForTimeout(60)
}
await shot(tv, 'einde')
assert.match(await phones[0].locator('header').textContent(), new RegExp(namen[0]))
assert.match(await phones[1].locator('header').textContent(), new RegExp(namen[2]))
await phones[0].getByText('Vrolijk kerstfeest').waitFor()
assert.equal(await tv.locator('.aantal', { hasText: '3 pakjes' }).count(), 5)
assert.ok(byPhone > 5, `telefoons deden ${byPhone} keer mee`)
assert.deepEqual(errors, [])
console.log(`Goed: Pakjesroof gespeeld in ${Math.round((Date.now() - begin) / 1000)} s, ${byPhone} keuzes via telefoons.`)
process.exit(0)
