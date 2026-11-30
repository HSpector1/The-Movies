import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {basename, dirname, join} from 'node:path'
import {test} from 'vitest'
import {base, drainPlayer, ticksTo, recordOf, loansOf, PLAYER, R03} from '@m4-engine/tests/helpers/p15b-live.ts'
import {manifestPin} from '@m4-engine/tests/p14d1-rival-shelving-fixtures.ts'
import {actualEstatePrior} from '@m4-engine/tests/helpers/p16-actual-estate.ts'
import {applyActions} from '@m4-engine/src/core/actions.ts'
import {tick} from '@m4-engine/src/core/tick.ts'
import {terminationCost} from '@m4-engine/src/core/employment.ts'
import {libraryValuationV1} from '@m4-engine/src/core/propertyValuation.ts'
import {absorptionAsk, closeAbsorption} from '@m4-engine/src/core/acquisition.ts'
import {currentHolder, resolveTitles, subjectsHeldBy} from '@m4-engine/src/core/rights.ts'
import {exportCurrentState, importSave, migrateToLive, makeSave, LIVE_SAVE_VERSION} from '@m4-engine/src/core/save.ts'
import {BridgeSession, authoritativeDigest} from '@m4-engine/bridge/session.ts'
import {BRIDGE_SCHEMA, PROTOCOL_VERSION, PROJECTION_VERSION, SCHEMA_ID, validateQuote, validateIndustry, validateCommand} from '@m4-engine/bridge/protocol.ts'
import {parseWireValue} from '@m4-engine/bridge/schema/runtime.ts'
import {DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS as limits} from '@m4-engine/bridge/runtime-checkpoint.ts'
import {initialCampaignLibrary, encodeCampaignLibrary, loadCampaignLibrary} from '@m4-engine/bridge/runtime/campaign-library.ts'
import {engineCommit, json, sha, write} from './engine-runtime.mjs'

const envelope = session => ({protocolVersion:PROTOCOL_VERSION, schemaId:SCHEMA_ID,
  sessionId:session.sessionId, expectedStateRevision:session.stateRevision})
const wire = (name, value) => assert.deepEqual(parseWireValue(BRIDGE_SCHEMA.$defs[name],value),value)
const family = {quoteLoan:'takeLoan', quotePaidDueDiligence:'requestDueDiligence', quoteHealthyAbsorption:'absorbStudio'}

function submit(session, intentId, commandId, revision=session.stateRevision) {
  const request = {...envelope(session), expectedStateRevision:revision, commandId, type:'submitIntent', payload:{intentId}}
  const validated = validateCommand(request)
  assert(validated.ok)
  const response = session.command(validated.command)
  wire(response.accepted ? 'StudioBridgeAcceptedCommandResponse' : 'StudioBridgeRejectedResponse',response)
  return {request,response}
}

function quote(session, name, type, draft, ok) {
  const before = session.gameState
  const request = {...envelope(session), commandId:'m4-review-'+name, type, draft}
  const parsed = validateQuote(request)
  assert(parsed.ok,JSON.stringify(parsed))
  const response = session.quote(parsed.quote)
  wire('StudioBridgeQuoteResponse',response)
  assert(response.accepted,response.message)
  const q = response.quote
  assert.equal(q.kind,family[type])
  assert.equal(q.ok,ok,name+' '+q.refusalReason)
  assert.equal(q.startsNow,ok)
  assert.equal(q.refusalReason===null,ok)
  assert.equal(response.stateDigest,authoritativeDigest(before))
  assert.equal(response.stateRevision,request.expectedStateRevision)
  assert.equal(session.gameState,before)
  if (!ok) {
    const result = submit(session,q.intentId,'m4-refuse-'+name)
    assert.equal(result.response.reasonCode,'INTENT_NOT_AVAILABLE')
    assert.equal(result.response.stateDigest,response.stateDigest)
    assert.equal(session.stateRevision,response.stateRevision)
    assert.equal(session.gameState,before)
  }
  return {request,response}
}

