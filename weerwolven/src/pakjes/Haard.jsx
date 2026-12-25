import { useEffect } from 'react'
import { Pakje, PAPIER } from './Art.jsx'
import { fotoVan } from './foto.js'

// The waiting screen: a tree with the players as baubles, and a fire.
// Everything stands on a 1600 x 900 field. Only small layers move, and only by
// transform or opacity, so that an old TV can leave it on all evening.
const BAL = [[390, 258], [302, 398], [474, 420], [246, 566], [528, 584], [388, 556], [176, 712], [604, 716], [320, 712], [462, 716]]
const LICHT = [[352, 206], [430, 212], [330, 300], [452, 316], [388, 352], [252, 442], [388, 460], [548, 478], [318, 494], [458, 508], [196, 636], [318, 624], [454, 640], [588, 644], [250, 762], [390, 640], [536, 768], [390, 768]]
const TAK = [[150, 118, 330], [215, 238, 488], [290, 386, 652], [350, 540, 806]] // half width, top, bottom

const tier = (w, top, y) => {
  const n = 6, s = (2 * w) / n
  let d = `M390 ${top} Q${390 + w * 0.42} ${top + (y - top) * 0.62} ${390 + w} ${y}`
  for (let i = 0; i < n; i++) d += ` q${-s / 2} 26 ${-s} 0`
  return `${d} Q${390 - w * 0.42} ${top + (y - top) * 0.62} 390 ${top} Z`
}
const Lampjes = ({ rest }) => (
  <svg className={`lampjes l${rest}`} viewBox="0 0 1600 900" aria-hidden="true">
    {LICHT.map(([x, y], i) => i % 3 === rest && <g key={i} fill="#ffd97a"><circle cx={x} cy={y} r="17" fillOpacity=".22" /><circle cx={x} cy={y} r="6.500" /></g>)}
  </svg>
)
const VLAM = [
  ['#c8452a', 'M20 200 Q-12 130 34 84 Q42 112 58 112 Q52 46 104 4 Q100 62 134 92 Q150 82 150 58 Q202 124 178 200 Z'],
  ['#e8862f', 'M42 200 Q20 146 56 112 Q64 134 78 130 Q76 80 108 48 Q108 92 132 118 Q142 112 144 98 Q176 150 156 200 Z'],
  ['#ffd97a', 'M66 200 Q50 164 80 138 Q86 150 92 148 Q92 118 108 98 Q110 128 126 148 Q142 172 132 200 Z'],
]

