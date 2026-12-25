import { ROLES } from '../shared/roles.js'

/** A few honours for the end of a game: [{ id, titel, reden }], at most three. */
export function awardsOf(s) {
  const all = s.players.filter((p) => p.role && !p.wait).map((p) => ({ p, ...(s.stats[p.id] || { got: 0, cast: 0, hits: 0 }) }))
  const out = []
  // The highest score wins; on a tie nobody stands out, so nobody gets it.
  const give = (list, score, titel, reden) => {
    const free = list.filter((x) => !out.some((a) => a.id === x.p.id)).sort((a, b) => score(b) - score(a))
    if (!free.length || score(free[0]) <= 0 || (free[1] && score(free[1]) === score(free[0]))) return
    out.push({ id: free[0].p.id, titel, reden: reden(free[0]) })
  }
  const keer = (n) => (n === 1 ? 'één keer' : `${n} keer`)
  const village = all.filter((x) => ROLES[x.p.role].kamp === 'dorp')
  const wolves = all.filter((x) => x.p.role === 'weerwolf')
  give(village, (x) => x.hits, 'Scherpste neus', (x) => `stemde ${keer(x.hits)} op een wolf`)
  give(wolves.filter((x) => x.p.alive), (x) => 100 - x.got, 'Wolf in schaapskleren', (x) => (x.got ? `kreeg maar ${x.got} ${x.got === 1 ? 'stem' : 'stemmen'}` : 'kreeg geen enkele stem'))
  give(village.filter((x) => x.got > 1), (x) => x.got, 'Zwart schaap', (x) => `kreeg onterecht ${x.got} stemmen`)
  give(all.filter((x) => x.p.diedAt === 1 && ['wolf', 'gif'].includes(x.p.cause)), () => 1, 'Pechvogel', () => 'haalde de eerste ochtend niet')
  return out.slice(0, 3)
}