function commitReviewed(session, pair, core) {
  const {response:review} = pair
  const result = submit(session,review.quote.intentId,'m4-commit-'+review.commandId)
  assert(result.response.accepted,result.response.message)
  assert.equal(session.stateRevision,review.stateRevision+1)
  assert.equal(exportCurrentState(session.gameState),exportCurrentState(core))
  assert.deepEqual(session.command(result.request),result.response)
  const duplicate = submit(session,review.quote.intentId,'m4-duplicate-'+review.commandId)
  assert.equal(duplicate.response.reasonCode,'INTENT_NOT_AVAILABLE')
  assert.equal(duplicate.response.stateDigest,result.response.stateDigest)
  return result
}

function page(session,name,view,targetId=null) {
  const request = {...envelope(session), type:'industryQuery', requestId:'m4-page-'+name,
    view,targetId,page:0,pageSize:50,lane:'recent',period:'all'}
  const parsed=validateIndustry(request)
  assert(parsed.ok)
  const response=session.industry(parsed.request)
  wire('StudioIndustryResponse',response)
  assert.equal(response.view,view)
  assert.equal(response.stateDigest,authoritativeDigest(session.gameState))
  return {request,response}
}

// Reproduce the original loan save/load leaf. The old revision and the old intent independently fail.
function stale(initial, pair, name) {
  const s = new BridgeSession(initial,'m4-stale-'+name)
  const saved = s.save({...envelope(s),commandId:'save-'+name})
  assert(saved.accepted)
  const old = quote(s,'before-load-'+name,pair.request.type,pair.request.draft,true)
  assert(s.load({...envelope(s),commandId:'load-'+name}).accepted)
  assert.equal(authoritativeDigest(s.gameState),old.response.stateDigest)
  const rejected = submit(s,old.response.quote.intentId,'stale-'+name,old.response.stateRevision)
  const forgotten = submit(s,old.response.quote.intentId,'cleared-'+name)
  assert.equal(rejected.response.reasonCode,'STALE_REVISION')
  assert.equal(forgotten.response.reasonCode,'INTENT_NOT_AVAILABLE')
  return {quote:old,stale:rejected,cleared:forgotten}
}

function inspectWorld(world) {
  const reports = world.rights.diligence.filter(d=>d.recipientId===PLAYER)
  const acquisitions = world.rights.absorptions.filter(a=>a.buyerId===PLAYER)
  const titleIds = new Set(acquisitions.flatMap(a=>a.titleEventIds))
  return {week:world.market.tick, cash:world.studio.cash, stateDigest:authoritativeDigest(world),
    loans:loansOf(world,PLAYER), reports:reports.map(({body,...receipt})=>receipt),
    findings:reports.map(r=>r.body), acquisitions:acquisitions.map(a=>({
      id:a.id,week:a.week,buyerId:a.buyerId,targetId:a.targetId,disclosureId:a.disclosureId,
      quotedAtWeek:a.quotedAtWeek,quoteAgePolicyVersion:a.quoteAgePolicyVersion,
      consideration:a.consideration,cashBeforeExits:a.cashBeforeExits,exitCharges:a.exitCharges,
      postExitCash:a.postExitCash,outlay:a.outlay,contracts:a.contracts,facilities:a.facilities,titleEventIds:a.titleEventIds})),
    transferredTitles:world.rights.titleEvents.filter(row=>titleIds.has(row.id)),
    financeRows:world.ledger.filter(r=>['loanPrincipal','loanInstallment','dueDiligenceFee','acquisitionOutlay'].includes(r.kind)),
    targetCashAfterClose:acquisitions.map(a=>world.hollywood.businesses.find(b=>b.studioId===a.targetId).account.cash)}
}

