import { ControlDescription, DescriptionCell, DescriptionColumn } from '../types'
import { cellLabel, describeRow, splitRef } from './controlDescriptions'

/**
 * SVG drawings of the IOF control description symbols.
 *
 * Drawn for this app to follow the symbol forms in the IOF "International Specification for
 * Control Descriptions" (2024). They are our own drawings of those forms, not copied from
 * the specification's artwork files or from any other program.
 *
 * Symbols are keyed by the IOF 2004 IDs that Purple Pen stores (e.g. "11.8SE" for "south-east
 * end", which the 2024 specification numbers 12.7). Cell symbols are drawn on a 100 × 100
 * grid; directional symbols are drawn once facing north and rotated to the ref's direction.
 * Everything is drawn in `currentColor`, so symbols follow the surrounding text colour.
 */

type Pt = [number, number]

const line = (x1: number, y1: number, x2: number, y2: number, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${extra}/>`
const path = (d: string, extra = '') => `<path d="${d}"${extra}/>`
const filled = (d: string) => `<path d="${d}" fill="currentColor" stroke="none"/>`
const circle = (cx: number, cy: number, r: number, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}"${extra}/>`
const dot = (cx: number, cy: number, r: number) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" stroke="none"/>`
const dots = (points: Pt[], r: number) => points.map(([x, y]) => dot(x, y, r)).join('')
const rect = (x: number, y: number, w: number, h: number, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"${extra}/>`
/** Filled triangle, centred on (cx, cy) with side `s`, pointing up */
const triangle = (cx: number, cy: number, s: number) => {
  const h = (s * Math.sqrt(3)) / 2
  return filled(
    `M${cx},${cy - (2 * h) / 3} L${cx + s / 2},${cy + h / 3} L${cx - s / 2},${cy + h / 3} Z`
  )
}
/** Draw `body` rotated about the centre of the cell */
const rotated = (degrees: number, body: string) =>
  `<g transform="rotate(${degrees} 50 50)">${body}</g>`
const thin = ' stroke-width="3.5"'
const white = ' fill="#fff"'
const dashed = (pattern: string) => ` stroke-dasharray="${pattern}"`

/** A water wave ("~~~") along y from x1 to x2, `humps` half-waves of amplitude `a` */
const wave = (x1: number, x2: number, y: number, humps: number, a: number, extra = '') => {
  const step = (x2 - x1) / humps
  let d = `M${x1},${y} Q${x1 + step / 2},${y - 2 * a} ${x1 + step},${y}`
  for (let i = 2; i <= humps; i++) d += ` T${x1 + i * step},${y}`
  return path(d, extra)
}
/** Dots evenly spaced from one point to another, inclusive */
const dottedLine = ([x1, y1]: Pt, [x2, y2]: Pt, n: number, r: number) =>
  dots(
    Array.from(
      { length: n },
      (_, i) => [x1 + ((x2 - x1) * i) / (n - 1), y1 + ((y2 - y1) * i) / (n - 1)] as Pt
    ),
    r
  )
/** Points evenly spaced around a circle */
const ring = (cx: number, cy: number, r: number, n: number, start = -90): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((start + (360 * i) / n) * Math.PI) / 180
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt
  })
/** A diamond outline as points, centre (50, 50) with half-diagonal `r` */
const diamondPoints = (r: number, perSide: number): Pt[] => {
  const corners: Pt[] = [
    [50, 50 - r],
    [50 + r, 50],
    [50, 50 + r],
    [50 - r, 50],
  ]
  const out: Pt[] = []
  corners.forEach((c, i) => {
    const n = corners[(i + 1) % 4]
    for (let k = 0; k < perSide; k++)
      out.push([c[0] + ((n[0] - c[0]) * k) / perSide, c[1] + ((n[1] - c[1]) * k) / perSide])
  })
  return out
}
/** Contour line on the left of terrace and spur, ")" */
const contourBracket = path('M27,18 C35,36 35,64 27,82')

/** Column C: which of several similar features (directional ones are in DIRECTIONAL) */
const WHICH: Record<string, string> = {
  '0.3': line(26, 36, 74, 36) + dot(50, 36, 7) + line(26, 64, 74, 64), // upper
  '0.4': line(26, 36, 74, 36) + line(26, 64, 74, 64) + dot(50, 64, 7), // lower
  '0.5': line(30, 26, 30, 74) + line(50, 26, 50, 74) + dot(50, 50, 7) + line(70, 26, 70, 74), // middle
}

