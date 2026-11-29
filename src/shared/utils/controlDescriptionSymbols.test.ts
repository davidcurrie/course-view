import { describe, it, expect } from 'vitest'
import {
  allCellSymbols,
  allRowSymbols,
  cellSymbolSvg,
  hasSymbols,
  rowSymbolSvg,
  symbolStripHtml,
} from './controlDescriptionSymbols'

describe('control description symbols', () => {
  it('draws every listed cell symbol as a labelled SVG', () => {
    const symbols = allCellSymbols()
    expect(symbols.length).toBeGreaterThan(90)
    symbols.forEach(([column, ref]) => {
      const svg = cellSymbolSvg(column, { ref })
      expect(svg, `${column} ${ref}`).toMatch(/^<svg [^>]*viewBox="0 0 100 100"/)
      expect(svg).toMatch(/aria-label="[^"[]+"/) // a real name, not "[ref]"
    })
  })

  it('rotates directional symbols to the given direction', () => {
    expect(cellSymbolSvg('G', { ref: '11.8' })).not.toContain('rotate(')
    expect(cellSymbolSvg('G', { ref: '11.8SE' })).toContain('rotate(135 50 50)')
    expect(cellSymbolSvg('C', { ref: '0.2NW' })).toContain('rotate(315 50 50)')
    expect(cellSymbolSvg('G', { ref: '11.8SE' })).toContain('aria-label="south-east end"')
  })

  it('finds a symbol placed in an unusual column', () => {
    // "Bend" is in column G in the 2004 standard but column F from 2018 on
    expect(cellSymbolSvg('F', { ref: '11.7' })).toContain('aria-label="bend"')
  })

  it('places the directional foot on the given side without turning it', () => {
    const north = cellSymbolSvg('G', { ref: '11.14N' })!
    const east = cellSymbolSvg('G', { ref: '11.14E' })!
    expect(north).not.toContain('rotate(')
    expect(north).toContain('M45.0,10.0')
    expect(east).toContain('M79.0,44.0')
  })

  it('draws a height on a slope like the specification', () => {
    const svg = cellSymbolSvg('F', { text: '0.5/3' })!
    expect(svg).toContain('>0.5</text>')
    expect(svg).toContain('>3</text>')
    expect(cellSymbolSvg('F', { text: '8x4' })).toBeUndefined()
  })

  it('has no symbol for unknown refs or text-only cells', () => {
    expect(cellSymbolSvg('D', { ref: '99.9' })).toBeUndefined()
    expect(cellSymbolSvg('F', { text: '2m' })).toBeUndefined()
    expect(cellSymbolSvg('D', undefined)).toBeUndefined()
  })

  it('draws row instructions with their length', () => {
    allRowSymbols().forEach(ref => expect(rowSymbolSvg({ ref }), ref).toMatch(/^<svg /))
    const finish = rowSymbolSvg({ ref: '14.3' }, 123)!
    expect(finish).toContain('>120 m</text>')
    expect(finish).toContain('aria-label="Navigate 120 m to the finish"')
    expect(rowSymbolSvg({ ref: '14.3' })).not.toContain('<text')
  })

  it('builds a popup strip only when there is a symbol to show', () => {
    expect(symbolStripHtml(undefined)).toBe('')
    expect(symbolStripHtml({ columns: { F: { text: '2m' } } })).toBe('')
    const strip = symbolStripHtml({ columns: { D: { ref: '5.2' }, F: { text: '2m' } } })
    expect(strip).toContain('aria-label="path"')
    expect(strip).toContain('>2m</span>')
    expect(strip.match(/<div style="width:26px/g)).toHaveLength(6)
  })

  it('knows whether a description has symbols', () => {
    expect(hasSymbols({ row: { ref: '14.1' } })).toBe(true)
    expect(hasSymbols({ columns: { D: { ref: '1.8' } } })).toBe(true)
    expect(hasSymbols({ columns: { D: { text: 'gate' } } })).toBe(false)
  })
})