function prepareLoan(f, worlds) {
  manifestPin()
  const origin=base()
  const drained=drainPlayer(origin,origin.studio.cash+1)
  makeSave(drained)
  const warning=ticksTo(drained,134).get(134)
  assert.equal(recordOf(warning,PLAYER).condition.stage,'warning')
  makeSave(warning)
  worlds.warning=warning
  const session=new BridgeSession(warning,'m4-loan')
  f.loanFinance={response:session.snapshot()}
  wire('StudioBridgeSnapshotResponse',f.loanFinance.response)
  f.loanRefused=quote(session,'loan-refused','quoteLoan',{principal:1500},false)
  f.loanLawful=quote(session,'loan-lawful','quoteLoan',{principal:2000},true)
  const terms=f.loanLawful.response.quote
  assert.equal(terms.maximumPrincipal,390000)
  commitReviewed(session,f.loanLawful,applyActions(warning,[{kind:'takeLoan',principal:terms.principal}]))
  const chosen=loansOf(session.gameState,PLAYER).at(-1)
  assert.deepEqual([chosen.principal,chosen.total,chosen.contractedWeek,chosen.installments],
    [terms.principal,terms.total,terms.contractedWeek,terms.installments])
  worlds.quoted=session.gameState
  f.loanOutstanding=quote(session,'outstanding','quoteLoan',{principal:2000},false)
  f.loanStale=stale(warning,f.loanLawful,'loan')

  const shortcut=new BridgeSession(warning,'m4-loan-shortcut')
  const options=shortcut.snapshot().availableIntents.filter(o=>o.kind==='takeLoan')
  assert.equal(options.length,1)
  const [option]=options
  assert.equal(option.confirmation,'required')
  const accepted=submit(shortcut,option.intentId,'m4-shortcut-submit')
  assert(accepted.response.accepted,accepted.response.message)
  assert.equal(exportCurrentState(shortcut.gameState),exportCurrentState(applyActions(warning,[{kind:'takeLoan',principal:terms.maximumPrincipal}])))
  f.shortcut={option,request:accepted.request,confirmed:accepted.response}
  worlds.shortcut=shortcut.gameState
  // Independent reference when the native operator advances a week to exercise revision invalidation.
  const later=new BridgeSession(tick(warning),'m4-loan-later')
  const fresh=quote(later,'fresh-week135','quoteLoan',{principal:2000},true)
  commitReviewed(later,fresh,applyActions(later.gameState,[{kind:'takeLoan',principal:2000}]))
  worlds.quoted135=later.gameState
}