/** Column D (and E when it holds a second feature): features */
const FEATURES: Record<string, string> = {
  // Landforms
  // terrace
  '1.1':
    contourBracket +
    path('M38,22 L58,22 C72,22 76,32 76,42 C76,54 68,62 56,62 L48,62 C40,62 38,70 38,80'),
  // spur
  '1.2':
    contourBracket +
    path('M38,20 C40,34 46,40 58,40 L68,40 C78,40 78,56 68,56 L58,56 C46,56 40,64 38,80'),
  '1.3': path('M16,78 C30,78 33,70 35,50 C38,18 62,18 65,50 C67,70 70,78 84,78'), // re-entrant
  // earth bank
  '1.4':
    path('M16,38 Q50,62 84,38') +
    line(30, 45, 27, 58) +
    line(43, 49, 42, 62) +
    line(57, 49, 58, 62) +
    line(70, 45, 73, 58),
  // quarry
  '1.5':
    // Arc centred on (50, 55.4), radius 26, with ticks pointing inwards
    path('M30,72 A26,26 0 1 1 70,72') +
    line(30, 72, 38, 66) +
    line(70, 72, 62, 66) +
    line(50, 29.4, 50, 40) +
    line(31.6, 37, 39, 44.4) +
    line(68.4, 37, 61, 44.4),
  '1.6': line(18, 50, 82, 50) + [32, 44, 56, 68].map(x => line(x, 38, x, 62)).join(''), // earth wall
  '1.7': path('M34,82 L50,18 L66,82'), // erosion gully
  // small erosion gully
  '1.8': line(32, 20, 80, 68) + line(20, 32, 68, 80) + dottedLine([28, 30], [70, 72], 6, 3),
  '1.9': '<ellipse cx="50" cy="50" rx="30" ry="18"/>', // hill
  '1.10': dot(50, 50, 13), // knoll
  '1.11': path('M38,22 C50,38 50,62 38,78') + path('M62,22 C50,38 50,62 62,78'), // saddle
  '1.12':
    '<ellipse cx="50" cy="50" rx="30" ry="20"/>' + line(20, 50, 34, 50) + line(80, 50, 66, 50), // depression
  '1.13': path('M30,28 C30,84 70,84 70,28'), // small depression
  '1.14': path('M30,24 L50,76 L70,24'), // pit
  // broken ground
  '1.15': [
    [34, 32],
    [66, 32],
    [50, 64],
  ]
    .map(([x, y]) =>
      path(`M${x - 9},${y - 7} C${x - 9},${y + 11} ${x + 9},${y + 11} ${x + 9},${y - 7}`)
    )
    .join(''),
  // ant hill
  '1.16': line(50, 20, 50, 80) + line(20, 50, 80, 50) + line(29, 29, 71, 71) + line(71, 29, 29, 71),

  // Rock and boulders
  '2.1': line(22, 40, 78, 40) + [24, 42, 60, 78].map(x => line(x, 40, x, 56)).join(''), // cliff
  '2.2': filled('M50,14 C52,30 60,66 61,82 L39,82 C40,66 48,30 50,14 Z'), // rock pillar
  '2.3': path('M44,16 C62,36 60,62 42,84') + path('M72,38 L32,50 L72,62'), // cave
  '2.4': triangle(50, 56, 46), // boulder
  // boulder field
  '2.5':
    triangle(36, 30, 17) +
    triangle(64, 30, 17) +
    triangle(50, 50, 17) +
    triangle(36, 70, 17) +
    triangle(64, 70, 17),
  '2.6': triangle(41, 54, 38) + triangle(62, 60, 30), // boulder cluster
  // stony ground
  '2.7': dots(
    [30, 40, 50, 60, 70].flatMap(y => [26, 35.6, 45.2, 54.8, 64.4, 74].map(x => [x, y] as Pt)),
    2.8
  ),
  // bare rock
  '2.8': ring(50, 50, 1, 8)
    .map((_, i) => {
      const a = ((i * 45 - 90) * Math.PI) / 180
      const inner = i % 2 ? 12 : 9
      return line(
        50 + inner * Math.cos(a),
        50 + inner * Math.sin(a),
        50 + 28 * Math.cos(a),
        50 + 28 * Math.sin(a)
      )
    })
    .join(''),
  '2.9': path('M32,22 L44,22 L44,78 L32,78') + path('M68,22 L56,22 L56,78 L68,78'), // narrow passage
  '2.10': path('M24,28 L36,28 L36,74 L64,74 L64,28 L76,28'), // trench

  // Water and marsh
  '3.1': '<ellipse cx="50" cy="50" rx="31" ry="20"/>' + wave(35, 65, 52, 3, 6), // lake
  '3.2': wave(30, 70, 26, 4, 5) + path('M32,44 C32,84 68,84 68,44'), // pond
  '3.3': wave(30, 70, 26, 4, 5) + path('M34,42 L50,80 L66,42'), // water hole
  '3.4': rotated(45, wave(14, 86, 50, 5, 8)), // watercourse
  // ditch (minor water channel)
  '3.5': rotated(
    45,
    wave(22, 78, 50, 4, 6) +
      line(20, 34, 80, 34, thin + dashed('9 6')) +
      line(20, 66, 80, 66, thin + dashed('9 6'))
  ),
  '3.6': dottedLine([30, 26], [72, 74], 6, 3.5), // narrow marsh
  // marsh
  '3.7':
    line(40, 24, 60, 24) +
    line(30, 37, 70, 37) +
    line(24, 50, 76, 50) +
    line(30, 63, 70, 63) +
    line(40, 76, 60, 76),
  // firm ground in marsh
  '3.8':
    line(26, 24, 74, 24) +
    line(26, 76, 74, 76) +
    [37, 50, 63].map(y => line(26, y, 34, y) + line(66, y, 74, y)).join('') +
    path('M44,34 L40,34 L40,66 L44,66') +
    path('M56,34 L60,34 L60,66 L56,66'),
  '3.9': circle(50, 36, 15) + wave(34, 66, 70, 3, -5), // well
  '3.10': rotated(
    50,
    path('M30,50 C18,50 18,34 28,32 C36,30 40,40 34,46') + wave(30, 82, 50, 4, 7)
  ), // spring
  '3.11': wave(30, 70, 26, 4, 5) + rect(32, 42, 36, 30), // water tank / trough

  // Vegetation
  '4.1': path('M50,24 L76,50 L50,76 L24,50 Z'), // open land
  '4.2': dots(diamondPoints(26, 3), 3), // semi-open land
  '4.3': path('M34,22 L48,42 L76,42 L50,76 L22,50 Z'), // forest corner
  '4.4': dots(ring(50, 50, 25, 12), 3), // clearing
  // thicket
  '4.5': rotated(45, [32, 44, 56, 68].map(c => line(c, 24, c, 76) + line(24, c, 76, c)).join('')),
  // linear thicket
  '4.6':
    line(24, 76, 76, 24) +
    [
      [31, 69],
      [50, 50],
      [69, 31],
    ]
      .map(([x, y]) => circle(x, y, 7, white))
      .join(''),
  '4.7': dottedLine([32, 22], [70, 50], 5, 3.2) + dottedLine([70, 50], [32, 78], 5, 3.2), // vegetation boundary
  '4.8': path('M28,66 L40,22 L50,44 L60,22 L72,66 Z') + line(43, 66, 43, 80) + line(57, 66, 57, 80), // copse
  '4.9': path('M50,18 L62,64 L38,64 Z') + line(50, 64, 50, 82), // prominent tree
  '4.10': circle(50, 50, 24) + line(33, 33, 67, 67) + line(67, 33, 33, 67), // root stock / tree stump

  // Man-made features
  '5.1': line(26, 74, 74, 26, ' stroke-width="7"'), // road
  '5.2': line(26, 74, 74, 26, dashed('13 8')), // track / path
  '5.3': dottedLine([22, 70], [66, 26], 8, 2.6) + dottedLine([34, 78], [78, 34], 8, 2.6), // ride
  // bridge
  '5.4': rotated(
    -45,
    line(36, 42, 64, 42) +
      line(36, 58, 64, 58) +
      line(36, 42, 28, 32) +
      line(64, 42, 72, 32) +
      line(36, 58, 28, 68) +
      line(64, 58, 72, 68)
  ),
  // power line
  '5.5': rotated(-45, line(16, 50, 84, 50) + [40, 56, 72].map(x => line(x, 38, x, 62)).join('')),
  // pylon
  '5.6': rotated(
    -45,
    line(16, 50, 84, 50) + circle(50, 50, 12, white) + line(50, 38, 50, 62) + line(38, 50, 62, 50)
  ),
  // tunnel
  '5.7':
    line(24, 42, 76, 42) +
    line(24, 58, 76, 58) +
    path('M42,28 L50,42 L58,28') +
    path('M42,72 L50,58 L58,72'),
  '5.8':
    line(24, 76, 76, 24) +
    dots(
      [
        [33, 67],
        [50, 50],
        [67, 33],
      ],
      6
    ), // wall
  // fence
  '5.9':
    path('M30,80 L30,66 L74,28') +
    [
      [40, 57],
      [51, 48],
      [62, 38],
    ]
      .map(([x, y]) => line(x, y, x, y + 13))
      .join(''),
  '5.10': line(44, 26, 44, 74) + line(56, 26, 56, 74) + line(24, 50, 44, 50) + line(56, 50, 76, 50), // crossing point
  '5.11': filled('M30,30 L70,30 L70,70 L30,70 Z'), // building
  // paved area
  '5.12':
    rect(28, 28, 44, 44) +
    line(28, 50, 50, 28, thin) +
    line(28, 72, 72, 28, thin) +
    line(50, 72, 72, 50, thin) +
    line(28, 61, 61, 28, thin) +
    line(39, 72, 72, 39, thin),
  // ruin
  '5.13':
    path('M28,42 L28,28 L42,28') +
    path('M58,28 L72,28 L72,42') +
    path('M72,58 L72,72 L58,72') +
    path('M42,72 L28,72 L28,58'),
  // prominent line feature (pipeline)
  '5.14': rotated(
    -45,
    line(16, 50, 84, 50) +
      [38, 54, 70].map(x => path(`M${x - 9},40 L${x},50 L${x - 9},60`)).join('')
  ),
  '5.15': line(30, 26, 70, 26) + line(50, 26, 50, 78), // tower
  '5.16': path('M40,78 L40,26 L66,26'), // shooting platform
  '5.17': circle(50, 50, 22) + dot(50, 50, 6), // boundary stone / cairn
  '5.18': line(50, 26, 50, 76) + path('M38,38 L50,26 L62,38') + line(38, 76, 62, 76), // fodder rack
  '5.19': circle(50, 50, 25) + path('M50,27 L30,62 L70,62 Z'), // charcoal burning ground / platform
  '5.20': path('M38,74 L50,22 L62,74') + line(30, 76, 70, 76), // monument / statue
  '5.23': line(28, 28, 72, 28) + line(38, 28, 38, 76) + line(62, 28, 62, 76), // canopy (2024 5.21)
  '5.24': path('M26,72 L38,72 L38,60 L50,60 L50,48 L62,48 L62,36 L74,36'), // stairway (2024 5.22)
  // out-of-bounds area (2024 5.23)
  '5.25':
    rect(26, 26, 48, 48, ' stroke-width="6"') +
    ring(50, 50, 9, 5)
      .map(([x, y]) => circle(x, y, 7, thin))
      .join('') +
    circle(50, 50, 8, white + ' stroke="none"') +
    dot(50, 50, 3),
  // railway (2024 5.24)
  '5.26': rotated(
    -45,
    line(16, 44, 84, 44) +
      line(16, 56, 84, 56) +
      [22, 31, 40, 49, 58, 67, 76].map(x => line(x, 36, x, 64, thin)).join('')
  ),

  // Prominent features / special items
  '6.1': line(30, 30, 70, 70) + line(70, 30, 30, 70),
  '6.2': circle(50, 50, 22),
}

