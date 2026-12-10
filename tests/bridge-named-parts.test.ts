import { expect, test } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID, validateQuote } from '../bridge/protocol.ts'
import type { BridgeCastingDraftPayload } from '../bridge/schema/bridge-schema.ts'
import { namedPartOpening, advanceNamedPartProduction } from './helpers/named-part-film.js'

test('binds named character reviews to the exact screenplay, casting choice and revision; omission is free', () => {
  const { state, projectId, talentId } = namedPartOpening()
  const session = new BridgeSession(state, 'named-choice')
  const envelope = (commandId: string) => ({ commandId, protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID,
    sessionId: session.sessionId, expectedStateRevision: session.stateRevision })
  const submit = (id: string, intentId: string) => session.command({ ...envelope(id), type: 'submitIntent', payload: {intentId} })
  const read = () => session.snapshot().snapshot.development.development.board!.projects.find(project => project.projectId === projectId)!.namedPart!
  const request = { ...envelope('author'), type: 'quoteAuthorNamedPart' as const, draft: {projectId, characterName: 'Mara Vale'} }
  expect(read()).toMatchObject({canAuthor:true, canChoose:false, part:null})
  expect(validateQuote(request).ok).toBe(true)
  const wrong = session.quote({ ...request, ...envelope('missing-script'), draft:{projectId:'missing',characterName:'Mara Vale'} })
  if (!wrong.accepted || wrong.quote.ok) throw new Error('Expected a refused screenplay quote')
  expect(submit('missing', wrong.quote.intentId).accepted).toBe(false)
  const author = session.quote(request)
  if (!author.accepted || !author.quote.ok) throw new Error('Expected authoring quote')
  expect(session.gameState.namedParts).toBeUndefined()
  expect(submit('write', author.quote.intentId).accepted).toBe(true)
  const board = read()
  const characterId = board.part!.characterId
  const actor = board.candidates.find(c => c.talentId === talentId)!
  const choose = (id: string, character: string, person: string | null, fee: number) => session.quote({
    ...envelope(id), type: 'quoteChooseNamedPart', draft: { projectId, characterId: character, talentId: person, expectedFee: fee },
  })
  for (const [label, character, person, fee] of [
    ['other-character', characterId+'-other', talentId, actor.fee],
    ['other-person', characterId, 'absent-actor', actor.fee],
    ['different-fee', characterId, talentId, actor.fee + 1],
    ['paid-omission', characterId, null, actor.fee],
  ] as const) {
    const refused = choose('review-'+label,character,person,fee)
    if (!refused.accepted) throw new Error('Expected a named refusal')
    expect(refused.quote.ok).toBe(false)
    expect(submit('try-'+label, refused.quote.intentId).accepted).toBe(false)
  }
  const cast = choose('cast',characterId,talentId,actor.fee)
  const omit = choose('omit',characterId,null,0)
  if (!cast.accepted || !omit.accepted) throw new Error('Expected both legal choices')
  expect(cast.quote).toMatchObject({ok:true,characterName:'Mara Vale',talentName:actor.name,fee:actor.fee,workWeek:actor.workWeek})
  expect(omit.quote).toMatchObject({ok:true,characterName:'Mara Vale',talentId:null,fee:0,workWeek:null})
  expect(cast.quote.intentId).not.toBe(omit.quote.intentId)
  expect(submit('accept-omit',omit.quote.intentId).accepted).toBe(true)
  expect(submit('stale-cast',cast.quote.intentId).accepted).toBe(false)
  expect(read().part).toMatchObject({status:'omitted',fee:0,talentId:null})
  expect(session.gameState.studio.cash).toBe(state.studio.cash)
})

test('charges a separate named engagement on the ordinary greenlight and shows the earned film and performer credit after restart', () => {
  const { state, projectId, production, talentId } = namedPartOpening()
  let session = new BridgeSession(state, 'part-picture')
  const envelope = (commandId: string) => ({ commandId, protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID,
    sessionId: session.sessionId, expectedStateRevision: session.stateRevision })
  const submit = (id: string, intentId: string) => session.command({ ...envelope(id), type: 'submitIntent', payload: {intentId} })
  const project = () => session.snapshot().snapshot.casting.casting.board!.projects.find(row => row.projectId === projectId)!
  const card = project()
  const draft: BridgeCastingDraftPayload = { kind:'greenlightPackage', projectId, slateLead:null, slateAntagonist:null, slateSupport:null,
    directorId:production.directorId, castLead:production.cast.lead, castAntagonist:production.cast.antagonist, castSupport:production.cast.support,
    craftLeadId:production.craftIds[0]!, budgetNegative:card.negativeOptions[0]!.amount, budgetMarketing:card.marketingOptions[0]!.amount, signTalentId:null, signTermWeeks:null }
  const baseline = session.quote({ ...envelope('plain'), type: 'quoteCasting', draft })
  if (!baseline.accepted) throw new Error('Expected legal unmodified package: '+baseline.message)
  const author = session.quote({ ...envelope('author'), type: 'quoteAuthorNamedPart', draft: {projectId, characterName:'Mara Vale'} })
  if (!author.accepted || !submit('author-commit',author.quote.intentId).accepted) throw new Error('Could not add character')
  expect(submit('old-package',baseline.quote.intentId).accepted).toBe(false)
  const board = project().namedPart!
  const candidate = board.candidates.find(c => c.talentId === talentId)!
  const cast = session.quote({ ...envelope('choose'), type:'quoteChooseNamedPart', draft:{projectId, characterId:board.part!.characterId, talentId, expectedFee:candidate.fee} })
  if (!cast.accepted || !submit('choose-commit',cast.quote.intentId).accepted) throw new Error('Could not select performer')
  const conflict = session.quote({ ...envelope('double-cast'), type:'quoteCasting', draft:{ ...draft, castSupport:talentId } })
  expect(conflict.accepted).toBe(false)
  const greenlight = session.quote({ ...envelope('greenlight'), type:'quoteCasting', draft })
  if (!greenlight.accepted || greenlight.quote.kind !== 'greenlightPicture') throw new Error('Expected paid greenlight')
  expect(greenlight.quote.namedPartFee).toBe(candidate.fee)
  expect(greenlight.quote.totalImmediate).toBe(baseline.quote.totalImmediate! + candidate.fee)
  expect(greenlight.quote.freelancerFees).toBe(baseline.quote.freelancerFees)
  expect(submit('film',greenlight.quote.intentId).accepted).toBe(true)
  const booking = session.gameState.namedParts![0]!.bookings[0]!
  expect(booking.status).toBe('booked')
  const before = session.snapshot().snapshot
  expect(before.talent.talent.profiles.find(p => p.talentId === talentId)!.career.namedPartCredits).toBeUndefined()
  let filming = session.gameState
  for (let i = 0; i < 24 && filming.studio.activeProductions.length; i++) filming = advanceNamedPartProduction(filming,booking.productionId)
  session = BridgeSession.fromSaveJson(new BridgeSession(filming,'finished').exportSaveJson(),'reopened')
  const after = session.snapshot().snapshot
  const credits = after.talent.talent.profiles.find(p => p.talentId === talentId)!.career.namedPartCredits
  expect(credits).toEqual([expect.objectContaining({talentId, talentName:candidate.name, characterName:'Mara Vale', fee:candidate.fee})])
  expect(after.releaseResults.results.find(f => f.id === booking.productionId)!.namedPartCredits).toEqual(credits)
})
