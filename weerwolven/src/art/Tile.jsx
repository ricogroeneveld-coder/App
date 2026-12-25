// Delft blue: every role is a painted tile, every player a canal house.
const INK = '#1d3f94'
const CLAY = '#f5f2e8'
const line = { fill: 'none', stroke: INK, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
const wash = { fill: INK, fillOpacity: 0.22 }
const mid = { fill: INK, fillOpacity: 0.55 }
const solid = { fill: INK }

// Drawn on a 100 x 100 field.
const PICTURES = {
  weerwolf: (
    <g>
      <path d="M22 18 L36 34 Q50 27 64 34 L78 18 L79 47 L88 58 L76 62 Q70 76 58 81 L50 89 L42 81 Q30 76 24 62 L12 58 L21 47 Z" {...solid} />
      <path d="M27 27 L34 37 L27 44 Z M73 27 L66 37 L73 44 Z" fill={CLAY} fillOpacity="0.45" />
      <path d="M29 48 L43 53 L40 58 Q32 57 29 48 Z M71 48 L57 53 L60 58 Q68 57 71 48 Z" fill={CLAY} />
      <circle cx="38" cy="54" r="1.8" {...solid} /><circle cx="62" cy="54" r="1.8" {...solid} />
      <path d="M44 66 L56 66 L50 72 Z" fill={CLAY} />
      <path d="M50 72 V76 M36 74 Q43 79 50 76 Q57 79 64 74" fill="none" stroke={CLAY} strokeWidth="2" strokeLinecap="round" />
      <path d="M41 77 L43 82 L46 78 Z M59 77 L57 82 L54 78 Z" fill={CLAY} />
    </g>
  ),
  burger: (
    <g>
      <path d="M8 82 Q30 76 50 80 T92 81" {...line} />
      <path d="M38 80 L42 46 H58 L62 80 Z" {...wash} /><path d="M38 80 L42 46 H58 L62 80 Z" {...line} />
      <path d="M40 46 Q50 30 60 46 Z" {...mid} /><path d="M40 46 Q50 30 60 46 Z" {...line} />
      <path d="M36 62 H64" {...line} />
      <path d="M46 80 V70 Q50 65 54 70 V80 Z" {...solid} />
      <g transform="rotate(20 50 41)">
        <path d="M50 41 V8 M50 41 V74 M50 41 H17 M50 41 H83" {...line} />
        <path d="M50 10 H58 V34 H50 Z M50 72 H42 V48 H50 Z M81 41 V49 H57 V41 Z M19 41 V33 H43 V41 Z" {...wash} />
        <path d="M50 10 H58 V34 H50 M50 72 H42 V48 H50 M81 41 V49 H57 V41 M19 41 V33 H43 V41 M50 18 H58 M50 26 H58 M50 64 H42 M50 56 H42 M73 41 V49 M65 41 V49 M27 41 V33 M35 41 V33" {...line} strokeWidth="1.2" />
      </g>
      <circle cx="50" cy="41" r="3" {...solid} />
      <path d="M12 82 q2 -7 4 0 M20 80 q2 -7 4 0 M78 81 q2 -7 4 0 M86 82 q2 -6 4 0" {...line} strokeWidth="1.4" />
    </g>
  ),
  ziener: (
    <g>
      <path d="M8 46 Q50 6 92 46 Q50 86 8 46 Z" {...wash} /><path d="M8 46 Q50 6 92 46 Q50 86 8 46 Z" {...line} />
      <circle cx="50" cy="46" r="18" {...mid} /><circle cx="50" cy="46" r="18" {...line} />
      <circle cx="50" cy="46" r="8.5" {...solid} /><circle cx="54" cy="42" r="2.8" fill={CLAY} />
      <path d="M50 14 V5 M31 19 L26 11 M69 19 L74 11 M16 30 L9 24 M84 30 L91 24" {...line} />
      <path d="M50 78 V92 M38 76 L34 86 M62 76 L66 86" {...line} />
      <circle cx="50" cy="94" r="1.8" {...solid} /><circle cx="33" cy="89" r="1.6" {...solid} /><circle cx="67" cy="89" r="1.6" {...solid} />
    </g>
  ),
  heks: (
    <g>
      <path d="M20 48 Q14 84 38 86 H62 Q86 84 80 48 Z" {...mid} /><path d="M20 48 Q14 84 38 86 H62 Q86 84 80 48" {...line} />
      <ellipse cx="50" cy="48" rx="33" ry="7" fill={CLAY} /><ellipse cx="50" cy="48" rx="33" ry="7" {...line} />
      <ellipse cx="50" cy="49" rx="25" ry="4" {...solid} />
      <path d="M30 86 L26 94 M70 86 L74 94" {...line} strokeWidth="4" />
      <path d="M17 56 Q8 60 12 68 M83 56 Q92 60 88 68" {...line} />
      <path d="M38 40 Q30 32 38 25 T38 10 M52 38 Q45 29 52 21 T51 6 M65 40 Q58 33 65 26 T64 14" {...line} />
      <circle cx="44" cy="34" r="2.4" {...line} strokeWidth="1.4" /><circle cx="59" cy="31" r="3.2" {...line} strokeWidth="1.4" /><circle cx="31" cy="33" r="1.6" {...solid} />
      <path d="M50 60 L52.5 66 L59 66.5 L54 70.500 L55.500 77 L50 73.500 L44.500 77 L46 70.500 L41 66.500 L47.500 66 Z" fill={CLAY} />
    </g>
  ),
  jager: (
    <g>
      <path d="M12 34 Q34 88 76 62 Q88 54 86 38 L74 40 Q74 50 66 53 Q38 66 24 30 Z" {...mid} />
      <path d="M12 34 Q34 88 76 62 Q88 54 86 38 L74 40 Q74 50 66 53 Q38 66 24 30 Z" {...line} />
      <path d="M69 41 Q80 30 92 36 Q82 42 69 41 Z" {...solid} />
      <path d="M9 34 L25 28" {...line} strokeWidth="4" />
      <path d="M27 58 L38 47 M58 71 L55 57" {...line} />
      <path d="M30 57 Q28 20 50 12 Q72 14 61 58" {...line} strokeWidth="1.6" />
      <path d="M50 12 q-6 -5 -9 1 q4 3 9 -1 q6 -5 9 1 q-4 3 -9 -1" {...solid} />
      <path d="M44 80 l4 9 l3 -8 M50 78 l6 9 l1 -9" {...line} strokeWidth="1.4" />
    </g>
  ),
  cupido: (
    <g>
      <path d="M50 82 Q14 58 18 36 Q22 20 37 23 Q46 25 50 35 Q54 25 63 23 Q78 20 82 36 Q86 58 50 82 Z" {...wash} />
      <path d="M50 82 Q14 58 18 36 Q22 20 37 23 Q46 25 50 35 Q54 25 63 23 Q78 20 82 36 Q86 58 50 82 Z" {...line} />
      <path d="M26 38 Q28 29 37 30" {...line} strokeWidth="1.4" />
      <path d="M8 78 L34 60 M66 38 L90 21" {...line} strokeWidth="3" />
      <path d="M94 18 L80 21 L88 32 Z" {...solid} />
      <path d="M8 78 L4 70 M8 78 L14 86 M15 73 L11 65 M15 73 L21 81" {...line} />
      <path d="M34 60 L66 38" {...line} strokeDasharray="2 5" strokeWidth="1.6" />
    </g>
  ),
  meisje: (
    <g>
      <path d="M18 90 V30 Q18 8 50 8 Q82 8 82 30 V90 Z" {...mid} /><path d="M18 90 V30 Q18 8 50 8 Q82 8 82 30 V90 Z" {...line} />
      <path d="M34 90 V32 M66 90 V32 M18 60 H34 M66 60 H82" {...line} strokeWidth="1.2" />
      <path d="M50 24 A13 13 0 0 1 58 47 L63 74 H37 L42 47 A13 13 0 0 1 50 24 Z" fill={CLAY} /><path d="M50 24 A13 13 0 0 1 58 47 L63 74 H37 L42 47 A13 13 0 0 1 50 24 Z" {...line} />
      <path d="M38.500 37 Q50 28 61.500 37 Q50 46 38.500 37 Z" {...wash} /><path d="M38.500 37 Q50 28 61.500 37 Q50 46 38.500 37 Z" {...line} strokeWidth="1.5" />
      <circle cx="50" cy="37" r="4" {...solid} />
      <path d="M41 31 l-2 -3 M50 29 v-3 M59 31 l2 -3" {...line} strokeWidth="1.2" />
    </g>
  ),
  beschermer: (
    <g>
      <path d="M50 8 Q66 18 84 17 Q87 62 50 92 Q13 62 16 17 Q34 18 50 8 Z" {...wash} /><path d="M50 8 Q66 18 84 17 Q87 62 50 92 Q13 62 16 17 Q34 18 50 8 Z" {...line} />
      <path d="M50 17 Q63 25 76 25 Q77 58 50 81 Q23 58 24 25 Q37 25 50 17 Z" {...line} strokeWidth="1.3" />
      <path d="M50 17 Q63 25 76 25 Q76.500 38 71 50 H50 Z M50 50 V81 Q35 68 29 50 Z" {...mid} />
      <path d="M36 32 l2 5 5 .5 -4 3.500 1 5 -4 -3 -4 3 1 -5 -4 -3.500 5 -.5 Z" {...solid} />
      <path d="M61 58 l2 5 5 .5 -4 3.500 1 5 -4 -3 -4 3 1 -5 -4 -3.500 5 -.5 Z" {...solid} transform="translate(-1 -4) scale(.98)" />
    </g>
  ),
  oudste: (
    <g>
      <path d="M50 6 V14" {...line} /><circle cx="50" cy="6" r="3.500" {...line} />
      <path d="M36 24 Q38 13 50 13 Q62 13 64 24 Z" {...solid} />
      <path d="M32 24 H68 L72 32 H28 Z" {...mid} /><path d="M32 24 H68 L72 32 H28 Z" {...line} />
      <path d="M31 32 H69 L65 76 H35 Z" {...wash} /><path d="M31 32 H69 L65 76 H35 Z" {...line} />
      <path d="M44 32 L45 76 M56 32 L55 76" {...line} strokeWidth="1.2" />
      <path d="M50 44 Q60 55 55 64 Q50 69 45 64 Q40 56 50 44 Z" {...solid} /><path d="M50 55 Q54 60 50 64 Q46 60 50 55 Z" fill={CLAY} />
      <path d="M31 76 H69 L72 85 H28 Z" {...solid} />
      <path d="M22 44 L13 40 M21 55 H10 M23 66 L14 71 M78 44 L87 40 M79 55 H90 M77 66 L86 71" {...line} />
    </g>
  ),
  gek: (
    <g>
      <path d="M26 62 Q24 34 8 34 Q14 16 34 26 Q42 30 50 44 Q58 30 66 26 Q86 16 92 34 Q76 34 74 62 Z" {...mid} />
      <path d="M50 44 Q40 6 58 6 Q64 20 60 34 Q54 40 50 44 Z" {...wash} />
      <path d="M26 62 Q24 34 8 34 Q14 16 34 26 Q42 30 50 44 Q58 30 66 26 Q86 16 92 34 Q76 34 74 62 Z M50 44 Q40 6 58 6 Q64 20 60 34" {...line} />
      <path d="M50 44 V62 Q38 60 26 62 Q24 34 8 34 Q14 16 34 26 Q42 30 50 44 Z" {...solid} fillOpacity=".5" />
      <circle cx="8" cy="38" r="4.500" fill={CLAY} /><circle cx="8" cy="38" r="4.500" {...line} />
      <circle cx="92" cy="38" r="4.500" fill={CLAY} /><circle cx="92" cy="38" r="4.500" {...line} />
      <circle cx="59" cy="5" r="4.500" fill={CLAY} /><circle cx="59" cy="5" r="4.500" {...line} />
      <path d="M22 62 L30 72 L40 63 L50 74 L60 63 L70 72 L78 62 Z" fill={CLAY} /><path d="M22 62 L30 72 L40 63 L50 74 L60 63 L70 72 L78 62 Z" {...line} />
      <path d="M36 82 Q50 96 64 82" {...line} strokeWidth="2.600" /><circle cx="35" cy="81" r="1.800" {...solid} /><circle cx="65" cy="81" r="1.800" {...solid} />
    </g>
  ),
  hart: (
    <g>
      <path d="M50 84 Q10 58 14 34 Q18 16 35 19 Q46 21 50 33 Q54 21 65 19 Q82 16 86 34 Q90 58 50 84 Z" fill="#b8301f" />
      <path d="M23 37 Q25 27 35 28" fill="none" stroke={CLAY} strokeWidth="2.500" strokeLinecap="round" />
    </g>
  ),
  leeg: (
    <g>
      <path d="M50 14 V86 M14 50 H86" {...line} strokeWidth="1.2" />
      <path d="M50 50 Q36 30 50 14 Q64 30 50 50 Q36 70 50 86 Q64 70 50 50 Q30 36 14 50 Q30 64 50 50 Q70 36 86 50 Q70 64 50 50" {...wash} />
      <path d="M50 50 Q36 30 50 14 Q64 30 50 50 Q36 70 50 86 Q64 70 50 50 Q30 36 14 50 Q30 64 50 50 Q70 36 86 50 Q70 64 50 50" {...line} />
      <circle cx="50" cy="50" r="5" {...solid} />
      <circle cx="28" cy="28" r="2" {...solid} /><circle cx="72" cy="28" r="2" {...solid} /><circle cx="28" cy="72" r="2" {...solid} /><circle cx="72" cy="72" r="2" {...solid} />
    </g>
  ),
}

/** The "ox head" corner ornament found on seventeenth-century tiles. */
const Corner = ({ turn }) => (
  <g transform={`rotate(${turn} 70 70)`}>
    <path d="M3 3 H25 Q19 7 18 12 Q26 10 28 16 Q22 21 16 17 Q20 26 14 28 Q9 25 11 18 Q7 19 3 25 Z" fill={INK} fillOpacity="0.8" />
    <path d="M9 9 L14 14" stroke={CLAY} strokeWidth="1.6" strokeLinecap="round" />
  </g>
)

export function Tile({ name, className = '', label }) {
  return (
    <svg viewBox="0 0 140 140" className={`tegel ${className}`} role="img" aria-label={label || name}>
      <rect width="140" height="140" rx="2.500" fill={CLAY} />
      {[0, 90, 180, 270].map((t) => <Corner key={t} turn={t} />)}
      <svg x="22" y="20" width="96" height="100" viewBox="0 0 100 100" overflow="visible">{PICTURES[name] || PICTURES.leeg}</svg>
      <path d="M0 96 L22 90 L30 104 M140 34 L126 41 L121 32" fill="none" stroke={INK} strokeOpacity="0.1" strokeWidth="0.7" />
      <rect x="0.750" y="0.750" width="138.500" height="138.500" rx="2" fill="none" stroke={INK} strokeOpacity="0.28" strokeWidth="1.500" />
    </svg>
  )
}

// Five gable types on a 100-wide house; the ground is y = 150.
const GABLES = [
  'M10 150 V58 H20 V46 H30 V34 H40 V22 H60 V34 H70 V46 H80 V58 H90 V150 Z', // trapgevel
  'M10 150 V60 Q26 58 28 40 Q30 20 50 18 Q70 20 72 40 Q74 58 90 60 V150 Z', // klokgevel
  'M10 150 V62 H16 Q28 60 30 46 V28 H36 Q50 10 64 28 H70 V46 Q72 60 84 62 H90 V150 Z', // halsgevel
  'M10 150 V60 L42 24 V16 H58 V24 L90 60 V150 Z', // tuitgevel
  'M10 150 V44 H6 V36 H94 V44 H90 V150 Z', // lijstgevel
]

/** One player's house. Colours come from CSS, so day and night can cross-fade. */
export function House({ kind = 0 }) {
  const k = kind % GABLES.length
  const wide = kind >= 5
  const win = (x, y, w = 16, h = 20) => (
    <g key={`${x}-${y}`}>
      <rect className="ruit" x={x} y={y} width={w} height={h} />
      <path className="lijn dun" d={`M${x} ${y} h${w} v${h} h${-w} Z M${x + w / 2} ${y} v${h} M${x} ${y + h / 2} h${w}`} />
    </g>
  )
  return (
    <g>
      <path className="gevel" d={GABLES[k]} />
      <path className="lijn" d={GABLES[k]} />
      {k === 4 ? win(42, 52, 16, 14) : win(43, 38, 14, 14)}
      {wide ? [win(20, 74, 24, 20), win(56, 74, 24, 20)] : [win(18, 74), win(42, 74), win(66, 74)]}
      <path className="lijn dun" d="M10 104 H90" />
      <path className="deur" d={wide ? 'M40 150 V122 Q50 112 60 122 V150 Z' : 'M58 150 V118 H80 V150 Z'} />
      <path className="lijn dun" d={wide ? 'M40 150 V122 Q50 112 60 122 V150' : 'M58 150 V118 H80 V150'} />
      {wide ? [win(18, 116, 14, 18), win(68, 116, 14, 18)] : win(20, 116, 26, 18)}
    </g>
  )
}
