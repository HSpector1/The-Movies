import { expect, it } from 'vitest'
import { peopleProjection } from '../bridge/people.ts'
import { employeeDevelopment } from '../src/core/employeeDevelopment.js'
import { attachCameoCareerEvents, completeCameoBooking, mintCameoBooking, releaseCameoBookings } from '../src/core/cameo.js'
import { newFoundedGame, foundedRosterIds } from '../ui/src/test/founding.ts'
import { liveFromGenuine } from './helpers/p16-fixtures.js'

it('projects distinct primary-discipline work beyond the 24-profile-row limit, including released cameos', () => {
  const state = newFoundedGame('shared-employee-development')
  const actor = foundedRosterIds(state, 'actor')[0]!
  const real = liveFromGenuine('week53').hollywood!.careerEvents[0]!
  const event = (number: number, releaseWeek: number, change: number) => ({
    ...real, eventId: `film-${number}:${actor}`, filmId: `film-${number}`, releaseWeek, talentId: actor,
    role: 'lead' as const, discipline: 'acting' as const, ovrBefore: 50, ovrAfter: 50 + change,
  })
  const films = Array.from({ length: 25 }, (_, i) => event(i, 12 + i, 1))
  const cameo = { ...event(25, 60, -2), role: 'cameo' as const }
  let bookings = mintCameoBooking(undefined, { studioId: state.hollywood!.playerStudioId,
    productionId: cameo.filmId, talentId: actor, workWeek: 58, bookedWeek: 56, basis: 'employee',
    profession: 'actor', fee: 250, perceivedActingOVR: 50, fame: 40 })
  bookings = completeCameoBooking(bookings, bookings.bookings[0]!.bookingId, 58, 50)
  bookings = releaseCameoBookings(bookings, cameo.filmId, 60)
  bookings = attachCameoCareerEvents(bookings, [cameo])
  const staged = { ...state, market: { ...state.market, tick: 60 }, cameos: bookings,
    careerEvents: [...films, event(26, 8, -99)], hollywood: { ...state.hollywood!, careerEvents: [films[0]!] } }
  const wire = peopleProjection(staged)
  expect(wire.profiles.find(p => p.talentId === actor)!.career.rows).toHaveLength(24)
  expect(wire.roster.development).toMatchObject({ fromWeek: 9, throughWeek: 60 })
  const published = wire.roster.development.rows.find(row => row.talentId === actor)
  const employee = state.talent.find(person => person.id === actor)!
  expect(published).toEqual({ talentId: actor, ...employeeDevelopment(staged, [employee]).get(actor) })
  expect(published).toMatchObject({ credits: 26, recorded: 26, change: 23, incomplete: false, operational: false })
  expect(wire.roster.development.rows.map(r => r.talentId)).toEqual(wire.roster.rows.filter(r => r.population === 'employed').map(r => r.talentId))

  const film = liveFromGenuine('week53').hollywood!.films.find(f => f.provenance === 'simulation/v1')!
  if (film.provenance !== 'simulation/v1') throw new Error('Expected a captured simulated release.')
  const earlier = { ...film.result, releaseTick: 8 }
  delete earlier.participants
  const withMissing = (week: number) => peopleProjection({ ...staged, studio: { ...staged.studio,
    releasedFilms: [{ ...earlier, releaseTick: week }] } }).roster.development.rows.find(r => r.talentId === actor)!
  expect(withMissing(8).incomplete).toBe(false)
  expect(withMissing(9).incomplete).toBe(true)
})
