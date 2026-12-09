import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { applyActions, tick } from '../../../src/core/index.ts'
import { importSaveJson, placeFacilityAction, type GameState } from '../engine/adapter.ts'
import { newFoundedGame } from '../test/founding.ts'
import { Laboratory } from './Laboratory.tsx'

afterEach(cleanup)

function history(file: string) {
  const result = importSaveJson(gunzipSync(readFileSync(resolve('tests/fixtures/p13b', file + '.json.gz'))).toString())
  if (!result.ok) throw new Error(result.error)
  return result.state
}

function labHarness(initial: GameState) {
  let state = initial
  const show = () => <Laboratory state={state} buildingId="placed-1" onBack={() => {}} onChange={update} />
  const view = render(show())
  function update(next: GameState) { state = next; view.rerender(show()) }
  return { state: () => state, update }
}

function review(name: RegExp) {
  const button = screen.getAllByRole('button', { name }).find(b => !(b as HTMLButtonElement).disabled)
  if (!button) throw new Error('No available decision matched ' + String(name))
  fireEvent.click(button)
  return within(screen.getByRole('region', { name: 'Review decision' }))
}
const confirm = () => fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))

describe('Research Laboratory', () => {
  it('shows the team, instruments and prior knowledge needed for advanced lighting before assigning staff', () => {
    labHarness(history('legacy-v23-lighting-complete-plan-queued'))
    const disclosure = screen.getByText('Research requirements and commercial release dates')
    fireEvent.click(disclosure)
    const brief = within(screen.getByRole('article', { name: 'Programmable lighting cues' }))
    expect(brief.getByText(/2 scientists/i)).toHaveTextContent('Electrical Control Instruments')
    expect(brief.getByText(/2 scientists/i)).toHaveTextContent('Lighting control knowledge')
    expect(brief.getByText(/Expected commercial window/)).toBeVisible()
  })

  it('installs instruments and employs a Scientist before the dated seat opens, through reviewed decisions', () => {
    const managed = applyActions(newFoundedGame('browser-research-early'), [{ kind: 'activateStudioOperations' }])
    const built = placeFacilityAction(managed, { blueprintId: 'research-laboratory', origin: { gx: 0, gy: 9 } })
    if (!built.ok) throw new Error(built.error)
    let operational = built.next
    for (let i = 0; i < 12; i++) operational = tick(operational)
    const harness = labHarness(operational)
    review(/^Employ .+Scientist/)
    expect(harness.state()).toBe(operational)
    expect(screen.getByText(/signing bonus/i)).toBeVisible()
    confirm()
    expect(harness.state().contracts.length).toBe(operational.contracts.length + 1)
    expect(screen.getByRole('button', { name: /Assign .*Synchronized sound/i })).toBeDisabled()
    expect(screen.getAllByText(/1925 · Week 1/).length).toBeGreaterThan(0)
    review(/^Install acoustic instruments/i)
    confirm()
    expect(harness.state().placement.facilities.some(p => p.blueprintId === 'acoustic-instruments')).toBe(true)
  })

  it('assigns, starts, funds and pauses a research project, retaining progress', () => {
    const restored = history('legacy-v23-lighting-complete-plan-queued')
    const harness = labHarness(restored)
    review(/^Assign .*Synchronized sound/i)
    confirm()
    fireEvent.click(screen.getByRole('button', { name: 'Research' }))
    review(/^Begin synchronized sound research/i)
    confirm()
    review(/^Set synchronized sound R&D ceiling: \$2,500\/week/i)
    confirm()
    harness.update(tick(harness.state()))
    const project = () => harness.state().technology.projects.find(p =>
      p.studioId === harness.state().hollywood?.playerStudioId && p.technologyId === 'synchronized-sound')!
    expect(project().budgetPerWeek).toBe(2500)
    expect(project().verifiedWork).toBeGreaterThan(0)
    expect(screen.getByRole('progressbar', { name: 'Synchronized sound progress' })).toHaveAttribute('value', String(project().verifiedWork))
    review(/^Pause synchronized sound research/i)
    confirm()
    const work = project().verifiedWork
    expect(project().status).toBe('paused')
    harness.update(tick(harness.state()))
    expect(project().verifiedWork).toBe(work)
  })

  it('quotes and applies an exact lighting installation and prevents committing a stale review', () => {
    const initial = history('legacy-v23-lighting-complete-plan-queued')
    const harness = labHarness(initial)
    fireEvent.click(screen.getByRole('button', { name: 'Adoption and films' }))
    const selected = review(/^Install lighting control|^Adopt lighting control/i)
    expect(selected.getByText(/^Total \$/)).toBeVisible()
    harness.update(tick(initial))
    expect(screen.queryByRole('button', { name: 'Confirm decision' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Back to decisions' }))
    const before = harness.state()
    review(/^Install lighting control|^Adopt lighting control/i)
    confirm()
    expect(harness.state().technology.adoptions.length).toBe(before.technology.adoptions.length + 1)
  })
})