function prepareAcquisition(f,worlds) {
  const initial=actualEstatePrior()
  const week=initial.market.tick
  assert.equal(week,162)
  worlds.industry=initial
  const h=initial.hollywood, source=h.businesses.find(b=>b.studioId===R03)
  assert.equal(source.account.cash,6690650.718992807)
  assert.deepEqual([source.productions.length,source.runs.length],[0,0])
  assert.equal(h.playerStudioId,PLAYER)
  for (const id of [PLAYER,R03]) assert.equal(recordOf(initial,id).condition.stage,'stable')
  const contracts=h.activeEmploymentOrdinals.map(i=>h.employment[i])
    .filter(c=>c.studioId===R03 && c.endedWeek===null && c.terms.startWeek<=week && week<c.terms.endWeekExclusive)
  assert.equal(contracts.length,6)
  assert(contracts.every(c=>c.terms.endWeekExclusive===208))
  const retention={kind:'explicit',contractIds:[contracts[0].contractId]}
  const diligence={target:{kind:'studio',studioId:R03},scope:['rights','employment','liabilities']}
  const session=new BridgeSession(initial,'m4-industry')
  f.studioList=page(session,'studios','studios')
  f.studioDetail=page(session,'studio','studio',R03)
  f.rightsPage=page(session,'rights','rights')
  f.diligenceEmpty=page(session,'empty','diligence')
  assert.deepEqual(f.diligenceEmpty.response.diligence.receipts,[])
  f.diligenceRefused=quote(session,'diligence-refused','quotePaidDueDiligence',{...diligence,scope:[]},false)
  assert.match(f.diligenceRefused.response.quote.refusalReason,/emptyScope/)
  f.diligenceLawful=quote(session,'diligence-lawful','quotePaidDueDiligence',diligence,true)
  assert(!Object.hasOwn(f.diligenceLawful.response.quote,'body'))
  commitReviewed(session,f.diligenceLawful,applyActions(initial,[{kind:'requestDueDiligence',...diligence}]))
  worlds.paid=session.gameState
  const report=worlds.paid.rights.diligence.at(-1)
  assert.equal(report.id,f.diligenceLawful.response.quote.disclosureId)
  assert.equal(report.fee,f.diligenceLawful.response.quote.fee)
  assert.equal(initial.studio.cash-worlds.paid.studio.cash,report.fee)
  assert.equal(worlds.paid.ledger.filter(r=>r.kind==='dueDiligenceFee' && r.note===report.transactionId).length,1)
  f.diligenceList=page(session,'paid','diligence')
  f.diligenceDetail=page(session,'findings','diligence',report.id)
  assert.equal(f.diligenceList.response.diligence.selectedReport,null)
  assert.deepEqual(f.diligenceDetail.response.diligence.selectedReport.body,report.body)
  f.diligenceStale=stale(initial,f.diligenceLawful,'diligence')

  // Original bridge-p16-rights-parity.test.ts#prepared, using the core's real library, exit cost and ask.
  const exits=contracts.slice(1).reduce((sum,c)=>sum+terminationCost(c.terms,week),0)
  const value=libraryValuationV1(worlds.paid,R03,week)
  assert.equal(value.kind,'available')
  const consideration=Math.ceil(absorptionAsk(value.total,source.account.cash-exits))
  const draft={targetId:R03,consideration,disclosureId:report.id,retention}
  f.absorptionUnheld=quote(new BridgeSession(initial,'m4-unheld'),'unheld','quoteHealthyAbsorption',draft,false)
  assert.equal(f.absorptionUnheld.response.quote.refusalReason,'disclosureNotHeld')
  assert.equal(f.absorptionUnheld.response.quote.terms,null)
  f.absorptionRefused=quote(session,'below-ask','quoteHealthyAbsorption',{...draft,consideration:consideration-1},false)
  assert.match(f.absorptionRefused.response.quote.refusalReason,/considerationBelowAsk/)
  f.absorptionUnaffordable=quote(session,'unaffordable','quoteHealthyAbsorption',
    {...draft,consideration:Math.ceil(worlds.paid.studio.cash+source.account.cash+consideration)},false)
  assert.equal(f.absorptionUnaffordable.response.quote.terms.affordable,false)
  assert.match(f.absorptionUnaffordable.response.quote.refusalReason,/insufficientCashAfterReserve/)
  f.absorptionLawful=quote(session,'absorption-lawful','quoteHealthyAbsorption',draft,true)
  const q=f.absorptionLawful.response.quote
  assert.deepEqual(q.terms.retainedContracts,retention.contractIds)
  assert.deepEqual(q.terms.exitedContracts,contracts.slice(1).map(c=>c.contractId))
  assert.equal(q.terms.exitCharges,exits)
  assert.equal(q.terms.affordable,true)
  assert.equal(q.terms.ask,consideration)
  const dated={...draft,quotedAtWeek:q.quotedAtWeek,quoteAgePolicyVersion:q.quoteAgePolicyVersion}
  const core=closeAbsorption(worlds.paid,{...dated,buyerId:PLAYER},week)
  assert.equal(exportCurrentState(applyActions(worlds.paid,[{kind:'absorbStudio',absorption:dated}])),exportCurrentState(core))
  commitReviewed(session,f.absorptionLawful,core)
  worlds.acquired=session.gameState
  const record=worlds.acquired.rights.absorptions.at(-1)
  assert.equal(record.disclosureId,report.id)
  assert.equal(record.outlay,q.terms.outlay)
  assert.equal(worlds.acquired.studio.cash,worlds.paid.studio.cash-record.outlay)
  assert.equal(worlds.acquired.ledger.filter(r=>r.kind==='acquisitionOutlay' && r.note===record.id).length,1)
  const subjects=subjectsHeldBy(resolveTitles(worlds.paid),worlds.paid.rights.estates,R03,week)
  assert.equal(record.titleEventIds.length,subjects.length)
  assert(subjects.length>0)
  for(const subject of subjects) assert.equal(currentHolder(worlds.acquired,subject,week).holderId,PLAYER)
  const reloaded=migrateToLive(importSave(exportCurrentState(worlds.acquired))).state
  assert.equal(exportCurrentState(reloaded),exportCurrentState(worlds.acquired))
  worlds.acquired163=tick(worlds.acquired)
  assert.equal(exportCurrentState(tick(reloaded)),exportCurrentState(worlds.acquired163))
  f.absorptionStale=stale(worlds.paid,f.absorptionLawful,'absorption')

  const partial=new BridgeSession(initial,'m4-partial')
  const partialDraft={...diligence,scope:['rights']}
  const partialQ=quote(partial,'partial-paid','quotePaidDueDiligence',partialDraft,true)
  commitReviewed(partial,partialQ,applyActions(initial,[{kind:'requestDueDiligence',...partialDraft}]))
  const partialReport=partial.gameState.rights.diligence.at(-1)
  f.partialDiligenceDetail=page(partial,'partial-detail','diligence',partialReport.id)
  f.absorptionPartial=quote(partial,'partial','quoteHealthyAbsorption',{...draft,disclosureId:partialReport.id},false)
  assert.equal(f.absorptionPartial.response.quote.refusalReason,'disclosureScope')
  worlds.partial=partial.gameState
  let later=worlds.paid
  while(later.market.tick<report.staleFromWeek) later=tick(later)
  worlds.expired=later
  const expired=new BridgeSession(later,'m4-expired')
  f.expiredDiligenceDetail=page(expired,'expired','diligence',report.id)
  const aged=f.expiredDiligenceDetail.response.diligence.selectedReport
  assert.equal(aged.receipt.fresh,false)
  assert.deepEqual(aged.body,report.body)
  f.estateDiligenceOrigin=page(expired,'estate-lot','estates')
  const estate=f.estateDiligenceOrigin.response.estates.estates.find(e=>e.studioId==='studio-aca408ec-r04')
  const lotDraft={target:{kind:'estateLot',estateId:estate.estateId,lotId:estate.lots[0].lotId},scope:['rights']}
  f.estateDiligenceLawful=quote(expired,'estate-lot-diligence','quotePaidDueDiligence',lotDraft,true)
  f.absorptionExpired=quote(expired,'expired','quoteHealthyAbsorption',draft,false)
  assert.match(f.absorptionExpired.response.quote.refusalReason,/quoteTooOld|staleDisclosure/)
}