/** Column E: appearance */
const APPEARANCES: Record<string, string> = {
  '8.1': path('M26,58 Q50,36 74,58'), // low
  '8.2': path('M26,42 Q50,64 74,42'), // shallow
  '8.3': path('M28,24 C38,24 40,30 40,42 L40,60 C40,82 60,82 60,60 L60,42 C60,30 62,24 72,24'), // deep
  '8.4': [30, 40, 50, 60, 70]
    .map(c => line(c, 26, c, 74, thin) + line(26, c, 74, c, thin))
    .join(''), // overgrown
  // open
  '8.5': dots(
    [30, 43.3, 56.7, 70]
      .flatMap(
        t =>
          [
            [t, 28],
            [t, 72],
            [28, t],
            [72, t],
          ] as Pt[]
      )
      .filter((p, i, all) => all.findIndex(q => q[0] === p[0] && q[1] === p[1]) === i),
    3
  ),
  '8.6': triangle(37, 38, 20) + triangle(63, 38, 20) + triangle(50, 62, 20), // rocky / stony
  '8.7': line(34, 36, 66, 36) + line(34, 50, 66, 50) + line(34, 64, 66, 64), // marshy
  // sandy
  '8.8': dots(
    Array.from({ length: 64 }, (_, i) => {
      const col = i % 8
      const row = Math.floor(i / 8)
      return [28 + col * 6.3 + (row % 2) * 3, 28 + row * 6.3 + ((col * 7) % 3) - 1] as Pt
    }),
    1.7
  ),
  '8.9': path('M50,16 L62,38 L38,38 Z') + path('M50,30 L66,60 L34,60 Z') + line(50, 60, 50, 80), // needle leaved
  // broad leaved
  '8.10':
    path(
      ring(50, 40, 16, 5)
        .map(([x, y], i, pts) => {
          const [nx, ny] = pts[(i + 1) % pts.length]
          return `${i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)} ` : ''}A10,10 0 1 1 ${nx.toFixed(1)},${ny.toFixed(1)}`
        })
        .join(' ') + ' Z'
    ) + line(50, 56, 50, 80),
  '8.11': path('M32,78 L32,46 C32,26 54,24 62,42 L70,62') + path('M58,60 L70,62 L72,50'), // ruined
}

/** Column F: combinations and bend */
const COMBINATIONS: Record<string, string> = {
  '10.1': line(26, 26, 74, 74) + line(74, 26, 26, 74), // crossing
  '10.2': line(30, 24, 50, 52) + line(72, 24, 36, 78), // junction
  '11.7': path('M64,20 C50,32 38,44 36,50 C38,56 50,68 64,80'), // bend (2024 11.1, column F)
}
COMBINATIONS['10.1single'] = COMBINATIONS['10.1']
COMBINATIONS['10.2single'] = COMBINATIONS['10.2']

/** Column G (non-directional): location of the control flag */
const LOCATIONS: Record<string, string> = {
  '11.9': line(36, 22, 36, 78) + line(64, 22, 64, 78) + dot(50, 30, 6), // upper part
  '11.10': line(36, 22, 36, 78) + line(64, 22, 64, 78) + dot(50, 70, 6), // lower part
  '11.11': path('M36,80 L36,44 L64,44 L64,80') + dot(50, 28, 6), // top
  '11.12': path('M30,66 L30,38 L70,38 L70,66') + dot(50, 56, 6), // beneath
  '11.13': path('M36,20 L36,78 L70,78') + dot(50, 64, 6), // foot (no direction)
  '11.15': line(26, 32, 74, 32) + line(26, 68, 74, 68) + dot(50, 50, 6), // between
}
LOCATIONS['11.15single'] = LOCATIONS['11.15']

/** Column H: other information */
const OTHER_INFO: Record<string, string> = {
  '12.1': filled(
    'M42,24 L58,24 L58,42 L76,42 L76,58 L58,58 L58,76 L42,76 L42,58 L24,58 L24,42 L42,42 Z'
  ), // first aid
  '12.2': '<ellipse cx="50" cy="30" rx="22" ry="5"/>' + path('M28,30 L34,74 Q50,80 66,74 L72,30'), // refreshments
  // Radio control: in the 2004 standard but not the 2024 one; a mast with radio waves
  '12.3':
    line(50, 42, 50, 80) +
    dot(50, 40, 5) +
    path('M38,29 A16,16 0 0 0 38,51') +
    path('M62,29 A16,16 0 0 1 62,51'),
  // manned control
  '12.4':
    dot(50, 24, 8) +
    line(50, 32, 50, 58) +
    line(34, 48, 50, 40) +
    line(66, 48, 50, 40) +
    line(50, 58, 38, 78) +
    line(50, 58, 62, 78),
}

/** Symbols drawn facing north, rotated to the ref's direction */
const DIRECTIONAL: Record<string, string> = {
  // Column C: northern / north-eastern … (0.1 takes N/E/S/W, 0.2 takes NE/SE/SW/NW)
  '0.1': line(50, 80, 50, 20) + path('M36,34 L50,20 L64,34'),
  '0.2': line(50, 80, 50, 20) + path('M36,34 L50,20 L64,34'),
  // Column G
  '11.1': circle(50, 58, 22) + dot(50, 24, 5), // side
  '11.2': circle(50, 54, 24) + line(50, 20, 50, 40), // edge
  '11.3': circle(50, 50, 26) + dot(50, 34, 5), // part
  '11.4': path('M26,56 L50,32 L74,56') + dot(50, 46, 5), // inside corner
  '11.5': path('M26,66 L50,42 L74,66') + dot(50, 28, 5), // outside corner
  '11.6': path('M38,78 L50,36 L62,78') + dot(50, 22, 5), // tip
  '11.8': line(50, 30, 50, 80) + line(36, 30, 64, 30), // end
}

/** Foot with a direction (2024 12.12): the feature with an upright "L" on that side */
function directionalFoot(direction: string | undefined): string {
  const degrees = direction ? (ROTATION[direction] ?? 0) : 0
  const a = ((degrees - 90) * Math.PI) / 180
  const lx = 50 + 34 * Math.cos(a)
  const ly = 52 + 34 * Math.sin(a)
  return circle(50, 52, 20) + path(`M${(lx - 5).toFixed(1)},${(ly - 8).toFixed(1)} l0,14 l11,0`)
}

const ROTATION: Record<string, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
}

const BY_COLUMN: Record<DescriptionColumn, Record<string, string>[]> = {
  C: [WHICH],
  D: [FEATURES],
  E: [APPEARANCES, FEATURES],
  F: [COMBINATIONS],
  G: [LOCATIONS, COMBINATIONS],
  H: [OTHER_INFO],
}

const ALL_TABLES = [FEATURES, APPEARANCES, COMBINATIONS, LOCATIONS, OTHER_INFO, WHICH]

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function svg(viewBox: string, label: string, body: string, strokeWidth: number): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" height="100%" ` +
    `role="img" aria-label="${escapeAttr(label)}" fill="none" stroke="currentColor" ` +
    `stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">` +
    `<title>${escapeAttr(label)}</title>${body}</svg>`
  )
}

/**
 * The drawing for a cell's symbol, before wrapping, or undefined if we have none. Symbols
 * are looked up in their usual column first; course setters sometimes put one in another
 * column (e.g. "bend", which moved to column F in later standards), so any match is used next.
 */
function cellBody(column: DescriptionColumn, ref: string): string | undefined {
  const { symbol, direction } = splitRef(ref)
  if (symbol === '11.14') return directionalFoot(direction)
  const directional = DIRECTIONAL[symbol]
  if (directional) {
    const degrees = direction ? (ROTATION[direction] ?? 0) : 0
    return degrees ? rotated(degrees, directional) : directional
  }
  for (const table of [...BY_COLUMN[column], ...ALL_TABLES]) {
    if (table[symbol]) return table[symbol]
  }
  return undefined
}

/** Whether we have a drawing for this ref in this column */
export function hasCellSymbol(column: DescriptionColumn, ref: string | undefined): boolean {
  return !!ref && cellBody(column, ref) !== undefined
}

/** A height on a slope ("0.5/3") drawn as the specification shows it, or undefined */
function slopeHeightBody(text: string | undefined): string | undefined {
  const match = text?.trim().match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (!match) return undefined
  const label = (x: number, y: number, value: string) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-size="26" font-weight="bold" font-family="Arial, sans-serif" fill="currentColor" stroke="none">${value}</text>`
  return label(36, 40, match[1]) + line(30, 80, 76, 24, thin) + label(66, 86, match[2])
}

/**
 * SVG markup for one description cell (columns C–H), or undefined when the cell has no
 * symbol we can draw (it may still have text, such as a dimension in column F).
 */
export function cellSymbolSvg(
  column: DescriptionColumn,
  cell: DescriptionCell | undefined
): string | undefined {
  if (!cell) return undefined
  if (!cell.ref) {
    const slope = column === 'F' ? slopeHeightBody(cell.text) : undefined
    return slope
      ? svg('0 0 100 100', cellLabel(column, cell) || cell.text || '', slope, 6)
      : undefined
  }
  const body = cellBody(column, cell.ref)
  if (!body) return undefined
  return svg('0 0 100 100', cellLabel(column, cell) || cell.ref, body, 6)
}

/** SVG markup for the start triangle (column A of the start row) */
export function startSymbolSvg(): string {
  return svg('0 0 100 100', 'Start', path('M50,14 L86,78 L14,78 Z'), 7)
}

// --- Whole-row symbols (special instructions, finish, map issue) ------------------------

const ROW_W = 400
const ROW_H = 60
const MID = 30

const rowControl = (x: number) => circle(x, MID, 13)
const rowFinish = (x: number) => circle(x, MID, 13) + circle(x, MID, 8.5)
const rowTriangle = (x: number) =>
  path(`M${x},${MID - 12} L${x + 13},${MID + 10} L${x - 13},${MID + 10} Z`)
/** ">" pointing right with its tip at x */
const chevronIn = (x: number) => path(`M${x - 10},${MID - 13} L${x},${MID} L${x - 10},${MID + 13}`)
/** "<" opening right with its tip at x (leaving a control or start of a free route) */
const chevronOut = (x: number) => path(`M${x + 10},${MID - 13} L${x},${MID} L${x + 10},${MID + 13}`)
/** Marked (taped) route: dashes leaving x1 and arriving at x2, with room for the length between */
const taped = (x1: number, x2: number) =>
  line(x1, MID, x1 + 22, MID) +
  line(x1 + 32, MID, x1 + 52, MID) +
  line(x1 + 62, MID, x1 + 82, MID) +
  line(x2 - 82, MID, x2 - 62, MID) +
  line(x2 - 52, MID, x2 - 32, MID) +
  line(x2 - 22, MID, x2, MID)
const lengthText = (metres: number | undefined) =>
  metres === undefined || !Number.isFinite(metres)
    ? ''
    : `<text x="${ROW_W / 2}" y="${MID + 7}" text-anchor="middle" font-size="19" font-family="Arial, sans-serif" fill="currentColor" stroke="none">${Math.round(metres / 10) * 10} m</text>`

const ROWS: Record<string, (metres: number | undefined) => string> = {
  // Follow taped route away from the control (2024 15.1)
  '13.1': m => rowControl(24) + taped(37, 362) + chevronIn(362) + lengthText(m),
  // Taped route between controls (15.2)
  '13.2': m => rowControl(24) + taped(37, 363) + chevronIn(363) + rowControl(376) + lengthText(m),
  // Mandatory crossing point (15.3)
  '13.3': () =>
    rowControl(24) +
    chevronOut(37) +
    path('M168,16 Q200,32 232,16') +
    path('M168,44 Q200,28 232,44') +
    chevronIn(363) +
    rowControl(376),
  // Mandatory passage through out of bounds (15.4)
  '13.4': () =>
    rowControl(24) +
    chevronOut(37) +
    path('M140,16 L150,24 L250,24 L260,16') +
    path('M140,44 L150,36 L250,36 L260,44') +
    chevronIn(363) +
    rowControl(376),
  // Taped route to the map exchange (15.5)
  '13.5': m => rowControl(24) + taped(37, 359) + chevronIn(359) + rowTriangle(375) + lengthText(m),
  // Map exchange at the control (no separate 2024 symbol): control and map exchange
  '13.5control': () => rowControl(186) + rowTriangle(218),
  // Turn the map over (15.6)
  '15.6': () =>
    rect(172, 18, 46, 24) +
    path('M210,40 C232,40 232,20 214,20') +
    filled('M204,20 L216,13 L216,27 Z'),
  // Distance from the timed start to the start triangle (2024 14.1)
  '13.6': m => taped(20, 359) + chevronIn(359) + rowTriangle(375) + lengthText(m),
  // Taped route to the finish (16.1)
  '14.1': m => rowControl(24) + taped(37, 363) + chevronIn(363) + rowFinish(376) + lengthText(m),
  // Navigate to the finish funnel, then tapes (16.2)
  '14.2': m =>
    rowControl(24) +
    chevronIn(60) +
    line(60, MID, 82, MID) +
    line(92, MID, 112, MID) +
    line(281, MID, 301, MID) +
    line(311, MID, 331, MID) +
    line(341, MID, 363, MID) +
    chevronIn(363) +
    rowFinish(376) +
    lengthText(m),
  // Navigate to the finish, no tapes (16.3)
  '14.3': m => rowControl(24) + chevronOut(37) + chevronIn(363) + rowFinish(376) + lengthText(m),
}

/**
 * SVG markup for a whole-row instruction (special instructions, finish, map issue), or
 * undefined when we have no drawing for it. `lengthMetres` is shown on the route.
 */
export function rowSymbolSvg(
  cell: DescriptionCell | undefined,
  lengthMetres?: number
): string | undefined {
  if (!cell?.ref) return undefined
  const draw = ROWS[splitRef(cell.ref).symbol]
  if (!draw) return undefined
  return svg(
    `0 0 ${ROW_W} ${ROW_H}`,
    describeRow(cell, lengthMetres) || cell.ref,
    draw(lengthMetres),
    2.5
  )
}

/** Whether a description has any symbol we can draw */
export function hasSymbols(description: ControlDescription | undefined): boolean {
  if (!description) return false
  if (description.row?.ref && ROWS[splitRef(description.row.ref).symbol]) return true
  const columns = description.columns ?? {}
  return (Object.keys(columns) as DescriptionColumn[]).some(column =>
    hasCellSymbol(column, columns[column]?.ref)
  )
}

/** Every symbol we can draw, for previews and tests: [column, ref] */
export function allCellSymbols(): [DescriptionColumn, string][] {
  const out: [DescriptionColumn, string][] = []
  Object.keys(WHICH).forEach(ref => out.push(['C', ref]))
  ;['0.1N', '0.1E', '0.2NE', '0.2SE'].forEach(ref => out.push(['C', ref]))
  Object.keys(FEATURES).forEach(ref => out.push(['D', ref]))
  Object.keys(APPEARANCES).forEach(ref => out.push(['E', ref]))
  Object.keys(COMBINATIONS)
    .filter(r => !r.endsWith('single'))
    .forEach(ref => out.push(['F', ref]))
  ;['11.1NE', '11.2SE', '11.3W', '11.4E', '11.5S', '11.6SW', '11.8NW', '11.14NE'].forEach(ref =>
    out.push(['G', ref])
  )
  ;['11.1N', '11.4N', '11.8N', '11.14N'].forEach(ref => out.push(['G', ref]))
  Object.keys(LOCATIONS)
    .filter(r => !r.endsWith('single'))
    .forEach(ref => out.push(['G', ref]))
  Object.keys(OTHER_INFO).forEach(ref => out.push(['H', ref]))
  return out
}

/** Every row symbol we can draw, for previews and tests */
export function allRowSymbols(): string[] {
  return Object.keys(ROWS)
}

/**
 * HTML for a compact strip of a description's column C–H symbols (for map popups), or ''
 * when there is nothing to draw. Text-only cells (such as dimensions) are shown as text.
 */
export function symbolStripHtml(description: ControlDescription | undefined, cellPx = 26): string {
  const columns = description?.columns
  if (!columns || !hasSymbols(description)) return ''
  const cells = (['C', 'D', 'E', 'F', 'G', 'H'] as DescriptionColumn[])
    .map(column => {
      const cell = columns[column]
      const content =
        cellSymbolSvg(column, cell) ??
        (cell
          ? `<span style="font-size:10px;line-height:1">${escapeAttr(cell.text ?? cellLabel(column, cell))}</span>`
          : '')
      return (
        `<div style="width:${cellPx}px;height:${cellPx}px;padding:2px;box-sizing:border-box;` +
        `display:flex;align-items:center;justify-content:center;` +
        `${column === 'C' ? '' : 'border-left:1px solid #777;'}">${content}</div>`
      )
    })
    .join('')
  return `<div class="control-description-symbols" style="display:inline-flex;border:1px solid #777;color:#000;margin-bottom:6px">${cells}</div>`
}
