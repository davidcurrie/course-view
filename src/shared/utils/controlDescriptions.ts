import { ControlDescription, DescriptionCell, DescriptionColumn } from '../types'

/**
 * English text for IOF control description symbols.
 *
 * Keys are IOF symbol IDs using the 2004 numbering (as stored by Purple Pen), which is
 * shared with the 2018 standard for nearly all common symbols. Wording is our own.
 */

const DIRECTIONS: Record<string, string> = {
  N: 'north',
  NE: 'north-east',
  E: 'east',
  SE: 'south-east',
  S: 'south',
  SW: 'south-west',
  W: 'west',
  NW: 'north-west',
}

const DIRECTION_ADJECTIVES: Record<string, string> = {
  N: 'northern',
  NE: 'north-eastern',
  E: 'eastern',
  SE: 'south-eastern',
  S: 'southern',
  SW: 'south-western',
  W: 'western',
  NW: 'north-western',
}

/** Column D (and E, when E holds a second feature): features */
const FEATURES: Record<string, string> = {
  // Landforms
  '1.1': 'terrace',
  '1.2': 'spur',
  '1.3': 're-entrant',
  '1.4': 'earth bank',
  '1.5': 'quarry',
  '1.6': 'earth wall',
  '1.7': 'erosion gully',
  '1.8': 'small erosion gully',
  '1.9': 'hill',
  '1.10': 'knoll',
  '1.11': 'saddle',
  '1.12': 'depression',
  '1.13': 'small depression',
  '1.14': 'pit',
  '1.15': 'broken ground',
  '1.16': 'ant hill',
  // Rocks and boulders
  '2.1': 'cliff',
  '2.2': 'rock pillar',
  '2.3': 'cave',
  '2.4': 'boulder',
  '2.5': 'boulder field',
  '2.6': 'boulder cluster',
  '2.7': 'stony ground',
  '2.8': 'bare rock',
  '2.9': 'narrow passage',
  '2.10': 'trench',
  // Water and marsh
  '3.1': 'lake',
  '3.2': 'pond',
  '3.3': 'water hole',
  '3.4': 'watercourse',
  '3.5': 'ditch',
  '3.6': 'narrow marsh',
  '3.7': 'marsh',
  '3.8': 'firm ground in marsh',
  '3.9': 'well',
  '3.10': 'spring',
  '3.11': 'water trough',
  // Vegetation
  '4.1': 'open land',
  '4.2': 'semi-open land',
  '4.3': 'forest corner',
  '4.4': 'clearing',
  '4.5': 'thicket',
  '4.6': 'linear thicket',
  '4.7': 'vegetation boundary',
  '4.8': 'copse',
  '4.9': 'distinctive tree',
  '4.10': 'tree stump',
  // Man-made features
  '5.1': 'road',
  '5.2': 'path',
  '5.3': 'ride',
  '5.4': 'bridge',
  '5.5': 'power line',
  '5.6': 'power line pylon',
  '5.7': 'tunnel',
  '5.8': 'stone wall',
  '5.9': 'fence',
  '5.10': 'crossing point',
  '5.11': 'building',
  '5.12': 'paved area',
  '5.13': 'ruin',
  '5.14': 'pipeline',
  '5.15': 'tower',
  '5.16': 'shooting platform',
  '5.17': 'cairn',
  '5.18': 'fodder rack',
  '5.19': 'charcoal burning ground',
  '5.20': 'monument',
  '5.23': 'building passage',
  '5.24': 'stairway',
  '5.25': 'out-of-bounds area',
  '5.26': 'railway',
  // Special items
  '6.1': 'special item (X)',
  '6.2': 'special item (O)',
}

const PLURAL_OVERRIDES: Record<string, string> = {
  'broken ground': 'areas of broken ground',
  'stony ground': 'areas of stony ground',
  'bare rock': 'areas of bare rock',
  'open land': 'areas of open land',
  'semi-open land': 'areas of semi-open land',
  'firm ground in marsh': 'areas of firm ground in marsh',
  'special item (X)': 'special items (X)',
  'special item (O)': 'special items (O)',
}

/** Column E: appearance */
const APPEARANCES: Record<string, string> = {
  '8.1': 'low',
  '8.2': 'shallow',
  '8.3': 'deep',
  '8.4': 'overgrown',
  '8.5': 'open',
  '8.6': 'rocky',
  '8.7': 'marshy',
  '8.8': 'sandy',
  '8.9': 'coniferous',
  '8.10': 'deciduous',
  '8.11': 'ruined',
}