const historicPath='docs/engineering/audits/2026-10-22-codebase-review/astra-sprints-22-26/sprint26/lane/full-tree-s26-r1/core-including-bridge.json'
function historicalCases(records) {
  const bytes=readFileSync(join(records,historicPath))
  const digest=sha(bytes)
  assert.equal(digest,'2404dd1da2d4534180064d40f880f091e55bac39dd15fcdfa8c2104342dcc72c')
  const wanted={
    'bridge-p15b5-loan-choice.test.ts':['quotes and commits selected $2000','distinct chosen principals','illegal finite principals','loan quotes use shared stale guard'],
    'bridge-p16-rights-parity.test.ts':['paid preview reveals','held real report prices','unheld and genuinely paid partial-scope'],
    'p16-absorption-public-action.test.ts':['actual held paid report expires'],
    'p16-absorption-clean-target.test.ts':['retains one linked bargain'],
  }
  const outcome=JSON.parse(bytes)
  const passed=[]
  for (const [file,prefixes] of Object.entries(wanted)) {
    const suite=outcome.testResults.find(s=>basename(s.name)===file)
    assert(suite,file)
    for(const prefix of prefixes) {
      const hits=suite.assertionResults.filter(a=>a.title.startsWith(prefix))
      assert.equal(hits.length,1,prefix)
      assert.equal(hits[0].status,'passed',prefix)
      passed.push({file,title:hits[0].title,status:hits[0].status})
    }
  }
  return {file:historicPath,sha256:digest,passed}
}

