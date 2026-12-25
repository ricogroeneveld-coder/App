import { fotoVan } from './foto.js'

// Wrapped presents, cut from paper. Every player has a paper of their own.
export const PAPIER = ['#c23a2b', '#e0a63a', '#6fa8a0', '#e58f76', '#8a5a83', '#7d9b4e', '#d9c7a0', '#4f7cac', '#b5622f', '#9aa7b8', '#c7577a', '#5d8f6a']
const LINT = '#f4e8d0'
const DESSIN = [
  <path key="s" d="M2 30 L20 12 M2 48 L38 12 M12 56 L56 12 M30 56 L58 28 M48 56 L58 46" stroke={LINT} strokeOpacity=".5" strokeWidth="4" />,
  <g key="d" fill={LINT} fillOpacity=".6">{[[10, 22], [24, 30], [10, 40], [24, 48], [40, 22], [52, 32], [40, 42], [52, 50]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" />)}</g>,
  <path key="r" d="M2 24 H58 M2 36 H58 M2 48 H58 M14 14 V56 M46 14 V56" stroke={LINT} strokeOpacity=".45" strokeWidth="3" />,
  <path key="v" d="M10 24 v10 M5 29 h10 M46 22 v10 M41 27 h10 M14 44 v8 M10 48 h8 M48 42 v10 M43 47 h10" stroke={LINT} strokeOpacity=".7" strokeWidth="2" />,
  <path key="z" d="M2 26 l7 -6 7 6 7 -6 7 6 7 -6 7 6 7 -6 7 6 M2 42 l7 -6 7 6 7 -6 7 6 7 -6 7 6 7 -6 7 6" fill="none" stroke={LINT} strokeOpacity=".55" strokeWidth="2.6" />,
]

/** A present on a 60 x 60 field. */
export const Pakje = ({ i = 0, x = 0, y = 0, scale = 1, klas = '' }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}><g className={klas}>
    <path d="M2 16 H58 V58 H2 Z" fill={PAPIER[i % PAPIER.length]} />
    {DESSIN[i % DESSIN.length]}
    <path d="M26 16 H34 V58 H26 Z M2 34 H58 V40 H2 Z" fill={LINT} />
    <path d="M30 16 Q12 -2 12 9 Q14 16 30 16 Q46 16 48 9 Q48 -2 30 16 Z" fill="none" stroke={LINT} strokeWidth="4.5" strokeLinejoin="round" />
    <path d="M2 58 H58" stroke="#0c2a23" strokeOpacity=".5" strokeWidth="2" />
  </g></g>
)

const STIP = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] }
export const Steen = ({ n, rood, rolt, label }) => (
  <svg className={`steen ${rolt ? 'rolt' : ''}`} viewBox="0 0 100 100" role="img" aria-label={label || `${n} ogen`}>
    <rect x="3" y="3" width="94" height="94" rx="17" fill={rood ? '#c23a2b' : LINT} />
    {STIP[n].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="9.500" fill={rood ? LINT : '#143d33'} />)}
  </svg>
)

/** A round portrait, when we have one; with a paper hat for the player on turn. */
export function Portret({ naam, muts }) {
  const foto = fotoVan(naam)
  if (!foto) return null
  return (
    <span className="portret"><img src={foto} alt="" />
      {muts && <svg viewBox="0 0 100 70" aria-hidden="true"><path d="M12 54 Q22 8 62 6 Q88 8 92 34 Q76 22 70 26 Q80 40 82 54 Z" fill="#c23a2b" /><rect x="6" y="50" width="82" height="16" rx="8" fill="#f4e8d0" /><circle cx="91" cy="38" r="8" fill="#f4e8d0" /></svg>}
    </span>
  )
}