/** Column F: combinations (dimensions are shown as text) */
const CROSSING_REFS = new Set(['10.1', '10.1single'])
const JUNCTION_REFS = new Set(['10.2', '10.2single'])

/** Column G: location of the control flag. Directional symbols take a suffix. */
const DIRECTIONAL_LOCATIONS: Record<string, string> = {
  '11.1': 'side',
  '11.2': 'edge',
  '11.3': 'part',
  '11.4': 'inside corner',
  '11.5': 'outside corner',
  '11.6': 'tip',
  '11.8': 'end',
  '11.14': 'foot',
}

const LOCATIONS: Record<string, string> = {
  '11.7': 'bend',
  '11.9': 'upper part',
  '11.10': 'lower part',
  '11.11': 'top',
  '11.12': 'beneath',
  '11.13': 'foot',
  '11.15': 'between',
  '11.15single': 'between',
}

/** Column H: other information */
const OTHER_INFO: Record<string, string> = {
  '12.1': 'first aid post',
  '12.2': 'refreshments',
  '12.3': 'radio control',
  '12.4': 'manned control',
}

/** Column C: which of several similar features */
const WHICH: Record<string, string> = {
  '0.3': 'upper',
  '0.4': 'lower',
  '0.5': 'middle',
}

/** Split a ref such as "11.8SE" into its symbol ("11.8") and direction ("SE"). */
export function splitRef(ref: string): { symbol: string; direction?: string } {
  const match = /^(\d+\.\d+(?:[a-z]+)?)(N|NE|E|SE|S|SW|W|NW)?$/.exec(ref.trim())
  if (!match) return { symbol: ref.trim() }
  return { symbol: match[1], direction: match[2] }
}

function unknown(ref: string): string {
  return `[${ref}]`
}

function featureText(cell: DescriptionCell | undefined): string | undefined {
  if (!cell) return undefined
  if (cell.ref) return FEATURES[splitRef(cell.ref).symbol] ?? cell.text ?? unknown(cell.ref)
  return cell.text
}

function isFeature(cell: DescriptionCell | undefined): boolean {
  return !!cell?.ref && splitRef(cell.ref).symbol in FEATURES
}

function plural(noun: string): string {
  if (PLURAL_OVERRIDES[noun]) return PLURAL_OVERRIDES[noun]
  if (/(s|sh|ch|x)$/.test(noun)) return `${noun}es`
  if (/[^aeiou]y$/.test(noun)) return `${noun.slice(0, -1)}ies`
  return `${noun}s`
}

function whichText(cell: DescriptionCell | undefined): string | undefined {
  if (!cell) return undefined
  if (cell.ref) {
    const { symbol, direction } = splitRef(cell.ref)
    if ((symbol === '0.1' || symbol === '0.2') && direction) return DIRECTION_ADJECTIVES[direction]
    return WHICH[symbol] ?? cell.text ?? unknown(cell.ref)
  }
  return cell.text
}

function locationText(cell: DescriptionCell | undefined): string | undefined {
  if (!cell) return undefined
  if (!cell.ref) return cell.text
  const { symbol, direction } = splitRef(cell.ref)
  if (DIRECTIONAL_LOCATIONS[symbol]) {
    const name = DIRECTIONAL_LOCATIONS[symbol]
    return direction ? `${DIRECTIONS[direction]} ${name}` : name
  }
  return LOCATIONS[symbol] ?? cell.text ?? unknown(cell.ref)
}

