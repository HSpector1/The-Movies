import { tvCreditPractice } from '../src/core/tvCareerPractice.js'
import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { liveOutsideSeason } from './helpers/outside-season-renewal.js'
import { secondTvSeasonPreview, tvRenewalBoard, tvReturnChoices, tvReturnPreview } from '../src/core/tvRenewal.js'
import { deliveredTvCreditsByPerson, reservedTvReturnActors } from '../src/core/tvReaders.js'
import { tickUntil, withCash } from './helpers/p18-route.js'

const reload = (state: ReturnType<typeof liveOutsideSeason>['state']) => migrateToLive(importSave(exportCurrentState(state))).state

it('offers the outlet renewal only from real delivery, with an expiring legal window and an irreversible studio decline', () => {
  const { state, first } = liveOutsideSeason()
  expect(tvRenewalBoard(state)[0]!.status).toBe('inProduction')
  const delivered = tickUntil(state, s => s.television!.seasons[1]!.status === 'delivered', 20, 'season one delivery')
  const decision = tvRenewalBoard(delivered)[0]!
  expect(decision.status).toBe('offered')
  expect(decision.fromWeek).toBe(state.rights.licences.find(row => row.id === first.distributionLicenceId)?.endWeekExclusive)
  expect(secondTvSeasonPreview(delivered, first.seasonId, first.roster).refusal).toMatch(/week/)
  const declined = reload(applyActions(delivered, [{ kind: 'declineTvRenewal', firstSeasonId: first.seasonId }]))
  expect(tvRenewalBoard(declined)[0]!.status).toBe('declined')
  expect(declined.television!.seasons).toEqual(delivered.television!.seasons)
  expect(declined.studio.cash).toBe(delivered.studio.cash)
  expect(() => applyActions(declined, [{ kind: 'declineTvRenewal', firstSeasonId: first.seasonId }])).toThrow()
})

it('pays for a binding return option once, negotiates real replies, recasts and delivers Season 2 with separate work and credits', () => {
  const { state, first, replacement } = liveOutsideSeason()
  let next = state
  const option = { firstSeasonId: first.seasonId, slot: 'support', talentId: first.roster.cast.support, form: 'option' } as const
  const terms = tvReturnPreview(next, { ...option, fee: 0 })
  expect(terms.ask).toBeGreaterThan(0)
  next = reload(applyActions(next, [{ kind: 'offerTvReturn', ...option, fee: terms.ask }]))
  expect(next.studio.cash).toBe(state.studio.cash - terms.optionFee)
  const delivered = tickUntil(next, s => s.television!.seasons[1]!.status === 'delivered', 20, 'ready for renewal')
  const from = tvRenewalBoard(delivered)[0]!.fromWeek
  next = withCash(tickUntil(delivered, s => s.market.tick === from, 72, 'distribution available'), 30_000_000)
  const roster = { ...first.roster, cast: { ...first.roster.cast, lead: replacement } }
  for (const slot of ['lead', 'antagonist'] as const) {
    const draft = { firstSeasonId: first.seasonId, slot, talentId: roster.cast[slot], form: 'fresh' } as const
    const quote = tvReturnPreview(next, { ...draft, fee: 0 })
    next = applyActions(next, [{ kind: 'offerTvReturn', ...draft, fee: slot === 'lead' ? quote.ask : Math.round(quote.ask * 0.8) }])
    if (slot === 'antagonist') {
      const deal = tvRenewalBoard(next)[0]!.deals.find(row => row.slot === slot)!
      expect(deal.status).toBe('countered')
      next = applyActions(next, [{ kind: 'acceptTvReturnCounter', dealId: deal.id }])
    }
  }
  const preview = secondTvSeasonPreview(next, first.seasonId, roster)
  expect(preview.refusal).toBeNull()
  const barelyShort = withCash(next, preview.totalRequired - 1)
  expect(secondTvSeasonPreview(barelyShort, first.seasonId, roster).refusal).toMatch(/Cash/)
  expect(() => applyActions(barelyShort, [{ kind: 'orderSecondTvSeason', firstSeasonId: first.seasonId, roster }])).toThrow(/Cash/)
  expect(barelyShort.television!.seasons).toHaveLength(2)
  expect(barelyShort.television!.receipts.filter(row => row.kind === 'returnRoleFee')).toHaveLength(0)
  const ordered = reload(applyActions(next, [{ kind: 'orderSecondTvSeason', firstSeasonId: first.seasonId, roster }]))
  expect(ordered.studio.cash).toBe(next.studio.cash + 120_000 - preview.castFees)
  expect(ordered.contracts).toEqual(next.contracts)
  expect(() => applyActions(ordered, [{ kind: 'orderSecondTvSeason', firstSeasonId: first.seasonId, roster }])).toThrow()
  const final = reload(tickUntil(ordered, s => s.television!.seasons[2]?.status === 'delivered', 20, 'season two delivery'))
  expect(final.television!.seasons.map(row => row.seasonNumber)).toEqual([0, 1, 2])
  expect(new Set(final.television!.seasons.map(row => row.workId)).size).toBe(3)
  const second = final.television!.seasons[2]!
  expect(tvCreditPractice(final.television, second.seasonId, replacement)).toMatchObject({ workUnits: 5, returningRole: false })
  expect(tvCreditPractice(final.television, second.seasonId, first.roster.cast.support)).toMatchObject({ workUnits: 5, returningRole: true })
  expect(final.television!.agreements.find(row => row.seasonId === second.seasonId)?.received).toBe(600_000)
  expect(deliveredTvCreditsByPerson(final.television).get(replacement)?.map(credit => credit.workLabel)).toEqual(['Season 2'])
  expect(deliveredTvCreditsByPerson(final.television).get(first.roster.cast.lead)?.length).toBe(2)
})