async function profile(output,name,state) {
  const session=new BridgeSession(state,'m4-native-'+name)
  const checkpoint=session.exportRuntimeCheckpointEncoded().encoded
  const library=initialCampaignLibrary(session,limits,checkpoint)
  assert.equal(library.records.length,1)
  library.records[0].label='M4 '+name
  const bytes=await encodeCampaignLibrary(library)
  const loaded=loadCampaignLibrary(bytes,limits)
  const stateDigest=authoritativeDigest(state)
  assert.equal(loaded.session.snapshot().stateDigest,stateDigest)
  assert.equal(loaded.library.records[0].checkpointJson,checkpoint)
  return {...write(output,'profiles/'+name+'/bridge-runtime/bridge-runtime-v1.json',bytes),week:state.market.tick,
    catalogueId:library.records[0].id,sessionId:loaded.session.sessionId,stateDigest,checkpointSha256:sha(checkpoint)}
}

test('mint authentic loan, diligence and healthy absorption quotes, frozen campaign references and isolated profiles', async ()=>{
  const {M4_ENGINE:engine,M4_OUTPUT:output,M4_PRODUCER:producer,M4_RECORDS:records}=process.env
  const historic=historicalCases(records)
  const save48Path=process.env.P16_JOIN_PREC48_PATH
  const orig=readFileSync(join(dirname(save48Path),'CAPTURE-MANIFEST.json'))
  assert.equal(sha(orig),'e7cf4625a1198ff229047460a5c25b82f50e70e5efa2523474abe2ade161a528')
  const capture=JSON.parse(orig), save48=capture.files.find(f=>f.name===basename(save48Path))
  const bytes=readFileSync(save48Path)
  assert.equal(sha(bytes),save48.sha256)
  assert.equal(bytes.length,save48.bytes)
  const save42Dir='tests/fixtures/p14/genuine-v42-pre-shelving'
  const save42Manifest=readFileSync(join(engine,save42Dir,'MANIFEST.json'))
  const save42=JSON.parse(save42Manifest).inputs.find(i=>i.name==='genuine-v42-rival-stall-week-130')
  const provenance42=readFileSync(join(engine,save42Dir,save42.name+'.provenance.json'))
  const f={},worlds={}
  prepareLoan(f,worlds)
  console.log('Loan choices, shortcut, refused and stale work complete')
  prepareAcquisition(f,worlds)
  console.log('Paid detail, stale/refused histories and R03 close/replay complete')
  const sourcePaths=['tests/bridge-p15b5-loan-choice.test.ts','tests/bridge-astra20-intent-confirmation.test.ts',
    'tests/bridge-p16-rights-parity.test.ts','tests/bridge-p16-paid-reports.test.ts','tests/p16-absorption-public-action.test.ts',
    'tests/p16-absorption-clean-target.test.ts','tests/bridge-p16-absorption-finance.test.ts','tests/helpers/p16-actual-estate.ts',
    'tests/helpers/p15b-live.ts','tests/p14d1-rival-shelving-fixtures.ts','src/core/actions.ts','src/core/dueDiligence.ts',
    'src/core/rights.ts','src/core/acquisition.ts','src/core/quoteAge.ts','src/core/corporateConditionLive.ts','src/core/studioLoan.ts',
    'src/core/employment.ts','src/core/propertyValuation.ts','src/core/tick.ts','src/core/save.ts','bridge/protocol.ts',
    'bridge/schema/bridge-schema.ts','bridge/schema/industry-schema.ts','bridge/schema/runtime.ts','bridge/session.ts',
    'bridge/loan.ts','bridge/rights.ts','bridge/rightsDesk.ts','bridge/paidReports.ts','bridge/industry.ts',
    'bridge/runtime-checkpoint.ts','bridge/runtime/campaign-library.ts','bridge/runtime/campaign-storage-codec.ts']
  const sourceHashes=Object.fromEntries(sourcePaths.map(path=>[path,sha(readFileSync(join(engine,path)))]))
  const scripts=Object.fromEntries(['generate.mjs','engine-runtime.mjs','financial-producer.test.mjs','readback.py']
    .map(path=>[path,sha(readFileSync(join(producer,path)))]))
  const fixtureDir='unity/Assets/Studio/Tests/EditMode/Fixtures/'
  const fixture=write(output,fixtureDir+'m4-financial-quotes.json',json(f))
  const devices=[
    'The authentic Save42 p13a-core-causal-01 week 130 was migrated by the original helper. The published p15b5 route adds a reconciled publicity expense equal to the player balance plus one dollar, then advances four ordinary weeks to warning. These are prepared player-eligibility controls.',
    'Original week-162 Save48 belongs to the R04 capture. Its historical producer charged 10,000,000 to a settled R04 production, project, film, cash and closing finance period, and advanced normally. The R03 acquisition target is unchanged. The current helper verifies and migrates the predecessor. No healthy studio or earned capital is manufactured for this replay.',
    'The healthy R03 test bought all three actual scopes, selected the first of six live contracts and priced its single bid with the engine library valuation, termination costs and absorptionAsk, following the passing historical Bridge route. Quoted, shortcut, partial and expired branches are independent.',
    'Shortcut confirmation is a client gesture. The wire publishes a required option and accepts the subsequent submitIntent. The archived fixture records the actual Bridge option and command; native traces establish the first gesture sent no command.',
    'Previews, industry pages, report scopes, success and refusals are produced by the pinned Bridge. Recipient-only findings appear only in paid report details. Campaign files and readback references are test controls. Native player actions need separate observation.',
  ]
  const binding={kind:'native-financial-quote-fixture/v1',engineCommit,protocolVersion:PROTOCOL_VERSION,projectionVersion:PROJECTION_VERSION,
    schemaId:SCHEMA_ID,liveSaveVersion:LIVE_SAVE_VERSION,fixture,sourceHashes,scripts,historic,captureBinding:{
      save42:{...save42,manifestSha256:sha(save42Manifest),provenanceSha256:sha(provenance42)},
      save48:{...save48,manifestSha256:sha(orig),captureWriter:capture.source,originalScope:capture.scope}},
    devices,scenarios:Object.keys(f)}
  const manifest=write(output,fixtureDir+'m4-financial-quotes.manifest.json',json(binding))
  const metas=[]
  for(const [name,guid] of [['m4-financial-quotes.json','fa0ab48ee1a2416185ab382773e75177'],
    ['m4-financial-quotes.manifest.json','6a8ad61e4162419e82cd406998b6a636']]) {
    metas.push(write(output,fixtureDir+name+'.meta','fileFormatVersion: 2\nguid: '+guid+'\nTextScriptImporter:\n  externalObjects: {}\n  userData:\n  assetBundleName:\n  assetBundleVariant:\n'))
  }
  const profiles={}
  for (const name of ['warning','industry','paid','partial','expired','acquired']) profiles[name]=await profile(output,name,worlds[name])
  const referenceOnly=Object.fromEntries(Object.entries(worlds).map(([name,world])=>[name,inspectWorld(world)]))
  write(output,'PROVENANCE.json',json({...binding,kind:'m4-financial-producer/v1',seed:worlds.industry.seed,player:PLAYER,target:R03,
    profiles,referenceOnly,files:[fixture,manifest,...metas,...Object.values(profiles)]}))
},300000)
