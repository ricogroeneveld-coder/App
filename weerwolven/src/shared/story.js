/** Group the game log by night and day. */
export function storyOf(log) {
  const out = []
  for (const e of log) {
    const key = `${e.nacht ? 'Nacht' : 'Dag'} ${e.ronde}`
    if (!out.length || out[out.length - 1].key !== key) out.push({ key, items: [] })
    out[out.length - 1].items.push(e.tekst)
  }
  return out
}