it('keeps paid options distinct from new offers, honors their dates and charges once on a counter', () => {
  const { state, first } = liveOutsideSeason()
  const draft = { firstSeasonId: first.seasonId, slot: 'lead', talentId: first.roster.cast.lead, form: 'option' } as const
  expect(tvReturnChoices(state, first.seasonId, 'lead').filter(x => x.returning)).toEqual([
    expect.objectContaining({ talentId: draft.talentId, refusal: null })])
  const q = tvReturnPreview(state, { ...draft, fee: 0 })
  const countered = applyActions(state, [{ kind: 'offerTvReturn', ...draft, fee: Math.ceil(q.ask * 0.75) }])
  const deal = tvRenewalBoard(countered)[0]!.deals[0]!
  expect(deal.status).toBe('countered')
  expect(countered.studio.cash).toBe(state.studio.cash)
  expect(tvRenewalBoard(withCash(countered, q.optionFee - 1))[0]!.deals[0]!.counterRefusal).toMatch(/Cash/)
  const accept = { kind: 'acceptTvReturnCounter', dealId: deal.id } as const
  const held = reload(applyActions(countered, [accept]))
  expect(held.studio.cash).toBe(state.studio.cash - q.optionFee)
  expect(() => applyActions(held, [accept])).toThrow()
  expect(reservedTvReturnActors(held, q.fromWeek! - 1, q.fromWeek!).has(draft.talentId)).toBe(false)
  expect(reservedTvReturnActors(held, q.fromWeek!, q.fromWeek! + 1).has(draft.talentId)).toBe(true)
  const delivered = tickUntil(held, s => s.television!.seasons[1]!.status === 'delivered', 20, 'season one delivery')
  expect(() => applyActions(delivered, [{ kind: 'releaseTalent', talentId: draft.talentId }])).toThrow(/Waive/)
  const waive = { kind: 'waiveTvReturn', dealId: deal.id } as const
  const waived = reload(applyActions(delivered, [waive]))
  expect(tvRenewalBoard(waived)[0]!.deals[0]!.status).toBe('waived')
  expect(waived.studio.cash).toBe(delivered.studio.cash)
  expect(reservedTvReturnActors(waived, q.fromWeek!, q.fromWeek! + 1).size).toBe(0)
  expect(() => applyActions(waived, [waive])).toThrow()
  const freed = applyActions(waived, [{ kind: 'releaseTalent', talentId: draft.talentId }])
  expect(tvReturnPreview(freed, { ...draft, form: 'fresh', fee: q.ask }).refusal).toMatch(/contract/)
})

it('keeps a fresh refusal, an expired renewal and cancellation from creating work or a performer payment', () => {
  const { state, first } = liveOutsideSeason()
  const cancelled = applyActions(state, [{ kind: 'cancelTvSeason', seasonId: first.seasonId }])
  expect(tvRenewalBoard(cancelled)[0]!).toMatchObject({ status: 'passed', reason: expect.stringMatching(/cancelled/) })
  const delivered = tickUntil(state, s => s.television!.seasons[1]!.status === 'delivered', 20, 'season one delivery')
  const draft = { firstSeasonId: first.seasonId, slot: 'support', talentId: first.roster.cast.support, form: 'fresh', fee: 0 } as const
  const declined = reload(applyActions(delivered, [{ kind: 'offerTvReturn', ...draft }]))
  expect(tvRenewalBoard(declined)[0]!.deals[0]!).toMatchObject({ status: 'declined', agreedFee: 0 })
  expect(declined.studio.cash).toBe(delivered.studio.cash)
  expect(() => applyActions(declined, [{ kind: 'acceptTvReturnCounter', dealId: declined.television!.renewals!.deals[0]!.id }])).toThrow()
  const end = tvRenewalBoard(delivered)[0]!.expiresWeekExclusive
  const expired = tickUntil(declined, s => s.market.tick === end, 90, 'renewal expires')
  expect(tvRenewalBoard(expired)[0]!.status).toBe('expired')
  expect(() => applyActions(expired, [{ kind: 'orderSecondTvSeason', firstSeasonId: first.seasonId, roster: first.roster }])).toThrow(/expired/)
  expect(expired.television!.seasons.length).toBe(2)
})

