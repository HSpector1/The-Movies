import { expect, it } from 'vitest'
import { employeeReleaseReview, rosterCards } from '../ui/src/engine/adapter.ts'
import { peopleProjection } from '../bridge/people.ts'
import { lotUpkeepForecast } from '../src/core/lotStaff.ts'
import { advanceFilmWeek, hireTrade, startSupportPictures, supportStudioOpening, wornSupportStudio } from './helpers/support-upkeep.ts'

const cleaner = 'lot-cleaner-01'
const builder = 'lot-builder-01'

it('shows named shifts in My Studio and the native directory and explains standby without implying a busy contract', () => {
  const paid = hireTrade(hireTrade(wornSupportStudio(), cleaner), builder)
  const wire = peopleProjection(paid)
  const cards = rosterCards(paid)
  for (const id of [cleaner, builder]) {
    const forecast = lotUpkeepForecast(paid, id)!
    const card = cards.find(row => row.profile.id === id)!
    expect(employeeReleaseReview(paid, card)).toMatchObject({ assignment: forecast.label, hold: null })
    expect(wire.roster.rows.find(row => row.talentId === id)?.currentWork).toBe(forecast.label)
    expect(wire.profiles.find(row => row.talentId === id)?.work.label).toBe(forecast.label)
  }

  let occupied = startSupportPictures(supportStudioOpening(), 2)
  while (occupied.market.tick < 6299) occupied = advanceFilmWeek(occupied)
  occupied = hireTrade(occupied, cleaner)
  const standby = lotUpkeepForecast(occupied, cleaner)!
  const native = peopleProjection(occupied)
  expect(native.roster.rows.find(row => row.talentId === cleaner)?.currentWork).toBe('Available')
  expect(native.profiles.find(row => row.talentId === cleaner)?.work).toMatchObject({ kind: 'available', reason: standby.label })
  const card = rosterCards(occupied).find(row => row.profile.id === cleaner)!
  expect(employeeReleaseReview(occupied, card)).toMatchObject({ assignment: standby.label, hold: null })
})
