import { beforeEach, describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { Course } from '../../../shared/types'
import { AllControlsSheet, DescriptionSheet } from './DescriptionSheet'
import { compareControlCodes, controlsInCodeOrder } from '../services/courseSummary'

const course = (id: string, name: string, codes: string[]): Course => ({
  id,
  name,
  start: { lat: 50.93, lng: -1.74 },
  finish: { lat: 50.931, lng: -1.741 },
  color: '#000',
  visible: true,
  controls: codes.map((code, i) => ({
    id: code,
    code,
    number: i + 1,
    position: { lat: 50.9 + Number(code) / 10000, lng: -1.7 },
    controlDescription: { columns: { D: { ref: '1.8' } } },
  })),
})

/** In-memory localStorage (Node's own global can hide jsdom's) */
function stubLocalStorage() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  })
}

const COURSES = [course('a', 'Long', ['213', '44', '101']), course('b', 'Short', ['101', '213'])]

describe('control code ordering', () => {
  it('compares codes numerically', () => {
    expect(['213', '44', '101', '9'].sort(compareControlCodes)).toEqual(['9', '44', '101', '213'])
  })

  it('lists each control once, in code order, with every course that uses it', () => {
    const controls = controlsInCodeOrder(COURSES)
    expect(controls.map(c => c.code)).toEqual(['44', '101', '213'])
    expect(controls[1].courses.map(c => [c.courseName, c.controlNumber])).toEqual([
      ['Long', 3],
      ['Short', 1],
    ])
  })
})

describe('AllControlsSheet', () => {
  beforeEach(stubLocalStorage)

  it('shows controls in code order with the courses that visit them', () => {
    render(<AllControlsSheet courses={COURSES} open onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    const table = screen.getByRole('table', { name: 'All control descriptions' })
    const rows = within(table).getAllByRole('row').slice(1) // skip header
    // Start, 3 controls, finish
    expect(rows).toHaveLength(5)
    expect(within(rows[1]).getByText('44')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Long 3, Short 1')).toBeInTheDocument()
    expect(within(rows[3]).getByText('213')).toBeInTheDocument()
  })
})

describe('description symbols', () => {
  beforeEach(stubLocalStorage)

  it('shows symbols by default, in IOF columns', () => {
    render(<DescriptionSheet course={COURSES[0]} open onClose={() => {}} />)
    const table = screen.getByRole('table', { name: 'Long control description symbols' })
    const rows = within(table).getAllByRole('row')
    // Start, 3 controls, finish; each control has its D-column symbol
    expect(rows).toHaveLength(5)
    expect(within(rows[1]).getByText('213')).toBeInTheDocument()
    expect(within(rows[1]).getByRole('img', { name: 'small erosion gully' })).toBeInTheDocument()
  })

  it('switches to text and remembers the choice', () => {
    const { unmount } = render(<DescriptionSheet course={COURSES[0]} open onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    expect(screen.getByRole('table', { name: 'Long control descriptions' })).toBeInTheDocument()
    expect(screen.getAllByText('Small erosion gully')).toHaveLength(3)
    unmount()

    render(<AllControlsSheet courses={COURSES} open onClose={() => {}} />)
    expect(screen.getByRole('table', { name: 'All control descriptions' })).toBeInTheDocument()
  })
})