it('reopens the outgoing root without phantom options, and refuses altered signed fees or missing option payments', () => {
  const { state, first } = liveOutsideSeason()
  expect(reload(state).television).toEqual(state.television)
  expect(state.television!.version).toBe(2)
  expect(tvRenewalBoard(state)[0]!.deals).toEqual([])
  const draft = { firstSeasonId: first.seasonId, slot: 'antagonist', talentId: first.roster.cast.antagonist, form: 'option' } as const
  const quote = tvReturnPreview(state, { ...draft, fee: 0 })
  const held = applyActions(state, [{ kind: 'offerTvReturn', ...draft, fee: quote.ask }])
  const broken = JSON.parse(exportCurrentState(held))
  const receipt = broken.state.television.receipts.find((r: { kind: string }) => r.kind === 'returnOptionFee')
  receipt.amount += 1
  expect(() => importSave(JSON.stringify(broken))).toThrow(/fee|receipt/)
  receipt.amount -= 1
  broken.state.television.receipts = broken.state.television.receipts.filter((r: { kind: string }) => r.kind !== 'returnOptionFee')
  expect(() => importSave(JSON.stringify(broken))).toThrow(/fee|receipt/)
})

it('passes on a delivered but late Season 1 and frees the signed return while preserving its paid option', () => {
  const { state, first, competingFilm } = liveOutsideSeason(true)
  const role = { firstSeasonId: first.seasonId, slot: 'lead', talentId: first.roster.cast.lead, form: 'option' } as const
  const q = tvReturnPreview(state, { ...role, fee: 0 })
  const signed = applyActions(state, [{ kind: 'offerTvReturn', ...role, fee: q.ask }])
  let waiting = tickUntil(signed, s => s.market.tick === first.commitWeek + 10, 11, 'competing film occupying the stage')
  waiting = applyActions(waiting, [{ kind: 'cancel', productionId: competingFilm! }])
  const delivered = tickUntil(waiting, s => s.television!.seasons[1]!.status !== 'live', 15, 'late first season delivery')
  const work = delivered.television!.seasons[1]!
  expect(work.status).toBe('delivered')
  expect(work.deliveredWeek!).toBeGreaterThan(work.dueWeek)
  const board = tvRenewalBoard(reload(delivered))[0]!
  expect(board.status).toBe('passed')
  expect(board.reason).toContain(`week ${work.deliveredWeek}`)
  expect(board.deals[0]!.status).toBe('expired')
  expect(reservedTvReturnActors(delivered, board.fromWeek, board.latestEndWeekExclusive).size).toBe(0)
  expect(delivered.television!.receipts.filter(r => r.kind === 'returnOptionFee')).toHaveLength(1)
  expect(delivered.television!.receipts.filter(r => r.kind === 'returnRoleFee')).toHaveLength(0)
})


it('reopens a same-week signed option and cancellation, and closes unsigned option counters on delivery', () => {
  const { state, first } = liveOutsideSeason()
  const draft = { firstSeasonId: first.seasonId, slot: 'support', talentId: first.roster.cast.support, form: 'option' } as const
  const terms = tvReturnPreview(state, { ...draft, fee: 0 })
  const cancelled = reload(applyActions(state, [
    { kind: 'offerTvReturn', ...draft, fee: terms.ask },
    { kind: 'cancelTvSeason', seasonId: first.seasonId },
  ]))
  expect(tvRenewalBoard(cancelled)[0]!.deals[0]!.status).toBe('expired')
  expect(cancelled.television!.receipts.filter(row => row.kind === 'returnOptionFee')).toHaveLength(1)
  const countered = applyActions(state, [{ kind: 'offerTvReturn', ...draft, fee: Math.ceil(terms.ask / 2) }])
  const delivered = tickUntil(countered, s => s.television!.seasons[1]!.status === 'delivered', 20, 'first season delivery')
  const deal = tvRenewalBoard(reload(delivered))[0]!.deals[0]!
  expect(deal).toMatchObject({ status: 'expired', counterRefusal: expect.any(String), waiveRefusal: expect.any(String) })
})
