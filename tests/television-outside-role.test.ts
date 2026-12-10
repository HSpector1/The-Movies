import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { importSave, exportCurrentState, migrateToLive } from '../src/core/save.js'
import { tvOutsideRoleBoard, tvOutsideRolePreview } from '../src/core/tvOutsideRole.js'
import { independentPitch } from './helpers/tv-outside-role.js'
import { tick } from '../src/core/tick.js'
import type { GameState } from '../src/core/types.js'

const restore = (state: GameState) => migrateToLive(importSave(exportCurrentState(state))).state

it('a real outside pilot buys the named supporting performance after a licensed audience recognized the actor on another property', () => {
  const receipt = JSON.parse(readFileSync(new URL('./fixtures/television/paid-outside-role-receipt.json', import.meta.url), 'utf8'))
  const pitched = independentPitch()
  const source = pitched.television!.seasons[0]!
  expect(tvOutsideRoleBoard(pitched)).toHaveLength(1)
  expect(tvOutsideRolePreview(pitched, pitched.television!.pilotPitches![0]!.pitchId)).toBeNull()
  const pitch = pitched.television!.pilotPitches!.at(-1)!
  expect(pitch.outsideRole).toMatchObject({ sourceSeasonId: source.seasonId, talentId: source.roster.cast.lead, status: 'offered' })
  expect(tvOutsideRolePreview(pitched, pitch.pitchId)).toMatchObject({
    talentId: receipt.talentId, name: receipt.performer, evidence: receipt.segment, requiredCash: receipt.requiredCash,
  })
  const rider = pitch.outsideRole!
  const offered = pitched.studio.cash
  const accept = { kind: 'acceptTvOutsideRole' as const, pitchId: pitch.pitchId, talentId: rider.talentId, expectedFee: rider.fee }
  let signed = applyActions(restore(pitched), [accept])
  let project = signed.television!.seasons.at(-1)!
  expect(project.roster.cast.support).toBe(rider.talentId)
  expect(project.propertyId).not.toBe(source.propertyId)
  expect(project.credits.find(credit => credit.role === 'support')?.talentId).toBe(rider.talentId)
  expect(signed.studio.cash - offered).toBe(signed.television!.agreements.at(-1)!.terms.advance - rider.fee)
  expect(() => applyActions(signed, [accept])).toThrow()
  expect(signed.television!.receipts.filter(item => item.kind === 'outsideRoleFee')).toHaveLength(1)
  const cancellation = applyActions(signed, [{ kind: 'cancelTvSeason', seasonId: project.seasonId }])
  expect(restore(cancellation).television!.receipts.some(item => item.kind === 'outsideRoleDeliveryPayment')).toBe(false)
  for (let week = 0; week < 14 && project.status === 'live'; week++) {
    signed = tick(signed, { develop: true })
    project = signed.television!.seasons.at(-1)!
  }
  expect(project.status).toBe('delivered')
  expect(project.deliveredWeek).toBe(receipt.deliveredWeek)
  expect(signed.television!.receipts.filter(row => row.kind === 'outsideRoleFee' || row.kind === 'outsideRoleDeliveryPayment')).toEqual(receipt.supplementalPayments)
  expect(signed.ledger.filter(row => receipt.supplementalPayments.some((payment: { receiptId: string }) => payment.receiptId === row.note))).toEqual(receipt.actualLedger)
  expect(project.firstAiring).toBeUndefined()
  signed = restore(tick(signed, { develop: true }))
  expect(signed.television!.receipts.filter(item => item.kind === 'outsideRoleDeliveryPayment')).toMatchObject([{ amount: rider.deliveryPremium, pitchId: pitch.pitchId }])
  expect(signed.television!.seasons.at(-1)!.firstAiring?.segments[0]!.recognition).toContainEqual(
    expect.objectContaining({ talentId: rider.talentId, role: 'support' }))
})

it('keeps the base pilot when the studio declines, charges nothing on expiry, and rejects stale identity and terms', () => {
  const state = independentPitch()
  const pitch = state.television!.pilotPitches!.at(-1)!
  const rider = pitch.outsideRole!
  expect(rider).toBeDefined()
  const accept = { kind: 'acceptTvOutsideRole' as const, pitchId: pitch.pitchId, talentId: rider.talentId, expectedFee: rider.fee }
  expect(() => applyActions(state, [{ ...accept, expectedFee: rider.fee + 1 }])).toThrow()
  expect(() => applyActions(state, [{ ...accept, talentId: pitch.commission.roster.cast.support }])).toThrow()
  const declined = restore(applyActions(state, [{ kind: 'declineTvOutsideRole', pitchId: pitch.pitchId }]))
  expect(() => applyActions(declined, [accept])).toThrow()
  const original = restore(applyActions(declined, [{ kind: 'acceptTvPilot', pitchId: pitch.pitchId }]))
  expect(original.television!.seasons.at(-1)!.roster).toEqual(pitch.commission.roster)
  expect(original.television!.receipts.some(item => item.kind === 'outsideRoleFee')).toBe(false)
  let expired = state
  while (expired.market.tick < pitch.expiresWeekExclusive) expired = tick(expired, { develop: true })
  expect(() => applyActions(restore(expired), [accept])).toThrow()
})

it('preserves the original pitch while the offered performer is free to leave, and checks the extra fee before admitting a pilot', () => {
  const state = independentPitch()
  const pitch = state.television!.pilotPitches!.at(-1)!
  const role = pitch.outsideRole!
  const preview = tvOutsideRolePreview(state, pitch.pitchId)!
  const action = { kind: 'acceptTvOutsideRole' as const, pitchId: pitch.pitchId, talentId: role.talentId, expectedFee: role.fee }
  const short = { ...state, studio: { ...state.studio, cash: preview.requiredCash! - 1 } }
  expect(tvOutsideRolePreview(short, pitch.pitchId)?.refusal).toMatch(/cash must cover/i)
  expect(() => applyActions(short, [action])).toThrow(/cash must cover/i)
  const released = applyActions(state, [{ kind: 'releaseTalent', talentId: role.talentId }])
  expect(() => applyActions(restore(released), [action])).toThrow(/agreement behind this fee has ended/i)
  const base = applyActions(released, [{ kind: 'acceptTvPilot', pitchId: pitch.pitchId }])
  expect(restore(base).television!.seasons.at(-1)!.roster).toEqual(pitch.commission.roster)
})

it('refuses forged audience justification, payment terms, substituted casting and missing payroll-independent role charges', () => {
  const state = independentPitch()
  const pitch = state.television!.pilotPitches!.at(-1)!
  const role = pitch.outsideRole!
  const signed = applyActions(state, [{ kind: 'acceptTvOutsideRole', pitchId: pitch.pitchId, talentId: role.talentId, expectedFee: role.fee }])
  const edits: ((copy: GameState) => void)[] = [
    copy => { copy.television!.pilotPitches!.at(-1)!.outsideRole!.sourceSeasonId = signed.television!.seasons.at(-1)!.seasonId },
    copy => { copy.television!.pilotPitches!.at(-1)!.outsideRole!.fee++ },
    copy => { copy.television!.pilotPitches!.at(-1)!.outsideRole!.deliveryPremium++ },
    copy => { copy.television!.seasons.at(-1)!.roster.cast.support = pitch.commission.roster.cast.support },
    copy => { copy.television!.receipts = copy.television!.receipts.filter(r => r.kind !== 'outsideRoleFee') },
  ]
  for (const edit of edits) {
    const copy = structuredClone(signed)
    edit(copy)
    expect(() => restore(copy)).toThrow()
  }
})
