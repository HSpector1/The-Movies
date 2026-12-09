import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { assignmentBlockedTalentIds } from '../src/core/employment.js'
import { tvRenewalBoard, tvReturnPreview } from '../src/core/tvRenewal.js'
import { TUNING } from '../src/core/tuning.js'
import { liveOutsideSeason } from './helpers/outside-season-renewal.js'
import { tickUntil } from './helpers/p18-route.js'
import { greenlightWith } from './helpers/p18-season-world.js'

it('allows a film ending at the signed return boundary and refuses the same package one week later', () => {
  const { state, first } = liveOutsideSeason()
  const role = { firstSeasonId: first.seasonId, slot: 'lead', talentId: first.roster.cast.lead, form: 'option' } as const
  const terms = tvReturnPreview(state, { ...role, fee: 0 })
  const signed = applyActions(state, [{ kind: 'offerTvReturn', ...role, fee: terms.ask }])
  const { fromWeek, latestEndWeekExclusive } = tvRenewalBoard(signed)[0]!
  const justOutside = tickUntil(signed, next => next.market.tick === fromWeek - TUNING.PRODUCTION_TICKS, 80, 'non-overlapping film start')
  expect(greenlightWith(justOutside, first.roster).state.studio.activeProductions).toHaveLength(1)
  const overlapping = tickUntil(justOutside, next => next.market.tick === justOutside.market.tick + 1, 1, 'overlapping film start')
  expect(() => greenlightWith(overlapping, first.roster)).toThrow(/signed television return/)
  expect(assignmentBlockedTalentIds(overlapping, fromWeek - 1, fromWeek).has(role.talentId)).toBe(false)
  expect(assignmentBlockedTalentIds(overlapping, fromWeek, fromWeek + 1).has(role.talentId)).toBe(true)
  expect(assignmentBlockedTalentIds(overlapping, latestEndWeekExclusive, latestEndWeekExclusive + 1).has(role.talentId)).toBe(false)
  const waiver = tvRenewalBoard(overlapping)[0]!.deals[0]!
  const released = applyActions(overlapping, [{ kind: 'waiveTvReturn', dealId: waiver.id }])
  expect(greenlightWith(released, first.roster).state.studio.activeProductions).toHaveLength(1)
})

it('checks an existing film against proposed return dates before taking a fresh performer signature', () => {
  const { state, first } = liveOutsideSeason()
  const { fromWeek } = tvRenewalBoard(state)[0]!
  const outside = tickUntil(state, next => next.market.tick === fromWeek - TUNING.PRODUCTION_TICKS, 80, 'last non-overlapping film start')
  const draft = { firstSeasonId: first.seasonId, slot: 'lead', talentId: first.roster.cast.lead, form: 'fresh', fee: 0 } as const
  const outsideFilm = greenlightWith(outside, first.roster).state
  expect(tvReturnPreview(outsideFilm, draft).refusal).toBeNull()
  const overlapping = tickUntil(outside, next => next.market.tick === outside.market.tick + 1, 1, 'next film start')
  const overlappingFilm = greenlightWith(overlapping, first.roster).state
  expect(tvReturnPreview(overlappingFilm, draft).refusal).toMatch(/film|picture/)
  expect(() => applyActions(overlappingFilm, [{ kind: 'offerTvReturn', ...draft, fee: 1_000_000 }])).toThrow(/film|picture/)
})
