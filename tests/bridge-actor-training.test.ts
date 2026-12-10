import { expect, it } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID, validateQuote } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { seasonRoute } from './helpers/p18-route.js'
import { tick } from '../src/core/tick.js'

it('quotes an exact employee and stage, reserves and refunds once, and preserves public course history', () => {
  const { state, roster } = seasonRoute()
  let session = new BridgeSession(state, 'training-studio')
  const board = () => session.snapshot().snapshot.talent.talent.roster.training
  const envelope = (commandId: string) => ({ protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID,
    sessionId: session.sessionId, expectedStateRevision: session.stateRevision, commandId })
  const submit = (intentId: string, id: string) => session.command({ ...envelope(id), type: 'submitIntent', payload: { intentId } })
  const stage = board().facilities.find(row => row.freeSlots > 0)!
  const draft = { talentId: roster.cast.lead, facilityId: stage.facilityId, skill: 'comicTiming' } as const
  const request = { ...envelope('review'), type: 'quoteActorTraining' as const, draft }
  expect(validateQuote(request).ok).toBe(true)
  const initial = session.quote(request)
  if (!initial.accepted) throw new Error('Expected a training review')
  expect(initial.quote).toMatchObject({ok: true, price: 4000, durationWeeks: 4, refund: 0, talentId: draft.talentId, facilityId: stage.facilityId})
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioActorTrainingQuote, initial.quote)).toEqual(initial.quote)
  expect(session.gameState.studio.cash).toBe(state.studio.cash)
  const purchase = { ...envelope('pay'), type: 'submitIntent' as const, payload: { intentId: initial.quote.intentId } }
  expect(session.command(purchase).accepted).toBe(true)
  expect(session.command(purchase).accepted).toBe(true)
  expect(session.gameState.studio.cash).toBe(state.studio.cash - 4000)
  expect(board().facilities.find(s => s.facilityId === stage.facilityId)?.freeSlots).toBe(stage.freeSlots - 1)
  expect(board().courses).toHaveLength(1)
  const employee = session.snapshot().snapshot.talent.talent.roster.rows.find(row => row.talentId === draft.talentId)!
  expect(employee.currentWork).toContain(stage.name)
  expect(employee.currentWork).toContain('Returns week ' + initial.quote.throughWeekExclusive)
  const contractActions = () => session.snapshot().snapshot.talent.talent.profiles
    .find(row => row.talentId === draft.talentId)!.employment.contract!.actions
  expect(contractActions().releaseAvailable).toBe(false)
  const releaseReason = contractActions().releaseReason
  expect(releaseReason).toContain('Comic timing')
  expect(releaseReason).toContain(stage.name)
  expect(releaseReason).toContain('week ' + initial.quote.throughWeekExclusive)
  const release = session.quote({ ...envelope('release-during-training'), type: 'quoteContract',
    draft: { verb: 'release', talentId: draft.talentId, termWeeks: null } })
  if (!release.accepted || release.quote.kind !== 'releaseTalent') throw new Error('Expected a release review')
  expect(release.quote).toMatchObject({ ok: false, refusalReason: releaseReason, refusalRemedy: expect.stringContaining('Cancel') })
  expect(submit(release.quote.intentId, 'refused-release').accepted).toBe(false)
  const courseId = board().courses[0]!.courseId
  session = new BridgeSession(tick(tick(session.gameState)), 'training-week-two')
  const before = session.exportSaveJson()
  const cancel = (talentId: string) => session.quote({ ...envelope('review-' + talentId), type: 'quoteCancelActorTraining', draft: {courseId, talentId} })
  const wrong = cancel(roster.cast.antagonist)
  if (!wrong.accepted) throw new Error('Expected a refused review')
  expect(wrong.quote.ok).toBe(false)
  expect(submit(wrong.quote.intentId,'wrong-person').accepted).toBe(false)
  const cancellation = cancel(draft.talentId)
  if (!cancellation.accepted) throw new Error('Expected a cancellation review')
  expect(cancellation.quote).toMatchObject({ok: true, refund: 2000, workedWeeks: 2, courseId, talentId: draft.talentId})
  expect(submit(cancellation.quote.intentId,'refund').accepted).toBe(true)
  expect(submit(cancellation.quote.intentId,'repeat-refund').accepted).toBe(false)
  session = BridgeSession.fromSaveJson(session.exportSaveJson(), 'cancelled-course-return')
  expect(board().courses[0]).toMatchObject({status:'cancelled', refundPaid:2000, scoutedBefore:null})
  expect(board().facilities.find(s => s.facilityId === stage.facilityId)?.freeSlots).toBe(stage.freeSlots)
  expect(contractActions().releaseAvailable).toBe(true)
  session = BridgeSession.fromSaveJson(before, 'finish-training')
  session = new BridgeSession(tick(tick(session.gameState)), 'course-completed')
  expect(board().courses[0]).toMatchObject({status:'completed', workedWeeks:4, scoutedBefore:expect.any(Number), ovrAfter:expect.any(Number)})
  expect(board().courses[0]).not.toHaveProperty('craftGain')
  expect(contractActions().releaseAvailable).toBe(true)
  expect(board().actors.find(a => a.talentId === draft.talentId)?.focusOptions).toHaveLength(6)
  expect(parseWireValue(BRIDGE_SCHEMA.$defs.StudioActorTrainingBoard, board())).toEqual(board())
})
