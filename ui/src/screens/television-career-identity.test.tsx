import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { importSave, migrateToLive } from '../../../src/core/save.js'
import { TalentProfileDrawer } from '../components/TalentProfileDrawer.tsx'
import { talentProfile } from '../engine/adapter.ts'
import { televisionProfileCredits } from '../engine/television.ts'
import { TalentHub } from './TalentHub.tsx'

afterEach(cleanup)

it('shows the recorded television role in the browser directory, hub profile and reusable drawer without adding a film credit', () => {
  const bytes = readFileSync('tests/fixtures/television/after-first-airing.save.json.gz')
  const state = migrateToLive(importSave(gunzipSync(bytes).toString('utf8'))).state
  const id = 'intake-120-comedy'
  const subject = talentProfile(state, id)!
  const source = televisionProfileCredits(state, id)
  expect(subject.careerIdentity.disciplines.find(row => row.discipline === 'acting')?.workHistory).toBe(0)
  const hub = render(<TalentHub state={state} onBack={() => {}} />)
  expect(screen.getByTestId('hub-identity-' + id)).toHaveTextContent('1 television credit · Lead actor')
  expect(screen.getByTestId('hub-identity-' + id)).not.toHaveTextContent('No credited role yet')
  fireEvent.click(screen.getByTestId('hub-talent-' + id))
  expect(screen.getByTestId('hub-profile-career-summary')).toHaveTextContent('1 television credit · Lead actor')
  expect(screen.getByRole('columnheader', { name: 'Film credits' })).toBeInTheDocument()
  expect(screen.getByTestId('hub-profile-identity')).toHaveTextContent('1 television credit · Lead actor')
  hub.unmount()
  render(<TalentProfileDrawer profile={subject} history={[]} preV5Credits={0} televisionCredits={source} onClose={() => {}} />)
  expect(screen.getByTestId('talent-profile-identity')).toHaveTextContent('1 television credit · Lead actor')
  expect(screen.queryByTestId('talent-profile-history-empty')).not.toBeInTheDocument()
})
