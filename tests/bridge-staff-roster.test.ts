import { expect, it } from 'vitest'
import { PROTOCOL_VERSION, SCHEMA_ID } from '../bridge/protocol.ts'
import { BRIDGE_SCHEMA } from '../bridge/schema/bridge-schema.ts'
import { parseWireValue } from '../bridge/schema/runtime.ts'
import { BridgeSession } from '../bridge/session.ts'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

it('projects both support jobs and signs them through the native market without a selected movie', () => {
  let session = new BridgeSession(industryManagedStudio('staff-market-wire', {}), 'market-wire')
  for (const job of ['Builder', 'Cleaner']) {
    const candidate = session.snapshot().snapshot.casting.casting.board!.hiringCandidates.find(row => row.professionLabel === job)!
    const term = candidate.offers[0]!
    const envelope = { protocolVersion: PROTOCOL_VERSION, schemaId: SCHEMA_ID, sessionId: session.sessionId,
      expectedStateRevision: session.stateRevision }
    const quote = session.quote({ ...envelope, type: 'quoteCasting', commandId: 'quote-' + job,
      draft: { kind: 'signActor', projectId: null, signTalentId: candidate.talentId, signTermWeeks: term.termWeeks,
        slateLead: null, slateAntagonist: null, slateSupport: null, directorId: null, castLead: null,
        castAntagonist: null, castSupport: null, craftLeadId: null, budgetNegative: null, budgetMarketing: null } })
    if (!quote.accepted) throw new Error(quote.message)
    expect(quote.quote).toMatchObject({ kind: 'signContract', totalImmediate: term.signingBonus, signWeeklySalary: term.weeklySalary })
    const receipt = session.command({ ...envelope, commandId: 'sign-' + job, type: 'submitIntent', payload: { intentId: quote.quote.intentId } })
    expect(receipt.accepted).toBe(true)
    session = BridgeSession.fromSaveJson(session.exportSaveJson(), session.sessionId)
    const snapshot = session.snapshot()
    parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeSnapshotResponse, JSON.parse(JSON.stringify(snapshot)))
    const people = snapshot.snapshot.talent.talent
    expect(people.roster.rows.find(row => row.talentId === candidate.talentId)).toMatchObject({
      professionLabel: job, population: 'employed', ovr: candidate.ovr,
    })
    expect(people.profiles.find(row => row.talentId === candidate.talentId)).toMatchObject({
      professionLabel: job, age: expect.any(Number), employment: { contract: { weeklySalary: term.weeklySalary } },
    })
  }
})