function dimensionText(cell: DescriptionCell | undefined): string | undefined {
  if (!cell?.text) return undefined
  return /^\d+(\.\d+)?$/.test(cell.text) ? `${cell.text}m` : cell.text
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/**
 * Describe a control's columns C–H as English text, e.g.
 * "North-eastern small erosion gully, south-east end".
 */
export function describeColumns(description: ControlDescription | undefined): string {
  const columns = description?.columns
  if (!columns) return ''

  const which = whichText(columns.C)
  const featureD = featureText(columns.D)
  const fRef = columns.F?.ref ? splitRef(columns.F.ref).symbol : undefined
  const gRef = columns.G?.ref ? splitRef(columns.G.ref).symbol : undefined
  const secondFeature = isFeature(columns.E) ? featureText(columns.E) : undefined
  const appearance =
    !secondFeature && columns.E
      ? columns.E.ref
        ? APPEARANCES[splitRef(columns.E.ref).symbol] ?? columns.E.text ?? unknown(columns.E.ref)
        : columns.E.text
      : undefined

  let feature: string | undefined
  let location: string | undefined = locationText(columns.G)
  let dimension: string | undefined

  if (fRef && (CROSSING_REFS.has(fRef) || JUNCTION_REFS.has(fRef))) {
    const kind = CROSSING_REFS.has(fRef) ? 'crossing' : 'junction'
    const pair =
      secondFeature && secondFeature !== featureD ? `${featureD} / ${secondFeature}` : featureD
    feature = [appearance, pair, kind].filter(Boolean).join(' ')
  } else {
    if (gRef === '11.15' || gRef === '11.15single') {
      // "Between" combines two features
      feature =
        secondFeature && secondFeature !== featureD
          ? `between ${featureD} and ${secondFeature}`
          : `between ${featureD ? plural(featureD) : 'features'}`
      location = undefined
    } else {
      const pair = secondFeature ? `${featureD} / ${secondFeature}` : featureD
      feature = [appearance, pair].filter(Boolean).join(' ')
    }
    if (columns.F) {
      dimension =
        dimensionText(columns.F) ??
        (columns.F.ref ? locationText(columns.F) ?? unknown(columns.F.ref) : undefined)
    }
  }

  const other = columns.H
    ? columns.H.ref
      ? OTHER_INFO[splitRef(columns.H.ref).symbol] ?? columns.H.text ?? unknown(columns.H.ref)
      : columns.H.text
    : undefined

  const head = [which, feature].filter(Boolean).join(' ')
  const parts = [head, dimension, location, other].filter(Boolean)
  return parts.length ? capitalise(parts.join(', ')) : ''
}

function formatLength(metres: number | undefined): string {
  if (metres === undefined || !Number.isFinite(metres)) return ''
  return ` ${Math.round(metres / 10) * 10} m`
}

/**
 * Describe a whole-row instruction (special instructions, finish, map issue).
 * `lengthMetres` is the distance the instruction covers, where known.
 */
export function describeRow(cell: DescriptionCell | undefined, lengthMetres?: number): string {
  if (!cell) return ''
  if (!cell.ref) return cell.text ?? ''
  const length = formatLength(lengthMetres)
  switch (splitRef(cell.ref).symbol) {
    case '13.1':
      return `Follow tapes${length} from the control`
    case '13.2':
      return 'Follow tapes between the controls'
    case '13.3':
      return 'Mandatory crossing point'
    case '13.4':
      return 'Mandatory passage'
    case '13.5':
      return `Follow tapes${length} to the map exchange`
    case '13.5control':
      return 'Map exchange at the control'
    case '15.6':
      return 'Turn the map over'
    case '13.6':
      return `Map issue point${length ? `:${length} to the start` : ''}`
    case '14.1':
      return `Follow tapes${length} to the finish`
    case '14.2':
      return `Navigate${length} to the finish funnel, then follow tapes`
    case '14.3':
      return `Navigate${length} to the finish`
    default:
      return cell.text ?? unknown(cell.ref)
  }
}

/** Whether a description has anything to show. */
export function hasDescription(description: ControlDescription | undefined): boolean {
  return !!description?.row || !!(description?.columns && Object.keys(description.columns).length)
}

/** The name of what a single cell (column C–H) shows, e.g. "small erosion gully" or "south-east end". */
export function cellLabel(column: DescriptionColumn, cell: DescriptionCell | undefined): string {
  if (!cell) return ''
  switch (column) {
    case 'C':
      return whichText(cell) ?? ''
    case 'D':
      return featureText(cell) ?? ''
    case 'E':
      if (isFeature(cell)) return featureText(cell) ?? ''
      return cell.ref
        ? APPEARANCES[splitRef(cell.ref).symbol] ?? cell.text ?? unknown(cell.ref)
        : cell.text ?? ''
    case 'F': {
      const symbol = cell.ref ? splitRef(cell.ref).symbol : undefined
      if (symbol && CROSSING_REFS.has(symbol)) return 'crossing'
      if (symbol && JUNCTION_REFS.has(symbol)) return 'junction'
      return dimensionText(cell) ?? (cell.ref ? locationText(cell) ?? unknown(cell.ref) : '')
    }
    case 'G':
      return locationText(cell) ?? ''
    case 'H':
      return cell.ref
        ? OTHER_INFO[splitRef(cell.ref).symbol] ?? cell.text ?? unknown(cell.ref)
        : cell.text ?? ''
  }
}
