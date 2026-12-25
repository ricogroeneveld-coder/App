// All sound on the TV: the recorded narrator, plus a small synthesised
// soundscape. The night wind is there for a reason: it hides the taps of
// whoever is awake.
import { lineText } from '../shared/lines.js'
import { nameClip } from '../shared/names.js'

export function createSound(textOf = lineText) {
  const Ctx = window.AudioContext || window.webkitAudioContext
  const ctx = Ctx ? new Ctx() : null
  const files = {} // path -> promise of the mp3 bytes
  let master, voiceBus, ambience, noise
  let night = null
  let speaking = null

  if (ctx) {
    master = ctx.createGain()
    master.connect(ctx.destination)
    voiceBus = ctx.createGain()
    voiceBus.gain.value = 1.25
    voiceBus.connect(master)
    ambience = ctx.createGain()
    ambience.connect(master)
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const d = noise.getChannelData(0)
    let last = 0
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 }
    for (let i = 0; i < 4000; i++) d[i] = (d[i] * i) / 4000 + (d[d.length - 4000 + i] * (4000 - i)) / 4000 // soften the loop seam
  }

  /** Keeps the small mp3 files, not the decoded sound: a TV has little memory. */
  function fetchClip(path) {
    if (!ctx) return Promise.reject(new Error('geen audio'))
    if (!files[path]) {
      files[path] = fetch(`${import.meta.env.BASE_URL}stem/${path}.mp3`)
        .then((r) => { if (!r.ok || !/audio|octet/.test(r.headers.get('content-type') || '')) throw new Error(path); return r.arrayBuffer() })
      files[path].catch(() => { delete files[path] })
    }
    return files[path]
  }
  // Decoding empties the bytes it is given, so it gets a copy.
  const load = (path) => fetchClip(path).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b.slice(0), ok, no)))

  const wait = (ms) => new Promise((r) => setTimeout(r, ms))

  /** The browser's own voice, for names without a recording. */
  function browserVoice(text) {
    const synth = window.speechSynthesis
    const voice = synth && synth.getVoices().find((v) => /^nl/i.test(v.lang))
    if (!voice) return null
    return new Promise((done) => {
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice
      u.lang = voice.lang
      u.rate = 0.88
      u.pitch = 0.8
      u.onend = u.onerror = done
      synth.speak(u)
      setTimeout(done, 1500 + text.length * 120)
    })
  }

  function play(buffer) {
    return new Promise((done) => {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.connect(voiceBus)
      duck(0.35)
      speaking = { stop() { src.onended = null; try { src.stop() } catch { /* not started */ } done() } }
      src.onended = () => { speaking = null; duck(1); done() }
      src.start()
    })
  }
  const duck = (to) => ambience.gain.setTargetAtTime(to, ctx.currentTime, 0.25)

  /** Speak one line reference; resolves when it has been said (or read). */
  async function speak(ref, name) {
    const clip = name === undefined ? ref : nameClip(name)
    const text = name === undefined ? textOf(ref) : name
    if (clip) {
      try {
        const buffer = await Promise.race([load(name === undefined ? clip : `naam/${clip}`), wait(6000).then(() => { throw new Error('traag') })])
        return await play(buffer)
      } catch { /* no recording: fall through */ }
    }
    // Without any voice, leave time to read the line from the screen.
    return browserVoice(text) || wait(name === undefined ? 1200 + text.length * 60 : 1600)
  }

  // ── soundscape ─────────────────────────────────────────────────────────

  const env = (g, t, peak, attack, decay) => {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  }
  function tone(freq, t, peak, attack, decay, type = 'sine', out = master) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type
    o.frequency.value = freq
    env(g, t, peak, attack, decay)
    o.connect(g)
    g.connect(out)
    o.start(t)
    o.stop(t + attack + decay + 0.1)
    return o
  }
  function burst(t, peak, decay, freq, type = 'lowpass') {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noise
    f.type = type
    f.frequency.value = freq
    env(g, t, peak, 0.004, decay)
    s.connect(f)
    f.connect(g)
    g.connect(master)
    s.start(t, Math.random() * 2)
    s.stop(t + decay + 0.2)
  }

  const EFFECTS = {
    huil(t) {
      for (const [f, at, v] of [[330, 0, 0.09], [262, 1.1, 0.05]]) {
        const o = tone(f, t + at, v, 0.5, 2.8, 'triangle', ambience)
        const p = o.frequency
        p.setValueAtTime(f * 0.7, t + at)
        p.linearRampToValueAtTime(f * 1.25, t + at + 0.8)
        p.linearRampToValueAtTime(f * 1.2, t + at + 1.9)
        p.linearRampToValueAtTime(f * 0.75, t + at + 3.2)
      }
    },
    klok(t) { for (let i = 0; i < 3; i++) for (const [r, v] of [[0.5, 0.1], [1, 0.14], [1.19, 0.06], [2, 0.06], [2.74, 0.03]]) tone(392 * r, t + i * 1.15, v, 0.005, 2.6 / Math.sqrt(r)) },
    dreun(t) { tone(58, t, 0.6, 0.005, 1.1); burst(t, 0.5, 0.25, 300) },
    schot(t) { burst(t, 2.2, 0.5, 2600); tone(70, t, 0.6, 0.004, 0.5) },
    hartslag(t) { for (const d of [0, 0.28, 1, 1.28]) tone(52, t + d, 0.55, 0.01, 0.22) },
    deur(t) { for (const d of [0, 0.17]) { tone(170, t + d, 0.16, 0.003, 0.09, 'triangle'); burst(t + d, 0.4, 0.05, 900) } },
    vogels(t) {
      for (const [d, f] of [[0, 2600], [0.16, 3100], [0.3, 2800], [1.3, 3300], [1.42, 2900], [2.4, 2600], [2.56, 3100], [2.7, 3400]]) {
        const o = tone(f, t + d, 0.03, 0.02, 0.1)
        o.frequency.setValueAtTime(f, t + d)
        o.frequency.linearRampToValueAtTime(f * 1.18, t + d + 0.1)
      }
    },
    uil(t) { for (const [d, l] of [[0, 0.35], [0.7, 0.12], [0.95, 0.7]]) tone(370, t + d, 0.05, 0.06, l, 'sine', ambience) },
    roffel(t) { for (let i = 0; i < 16; i++) { tone(95, t + i * 0.065, 0.05 + i * 0.012, 0.003, 0.09); burst(t + i * 0.065, 0.06 + i * 0.012, 0.04, 700) } },
    klop(t) { tone(210, t, 0.2, 0.002, 0.08, 'triangle'); burst(t, 0.3, 0.04, 1200) },
    dobbel(t) { for (const d of [0, 0.09, 0.16, 0.29, 0.38, 0.55, 0.68, 0.95, 1.2]) { tone(420 + Math.random() * 260, t + d, 0.09, 0.002, 0.05, 'triangle'); burst(t + d, 0.25, 0.03, 2400) } },
    bellen(t) { for (let i = 0; i < 8; i++) for (const f of [3100, 4170, 5230]) tone(f, t + i * 0.16, i % 2 ? 0.012 : 0.022, 0.002, 0.13) },
    kerstklok(t) { for (let i = 0; i < 6; i++) for (const [r, v] of [[0.5, 0.14], [1, 0.16], [1.2, 0.07], [2, 0.06], [2.76, 0.03]]) tone(294 * r, t + i * 0.9, v, 0.005, 3 / Math.sqrt(r)) },
    tik(t) { tone(1500, t, 0.05, 0.001, 0.05, 'square') },
    winst(t) { [[196, 0], [247, 0.18], [294, 0.36], [392, 0.54]].forEach(([f, d]) => { tone(f, t + d, 0.12, 0.02, 2.4, 'triangle'); tone(f * 2, t + d, 0.04, 0.02, 1.8) }) },
  }
  function effect(name) { if (ctx && EFFECTS[name]) try { EFFECTS[name](ctx.currentTime + 0.03) } catch { /* sound is never worth a crash */ } }

  function setNight(on) {
    if (!ctx || !!night === on) return
    if (!on) {
      const old = night
      night = null
      old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.9)
      clearInterval(old.timer)
      setTimeout(() => { old.src.stop(); old.lfo.stop() }, 5000)
      return
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain()
    src.buffer = noise
    src.loop = true
    f.type = 'bandpass'
    f.frequency.value = 420
    f.Q.value = 0.6
    lfo.frequency.value = 0.09
    depth.gain.value = 190
    lfo.connect(depth)
    depth.connect(f.frequency)
    g.gain.value = 0
    g.gain.setTargetAtTime(0.6, ctx.currentTime, 1.5)
    src.connect(f)
    f.connect(g)
    g.connect(ambience)
    src.start()
    lfo.start()
    const cricket = () => {
      const t = ctx.currentTime + 0.05
      for (let i = 0; i < 4; i++) tone(4100 + Math.random() * 200, t + i * 0.07, 0.012, 0.01, 0.045, 'sine', ambience)
    }
    const timer = setInterval(() => {
      const dice = Math.random()
      if (dice < 0.55) cricket()
      else if (dice > 0.95) effect('uil')
    }, 1300)
    night = { src, lfo, g, timer }
  }

  /** A wood fire: a low rumble with crackles. */
  let vuur = null
  function setFire(on) {
    if (!ctx || !!vuur === on) return
    if (!on) { clearInterval(vuur.timer); vuur.src.stop(); vuur = null; return }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = noise
    src.loop = true
    f.type = 'lowpass'
    f.frequency.value = 260
    g.gain.setValueAtTime(0, ctx.currentTime)
    g.gain.setTargetAtTime(0.3, ctx.currentTime, 0.8)
    src.connect(f)
    f.connect(g)
    g.connect(ambience)
    src.start()
    const timer = setInterval(() => {
      if (ctx.state !== 'running') return
      for (let n = Math.floor(Math.random() * 4); n > 0; n--) burst(ctx.currentTime + Math.random() * 0.35, 0.15 + Math.random() * 0.5, 0.02 + Math.random() * 0.03, 1400 + Math.random() * 2200, 'bandpass')
    }, 380)
    vuur = { src, timer }
  }

  return {
    setFire,
    /** One soft music box note, that steps back when the narrator talks. */
    note(freq, delay, length, loud = 1) { if (ctx && ctx.state === 'running') { const t = ctx.currentTime + delay; tone(freq, t, 0.035 * loud, 0.004, length, 'sine', ambience); tone(freq * 3.01, t, 0.006 * loud, 0.002, length * 0.4, 'sine', ambience) } },
    speak,
    effect,
    setNight,
    /** Fetch recordings ahead, one at a time so that the game itself goes first. */
    async preload(refs) { for (const r of refs) await fetchClip(r).catch(() => {}) },
    preloadName(name) { const clip = nameClip(name); if (clip) fetchClip(`naam/${clip}`).catch(() => {}) },
    hush() { if (speaking) { speaking.stop(); speaking = null } if (window.speechSynthesis) window.speechSynthesis.cancel() },
    pause(on) { if (ctx) (on ? ctx.suspend() : ctx.resume()) },
    close() { setNight(false); setFire(false); if (ctx) ctx.close() },
    get blocked() { return !!ctx && ctx.state !== 'running' },
  }
}