/** Tree and fireplace; `namen` hang in the tree and on the mantelpiece. */
export function Haard({ namen, children }) {
  const wie = namen.map((n) => n.trim()).filter(Boolean).slice(0, BAL.length)
  const maat = wie.length > 5 ? 84 : 104
  const stap = 600 / Math.max(5, wie.length)
  return (
    <div className="haard">
      <div className="kamer">
        <svg className="decor" viewBox="0 0 1600 900" aria-hidden="true">
          <path d="M-900 790 H2500 V1500 H-900 Z" fill="#2a1015" />
          <path d="M-900 784 H2500 V796 H-900 Z" fill="#6b3038" />
          {/* fireplace */}
          <path d="M826 470 H1454 V800 H826 Z" fill="#a8432f" />
          <path d="M826 500 H1454 M826 540 H1454 M826 580 H1454 M826 620 H1454 M826 660 H1454 M826 700 H1454 M826 740 H1454 M870 470 v30 M930 540 v-40 M870 540 v40 M900 580 v40 M860 620 v40 M910 660 v40 M870 700 v40 M900 740 v50 M1410 470 v30 M1350 540 v-40 M1410 540 v40 M1384 580 v40 M1424 620 v40 M1374 660 v40 M1412 700 v40 M1384 740 v50 M1010 470 v70 M1110 500 v40 M1210 470 v30 M1280 500 v40" stroke="#7f2f22" strokeWidth="4" />
          <path d="M940 800 V640 Q940 560 1140 560 Q1340 560 1340 640 V800 Z" fill="#1c0a0d" />
          <path d="M786 430 H1494 V462 H786 Z" fill="#f4e8d0" /><path d="M810 462 H1470 V478 H810 Z" fill="#d9c7a0" />
          <path d="M800 796 H1480 V822 H800 Z" fill="#d9c7a0" />
          {/* tree */}
          <ellipse cx="390" cy="842" rx="330" ry="24" fill="#1c0a0d" />
          <path d="M362 780 H418 V842 H362 Z" fill="#5b3222" />
          {TAK.slice().reverse().map(([w, top, y], i) => <path key={y} d={tier(w, top, y)} fill={i % 2 ? '#2f7355' : '#256247'} />)}
          <path d="M306 316 Q392 366 486 312 M232 470 Q392 540 556 464 M158 632 Q392 716 632 626" fill="none" stroke="#e0a63a" strokeWidth="6" strokeLinecap="round" />
          <path d="M390 62 l15 34 37 4 -28 25 8 37 -32 -19 -32 19 8 -37 -28 -25 37 -4 Z" fill="#e0a63a" />
          {[[96, 0, 1.25], [176, 3, 1], [560, 1, 1.05], [632, 4, 1.3]].map(([x, i, s]) => <Pakje key={x} i={i} x={x} y={852 - 58 * s} scale={s} />)}
          {/* candles on the mantelpiece */}
          {[822, 1450].map((x) => <g key={x}><path d={`M${x - 11} 372 h22 v58 h-22 Z`} fill="#d9c7a0" /><path d={`M${x} 338 q15 20 0 32 q-15 -12 0 -32`} fill="#ffd97a" /></g>)}
          {wie.map((n, i) => {
            const x = 1140 + (i - (wie.length - 1) / 2) * stap, s = Math.min(1, stap / 112)
            return (
              <g key={i} transform={`translate(${x} 474) scale(${s})`}>
                <path d="M-24 0 H24 V58 Q28 72 46 78 Q58 96 40 104 H0 Q-24 102 -24 76 Z" fill={PAPIER[i % PAPIER.length]} stroke="#1c0a0d" strokeOpacity=".35" strokeWidth="3" />
                <path d="M-30 -8 H30 V22 H-30 Z" fill="#f4e8d0" />
                <text y="13" textAnchor="middle" textLength={n.length > 7 ? 54 : undefined} lengthAdjust="spacingAndGlyphs" className="sok">{n}</text>
              </g>
            )
          })}
        </svg>
        <div className="gloed" />
        <div className="vuur">{VLAM.map(([kleur, d]) => <svg key={kleur} viewBox="0 0 200 200" aria-hidden="true"><path d={d} fill={kleur} /></svg>)}</div>
        <svg className="decor" viewBox="0 0 1600 900" aria-hidden="true">
          <g strokeLinecap="round" strokeWidth="26"><path d="M1040 780 L1236 752" stroke="#5b3222" /><path d="M1044 752 L1240 782" stroke="#744530" /></g>
        </svg>
        <Lampjes rest={0} /><Lampjes rest={1} /><Lampjes rest={2} />
        {wie.map((n, i) => (
          <div key={i} className="kerstbal" style={{ left: `${(BAL[i][0] - maat / 2) / 16}%`, top: `${(BAL[i][1] - maat / 2) / 9}%`, width: `${maat / 16}%`, height: `${maat / 9}%`, animationDelay: `${-i * 1.3}s` }}>
            {fotoVan(n) ? <img src={fotoVan(n)} alt={n} /> : <b style={{ background: PAPIER[i % PAPIER.length] }}>{n[0].toUpperCase()}</b>}
          </div>
        ))}
        <div className="wand">{children}</div>
      </div>
    </div>
  )
}

/** The waiting screen on top of the game. Any key or tap closes it. */
export function Wachten({ namen, onDicht }) {
  useEffect(() => {
    const open = Date.now()
    const dicht = (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat && Date.now() - open > 450) onDicht()
    }
    const soorten = ['keydown', 'click']
    soorten.forEach((s) => window.addEventListener(s, dicht, true))
    return () => soorten.forEach((s) => window.removeEventListener(s, dicht, true))
  }, [])
  return <div className="wachten"><Haard namen={namen}><h1>Vrolijk kerstfeest</h1><p>Druk op een knop om verder te gaan.</p></Haard></div>
}
