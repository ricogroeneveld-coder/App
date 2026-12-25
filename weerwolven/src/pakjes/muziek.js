// Three old carols for a music box: [note, beats], C major around middle C.
const N = { B: 493.9, C: 523.3, D: 587.3, E: 659.3, F: 698.5, Fis: 740, G: 784, A: 880, H: 987.8, K: 1046.5, L: 392 }
const parse = (text) => text.trim().split(/\s+/).map((x) => { const m = x.match(/^([A-Za-z]+)([\d.]+)$/); return [N[m[1]], Number(m[2])] })
const jingle = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5'
const deck = 'G1.5 F.5 E1 D1 C1 D1 E1 C1 D.5 E.5 F.5 D.5 E1.5 D.5 C1 B1 C2'
const boom = 'L.5 C.75 C.25 C1.5 D.5 E.75 E.25 E1.5 E.5 D.5 E.5 F1 B1 D1 C1'
const SONGS = [
  { beat: 0.36, notes: parse(`${jingle} E1 D1 D1 E1 D2 G2 ${jingle} G1 G1 F1 D1 C4`) },
  { beat: 0.62, notes: parse(`${boom} ${boom} G.5 G.5 E.5 A1.5 G.5 G.5 F.5 F1.5 F.5 F.5 D.5 G1.5 F.5 F.5 E.5 E1 ${boom}`) },
  { beat: 0.38, notes: parse(`${deck} ${deck} D1.5 E.5 F1 D1 E1.5 F.5 G1 D1 E.5 Fis.5 G1 A.5 H.5 K1 H1 A1 G2 G1.5 F.5 E1 D1 C1 D1 E1 C1 A.5 A.5 A.5 A.5 G1.5 F.5 E1 D1 C2`) },
]

export function createMusic(sound) {
  let timer, song = 0, i = 0, luid = false
  const next = () => {
    const { beat, notes } = SONGS[song]
    if (i >= notes.length) { i = 0; song = (song + 1) % SONGS.length; timer = setTimeout(next, 6000); return }
    const [f, b] = notes[i++]
    sound.note(f, 0.03, 0.5 + b * beat, luid ? 4 : 1)
    timer = setTimeout(next, b * beat * 1000)
  }
  return { set(on, hard = false) { luid = hard; if (!on) { clearTimeout(timer); timer = null } else if (!timer) next() } }
}
