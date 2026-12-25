// Plays a complete game through the real screens: one TV, five phones and
// four practice players, over the local relay. Run `npm run build` first.
//   SHOTS=map node tests/e2e.mjs     also saves screenshots
import { createRequire } from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { startServer } from '../server/local.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const SHOTS = process.env.SHOTS
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })
const { server, wss, port } = await startServer(0)
const base = `http://localhost:${port}`
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] })
const errors = []
const shots = new Set()
const watch = (page, who) => {
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|Wake Lock permission/.test(m.text())) errors.push(`${who}: ${m.text()}`) })
}
async function shot(page, name) {
  if (!SHOTS || shots.has(name)) return
  shots.add(name)
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

// The narrator is real, but every clip is a short one, to keep this quick.
const clip = fs.readFileSync(new URL('../public/stem/naam/bo.mp3', import.meta.url)).subarray(0, 1800)
const spoken = new Set()
const tvContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
await tvContext.route('**/stem/**', (route) => { spoken.add(decodeURIComponent(route.request().url().split('/stem/')[1])); return route.fulfill({ body: clip, contentType: 'audio/mpeg' }) })
// Dramatic pauses are lovely, but not in a test: run them four times as fast.
await tvContext.addInitScript(() => { const real = window.setTimeout; window.setTimeout = (f, ms, ...a) => real(f, (ms || 0) / 4, ...a) })
const tv = await tvContext.newPage()
watch(tv, 'tv')
await tv.goto(base)
await tv.getByRole('button', { name: 'Open het dorp' }).click()
const code = (await tv.locator('.kamercode').textContent()).trim()
assert.match(code, /^[A-Z]{4}$/)

const NAMES = ['Rico', 'Sanne', 'Fatima', 'Thijs', 'Bartholomeus']
const phones = await Promise.all(NAMES.map(async (name, i) => {
  const context = await browser.newContext({ viewport: { width: i === 4 ? 360 : 390, height: i === 4 ? 640 : 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  watch(page, name)
  return { name, page }
}))
for (const p of phones) { // one by one, so that Rico is the host
  await p.page.goto(`${base}/?k=${code}`)
  await p.page.getByLabel('Je naam').fill(p.name)
  await shot(p.page, 'tel-0-deur')
  await p.page.getByRole('button', { name: 'Ga het dorp in' }).click()
  await p.page.getByText('Dit is jouw huis').waitFor()
}
const host = phones[0].page
for (let i = 0; i < 4; i++) await host.getByRole('button', { name: 'Oefenspeler toevoegen' }).click()
await tv.locator('.huis').nth(8).waitFor()
await host.getByText('9 spelers in het dorp').waitFor() // the automatic line-up has settled
await host.getByText('Rollen en regels').click()
await shot(host, 'tel-1-lobby')
for (const r of ['Cupido', 'Beschermer', 'Meisje']) await host.getByRole('checkbox', { name: r }).check()
await tv.waitForTimeout(900)
await shot(tv, 'tv-1-lobby')
await host.getByRole('button', { name: 'Begin het spel' }).click()

/** Do whatever this phone is asked, the way a player would. */
async function play({ page, name }) {
  const main = page.locator('main.tel')
  const kind = await main.getAttribute('data-kind', { timeout: 2000 })
  const go = page.locator('section > .vast')
  const press = async () => { if ((await go.count()) && (await go.isEnabled())) await go.click({ timeout: 1500 }) }
  if (kind === 'kaart') {
    if (await go.isDisabled() && (await go.textContent()) !== 'Wacht op de anderen') {
      const box = await page.locator('.omslag').boundingBox()
      await page.mouse.move(box.x + 60, box.y + 60)
      await page.mouse.down()
      await page.locator('.omslag.open').waitFor()
      await page.waitForTimeout(500)
      await shot(page, `tel-2-kaart-${name}`)
      await page.mouse.up()
    }
    await press()
  } else if (kind === 'overleg') {
    if ((await go.textContent()) === 'Ik wil stemmen') { const names = page.locator('.namen .naamknop')
      await names.nth(Math.floor(Math.random() * await names.count())).click({ timeout: 1500 })
      await tv.locator('.verdenking').first().waitFor({ timeout: 1500 })
      await shot(page, 'tel-overleg')
      if (SHOTS) { await tv.waitForTimeout(400); await shot(tv, 'tv-verdacht') }
      await press()
    }
  } else if (kind === 'meisje') { /* sleeps */
  } else if (await page.locator('.naamknop').count() && (await go.count())) {
    const text = await go.textContent()
    if (/^Kies|^Doe niets/.test(text)) {
      const names = page.locator('.namen .naamknop')
      const n = await names.count()
      const from = kind === 'wolven' ? 0 : Math.floor(Math.random() * n)
      if (n) await names.nth(from).click({ timeout: 1500 })
      if (kind === 'cupido') await names.nth((from + 1) % n).click({ timeout: 1500 })
      await page.waitForTimeout(80)
      await shot(page, `tel-${kind}`)
    }
    await press()
  } else {
    if (await go.count()) await shot(page, `tel-${kind}-b`)
    await press()
  }
}

const kinds = new Set()
let reloaded = false
const started = Date.now()
for (;;) {
  if (Date.now() - started > 240e3) throw new Error(`spel duurt te lang, bezig met: ${await tv.locator('main').getAttribute('data-stap')}`)
  const cls = await tv.locator('main').getAttribute('class')
  const kind = (await tv.locator('main').getAttribute('data-stap')) || ''
  if (cls.includes('fase-over')) break
  if (!kinds.has(kind)) { kinds.add(kind); await tv.waitForTimeout(kind === 'slaap' || kind === 'ochtend' ? 1500 : 700); await shot(tv, `tv-${kinds.size + 1}-${kind}`) }
  if (kind === 'dood' && await tv.locator('.omgedraaid').count()) { await tv.waitForTimeout(500); await shot(tv, 'tv-dood-rol') }
  if (kind === 'uitslag' && await tv.locator('.stemmen').count() > 1) await shot(tv, 'tv-uitslag-stemmen')
  if (kind === 'uitlegDag') await shot(host, 'tel-uitleg')
  if (kind === 'slaap') {
    await shot(phones[1].page, 'tel-slaap')
    // At night a phone may only light up for its own role.
    await Promise.all(phones.map((p) => p.page.locator('main.nacht').waitFor({ timeout: 2000 })))
  }
  if (kind === 'overleg' && !reloaded) {
    reloaded = true
    await tv.waitForTimeout(1500)
    await shot(tv, 'tv-overleg-klok')
    // Pull the plug on both the TV and a phone in the middle of the game.
    await tv.reload()
    await tv.getByRole('button', { name: `Verder met ${code}` }).click()
    await phones[2].page.reload()
    await phones[2].page.getByRole('button', { name: 'Ga het dorp in' }).click()
    await phones[2].page.locator('header').waitFor()
    await host.getByRole('button', { name: 'Spelleider' }).click()
    await shot(host, 'tel-spelleider')
    await host.getByRole('button', { name: 'Pauze' }).click()
    await tv.locator('.pauze').waitFor()
    await host.getByRole('button', { name: 'Spelleider' }).click()
    await host.getByRole('button', { name: 'Ga verder' }).click()
    await tv.locator('.pauze').waitFor({ state: 'detached' })
  }
  if (kind === 'stem' && !shots.has('tel-kijkje') && SHOTS) {
    const b = phones[3].page.locator('.kaart-knop')
    if (await b.count()) { const x = await b.boundingBox(); await phones[3].page.mouse.move(x.x + 40, x.y + 20); await phones[3].page.mouse.down(); await phones[3].page.waitForTimeout(100); await shot(phones[3].page, 'tel-kijkje'); await phones[3].page.mouse.up() }
  }
  // A question can close while we are tapping; that is fine, just look again.
  await Promise.all(phones.map((p) => play(p).catch((e) => { if (!/Timeout|detached|not (visible|stable|enabled)/i.test(e.message)) throw e })))
  await tv.waitForTimeout(120)
}
await tv.waitForTimeout(1200)
await shot(tv, 'tv-einde')
for (const p of phones) await p.page.getByText(/Je hebt (gewonnen|verloren)/).waitFor()
await shot(phones[0].page, 'tel-einde')
await host.getByRole('button', { name: 'Nog een keer spelen' }).click()
await tv.locator('.kamercode').waitFor()
await tv.waitForTimeout(800)
await shot(tv, 'tv-lobby-stand')

assert.deepEqual(errors, [])
// What the narrator said is the surest record of which steps came by.
const said = (start) => [...spoken].some((x) => x.startsWith(start))
for (const k of ['uitlegDorp', 'uitlegWinst', 'begin', 'slaap', 'uitleg.', 'wakker.cupido', 'geliefden', 'wakker.beschermer', 'wakker.ziener', 'wakker.weerwolf', 'gluur', 'wakker.heks', 'ochtend', 'verkiezing', 'overleg', 'stem', 'uitslag', 'wint', 'naam/']) assert.ok(said(k), `niet gehoord: ${k} (wel: ${[...spoken].join(' ')})`)
console.log(`Goed: heel spel gespeeld in ${Math.round((Date.now() - started) / 1000)} s, ${spoken.size} verschillende opnames gebruikt.`)
await browser.close()
wss.clients.forEach((c) => c.terminate())
server.close()
