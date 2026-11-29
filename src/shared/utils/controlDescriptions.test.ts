import { describe, it, expect } from 'vitest'
import { describeColumns, describeRow, hasDescription, splitRef } from './controlDescriptions'

describe('splitRef', () => {
  it('splits direction suffixes', () => {
    expect(splitRef('11.8SE')).toEqual({ symbol: '11.8', direction: 'SE' })
    expect(splitRef('0.2NE')).toEqual({ symbol: '0.2', direction: 'NE' })
    expect(splitRef('1.10')).toEqual({ symbol: '1.10', direction: undefined })
    expect(splitRef('10.1single')).toEqual({ symbol: '10.1single', direction: undefined })
  })
})

describe('describeColumns', () => {
  it('describes which feature, the feature and the flag location', () => {
    expect(
      describeColumns({ columns: { C: { ref: '0.2NE' }, D: { ref: '1.8' }, G: { ref: '11.8SE' } } })
    ).toBe('North-eastern small erosion gully, south-east end')
    expect(describeColumns({ columns: { D: { ref: '4.9' }, G: { ref: '11.1N' } } })).toBe(
      'Distinctive tree, north side'
    )
    expect(describeColumns({ columns: { D: { ref: '1.12' } } })).toBe('Depression')
  })

  it('describes crossings and junctions', () => {
    expect(describeColumns({ columns: { D: { ref: '5.2' }, E: { ref: '5.2' }, F: { ref: '10.1' } } })).toBe(
      'Path crossing'
    )
    expect(describeColumns({ columns: { D: { ref: '5.2' }, E: { ref: '3.5' }, F: { ref: '10.1' } } })).toBe(
      'Path / ditch crossing'
    )
    expect(describeColumns({ columns: { D: { ref: '5.2' }, E: { ref: '5.3' }, F: { ref: '10.2' } } })).toBe(
      'Path / ride junction'
    )
  })

  it('describes features between two others', () => {
    expect(describeColumns({ columns: { D: { ref: '1.10' }, E: { ref: '1.10' }, G: { ref: '11.15' } } })).toBe(
      'Between knolls'
    )
    expect(describeColumns({ columns: { D: { ref: '4.9' }, E: { ref: '2.4' }, G: { ref: '11.15' } } })).toBe(
      'Between distinctive tree and boulder'
    )
  })

  it('includes appearance, dimensions and other information', () => {
    expect(
      describeColumns({
        columns: { D: { ref: '2.4' }, E: { ref: '8.4' }, F: { text: '1.5' }, G: { ref: '11.1W' }, H: { ref: '12.2' } },
      })
    ).toBe('Overgrown boulder, 1.5m, west side, refreshments')
  })

  it('shows unknown symbols rather than dropping them', () => {
    expect(describeColumns({ columns: { D: { ref: '7.7' } } })).toBe('[7.7]')
  })

  it('returns an empty string without columns', () => {
    expect(describeColumns(undefined)).toBe('')
    expect(describeColumns({ row: { ref: '14.3' } })).toBe('')
  })
})

describe('describeRow', () => {
  it('describes finish instructions with a rounded length', () => {
    expect(describeRow({ ref: '14.3' }, 163)).toBe('Navigate 160 m to the finish')
    expect(describeRow({ ref: '14.1' })).toBe('Follow tapes to the finish')
  })

  it('describes the map issue point', () => {
    expect(describeRow({ ref: '13.6' }, 121)).toBe('Map issue point: 120 m to the start')
  })
})

describe('hasDescription', () => {
  it('is false for missing or empty descriptions', () => {
    expect(hasDescription(undefined)).toBe(false)
    expect(hasDescription({})).toBe(false)
    expect(hasDescription({ columns: {} })).toBe(false)
    expect(hasDescription({ columns: { D: { ref: '1.1' } } })).toBe(true)
  })
})
