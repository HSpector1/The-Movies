import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {basename, join} from 'node:path'
import {test} from 'vitest'
import {FIGURES, SEED, request as commissionRequest, season, seasonRoute, tickUntil, withCash} from '@m5-engine/tests/helpers/p18-route.ts'
import {applyActions} from '@m5-engine/src/core/actions.ts'
import {tick} from '@m5-engine/src/core/tick.ts'
import {exportCurrentState, LIVE_SAVE_VERSION} from '@m5-engine/src/core/save.ts'
import {BridgeSession,authoritativeDigest} from '@m5-engine/bridge/session.ts'
import {BRIDGE_SCHEMA,PROTOCOL_VERSION,PROJECTION_VERSION,SCHEMA_ID,validateQuote,validateIndustry,validateCommand} from '@m5-engine/bridge/protocol.ts'
import {parseWireValue} from '@m5-engine/bridge/schema/runtime.ts'
import {DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS as limits} from '@m5-engine/bridge/runtime-checkpoint.ts'
import {initialCampaignLibrary,encodeCampaignLibrary,loadCampaignLibrary} from '@m5-engine/bridge/runtime/campaign-library.ts'
import {engineCommit,json,sha,write} from './engine-runtime.mjs'

const envelope = s => ({protocolVersion:PROTOCOL_VERSION, schemaId:SCHEMA_ID, sessionId:s.sessionId, expectedStateRevision:s.stateRevision})
const wire = (name,value) => assert.deepEqual(parseWireValue(BRIDGE_SCHEMA.$defs[name],value), value)
function submit(s,id,intentId,revision=s.stateRevision) {
  const request={...envelope(s),commandId:'m5-submit-'+id,expectedStateRevision:revision,type:'submitIntent',payload:{intentId}}
  const checked=validateCommand(request)
  assert(checked.ok)
  const response=s.command(checked.command)
  wire(response.accepted?'StudioBridgeAcceptedCommandResponse':'StudioBridgeRejectedResponse',response)
  return {request,response}
}
function quote(s,id,draft,refusal=null) {
  const before=s.gameState
  const request={...envelope(s), commandId:'m5-quote-'+id,type:'quoteTvCommission',draft}
  const checked=validateQuote(request)
  assert(checked.ok,JSON.stringify(checked))
  const response=s.quote(checked.quote)
  wire('StudioBridgeQuoteResponse',response)
  const q=response.quote
  assert(response.accepted && q.kind==='commissionTvSeason')
  assert.equal(q.ok,refusal===null);assert.equal(q.refusalReason,refusal);assert.equal(q.startsNow,q.ok)
  assert.equal(response.stateRevision,request.expectedStateRevision);assert.equal(response.stateDigest,authoritativeDigest(before))
  if(refusal!==null) {
    const {response:rejection}=submit(s,id+'-refused',q.intentId)
    assert.equal(rejection.reasonCode,'INTENT_NOT_AVAILABLE')
    assert.equal(rejection.stateDigest,response.stateDigest)
  }
  assert.equal(s.gameState,before)
  return {request,response}
}
function page(s,id,view='television',targetId=null) {
  const request={...envelope(s),type:'industryQuery',requestId:'m5-page-'+id,view,targetId,page:0,pageSize:50,lane:'recent',period:'all'}
  const checked=validateIndustry(request);assert(checked.ok)
  const response=s.industry(checked.request)
  wire('StudioIndustryResponse',response);assert.equal(response.view,view)
  assert.equal(response.stateDigest,authoritativeDigest(s.gameState))
  return {request,response}
}
function snapshot(s) {
  const response=s.snapshot();wire('StudioBridgeSnapshotResponse',response);return {response}
}
function commit(s,id,intentId,action) {
  const control=applyActions(s.gameState,[action])
  const result=submit(s,id,intentId)
  assert(result.response.accepted,result.response.message)
  assert.equal(exportCurrentState(s.gameState),exportCurrentState(control))
  assert.deepEqual(s.command(result.request),result.response)
  return control
}
function rowOption(s,frame,member,kind) {
  const row=frame.response.television.seasons[0]
  const option=row[member]
  const matches=s.snapshot().availableIntents.filter(o=>o.intentId===option.intentId)
  assert.deepEqual(matches,[option]);assert.equal(option.kind,kind);assert.equal(option.confirmation,'required')
  return option
}
function stale(initial,draft) {
  const s=new BridgeSession(initial,'m5-stale')
  assert(s.save({...envelope(s),commandId:'m5-save'}).accepted)
  const reviewed=quote(s,'stale',draft)
  assert(s.load({...envelope(s),commandId:'m5-load'}).accepted)
  const stale=submit(s,'old-revision',reviewed.response.quote.intentId,reviewed.response.stateRevision)
  const cleared=submit(s,'old-intent',reviewed.response.quote.intentId)
  assert.equal(stale.response.reasonCode,'STALE_REVISION');assert.equal(cleared.response.reasonCode,'INTENT_NOT_AVAILABLE')
  assert.equal(authoritativeDigest(s.gameState),reviewed.response.stateDigest)
  return {quote:reviewed,stale,cleared}
}
function inspect(s) {
  const tv=s.television
  return {week:s.market.tick,cash:s.studio.cash,stateDigest:authoritativeDigest(s),
    series:tv?.series??[],seasons:tv?.seasons??[],agreements:tv?.agreements??[],receipts:tv?.receipts??[],
    financeRows:s.ledger.filter(r=>r.kind.startsWith('tv'))}
}
async function profile(output,name,state) {
  const s=new BridgeSession(state,'m5-native-'+name)
  const encoded=s.exportRuntimeCheckpointEncoded().encoded
  const library=initialCampaignLibrary(s,limits,encoded)
  assert.equal(library.records.length,1)
  library.records[0].label='M5 '+name
  const bytes=await encodeCampaignLibrary(library), read=loadCampaignLibrary(bytes,limits)
  const stateDigest=authoritativeDigest(state)
  assert.equal(read.session.snapshot().stateDigest,stateDigest);assert.equal(read.library.records[0].checkpointJson,encoded)
  return {...write(output,'profiles/'+name+'/bridge-runtime/bridge-runtime-v1.json',bytes),week:state.market.tick,stateDigest,
    catalogueId:library.records[0].id,sessionId:read.session.sessionId,checkpointSha256:sha(encoded)}
}
function historic(records) {
  const file='docs/engineering/audits/2026-10-22-codebase-review/astra-sprints-22-26/sprint26/lane/full-tree-s26-r1/core-including-bridge.json'
  const bytes=readFileSync(join(records,file)),digest=sha(bytes);assert.equal(digest,'2404dd1da2d4534180064d40f880f091e55bac39dd15fcdfa8c2104342dcc72c')
  const results=JSON.parse(bytes).testResults
  const suite=results.find(r=>basename(r.name)==='bridge-p18-season.test.ts')
  const passed=suite.assertionResults.map(r=>({title:r.title,status:r.status}))
  assert.equal(passed.length,6);assert(passed.every(r=>r.status==='passed'))
  return {file,sha256:digest,passed}
}

test('capture authentic P18 Television previews and compare committed campaigns to the core',async()=>{
  const {M5_ENGINE:engine,M5_OUTPUT:output,M5_PRODUCER:producer,M5_RECORDS:records}=process.env
  const history=historic(records),route=seasonRoute(),draft=commissionRequest(route)
  const f={},w={opening:route.state},session=new BridgeSession(w.opening,'m5-season')
  f.openingSnapshot=snapshot(session)
  f.openingPage=page(session,'opening')
  f.openingRightsPage=page(session,'opening-rights','rights')
  const lab=w.opening.placement.facilities.find(p=>p.blueprintId==='research-laboratory' && p.installation===undefined)
  if(lab)f.openingLaboratoryPage=page(session,'opening-laboratory','laboratory','placed-'+lab.id)
  f.commissionRefused=quote(session,'untitled',{...draft,seriesTitle:'   '},'a new series needs a non-empty title')
  f.commissionDoubled=quote(session,'doubled',{...draft,roster:{...draft.roster,directorId:draft.roster.writerId}},'the six roster people must be distinct')
  f.commissionLawful=quote(session,'lawful',draft)
  const q=f.commissionLawful.response.quote
  assert.equal(q.terms.fee,FIGURES.fee);assert.equal(q.terms.advance,FIGURES.advance)
  w.live=commit(session,'commission',q.intentId,{kind:'commissionTvSeason',commission:draft})
  const seasonId=season(w.live).seasonId
  f.liveSnapshot=snapshot(session);f.livePage=page(session,'live')
  f.commissionActive=quote(session,'active',draft,`one active season per studio: "${seasonId}" is live`)
  f.commissionStale=stale(w.opening,draft)
  w.openingNext=tick(w.opening)
  w.progress=tickUntil(w.live,state=>season(state).work.creditedUnits>=1,4,'one credited unit')
  const progress=new BridgeSession(w.progress,'m5-progress')
  f.progressSnapshot=snapshot(progress);f.progressPage=page(progress,'progress')
  const cancel={kind:'cancelTvSeason',seasonId}
  const preview=f.progressPage.response.television.seasons[0].cancelPreview
  assert.deepEqual(preview,{refundDue:120000,refundPaidNow:120000,chargeDue:120000,chargePaidNow:120000,owedAfter:0})
  w.cancelled=commit(progress,'cancel',rowOption(progress,f.progressPage,'cancelIntent','cancelTvSeason').intentId,cancel)
  w.progressNext=tick(w.progress)
  f.cancelledPage=page(progress,'cancelled')
  assert.equal(w.cancelled.studio.cash,w.progress.studio.cash-240000)
  w.broke=applyActions(withCash(w.progress,50000),[cancel])
  f.brokePage=page(new BridgeSession(w.broke,'m5-broke'),'broke')
  assert.deepEqual(f.brokePage.response.television.seasons[0].settlePreview,{outstanding:190000,payableNow:0})
  assert.equal(f.brokePage.response.television.seasons[0].settleIntent,null)
  w.payable=withCash(w.broke,100000)
  const settle=new BridgeSession(w.payable,'m5-payable')
  f.payableSnapshot=snapshot(settle);f.payablePage=page(settle,'payable')
  const row=f.payablePage.response.television.seasons[0]
  assert.deepEqual(row.settlePreview,{outstanding:190000,payableNow:100000})
  w.settled=commit(settle,'settle',rowOption(settle,f.payablePage,'settleIntent','settleTvObligations').intentId,
    {kind:'settleTvObligations',agreementId:row.agreement.agreementId,expectedRemaining:row.settlePreview.outstanding,amount:row.settlePreview.payableNow})
  f.settledPage=page(settle,'settled')
  assert.equal(w.settled.studio.cash,0);assert.equal(f.settledPage.response.television.seasons[0].agreement.outstanding,90000)
  w.payableNext=tick(w.payable)
  const paths=['ui/e2e/p18-season.spec.ts','ui/src/components/P18Season.tsx','tests/bridge-p18-season.test.ts','tests/bridge-astra20-intent-confirmation.test.ts',
    'tests/p18-commission.test.ts','tests/p18-delivery.test.ts','tests/p18-save-step.test.ts','tests/p18-work.test.ts','tests/helpers/p18-season-world.ts',
    'tests/helpers/p18-route.ts','src/harness/p13a/fixtures.ts','src/core/actions.ts','src/core/tick.ts','src/core/save.ts','src/core/tvCommission.ts',
    'src/core/tvReaders.ts','src/core/tvSeason.ts','src/core/tvSettlement.ts','src/core/tvView.ts','bridge/industry.ts','bridge/laboratory.ts',
    'bridge/rightsDesk.ts','bridge/television.ts','bridge/protocol.ts','bridge/schema/bridge-schema.ts','bridge/schema/industry-schema.ts','bridge/schema/runtime.ts',
    'bridge/session.ts','bridge/runtime-checkpoint.ts','bridge/runtime/campaign-library.ts','bridge/runtime/campaign-storage-codec.ts']
  const sourceHashes=Object.fromEntries(paths.map(path=>[path,sha(readFileSync(join(engine,path)))]))
  const scripts=Object.fromEntries(['generate.mjs','television-producer.test.mjs','engine-runtime.mjs','readback.py'].map(path=>[path,sha(readFileSync(join(producer,path)))]))
  const dir='unity/Assets/Studio/Tests/EditMode/Fixtures/',file='m5-television.json',manifest='m5-television.manifest.json'
  const fixture=write(output,dir+file,json(f))
  const devices=['The published P18 season builder creates the seeded campaign through lawful week advances, contracts, greenlight and cancellation, and sound-chain purchase and adoption. Its two disclosed P14B.2 funding rows set campaign cash to $30 million at inception and again on completion of the route.',
    'The commission, first credited unit and full cancellation use this route directly. The separate payable campaign reproduces the Bridge test that sets cash to $50,000 before cancelling the first-unit season and $100,000 after cancellation. Each set includes the original balancing ledger entry. Native users can load that campaign to exercise partial repayment.',
    'The producer uses the pinned historical test helpers, validates the actual requests and responses against projection 71 and compares every accepted financial command to a separate core action.']
  const binding={kind:'native-television-fixture/v1',engineCommit,protocolVersion:PROTOCOL_VERSION,projectionVersion:PROJECTION_VERSION,schemaId:SCHEMA_ID,
    liveSaveVersion:LIVE_SAVE_VERSION,fixture,sourceHashes,scripts,historic:history,seed:SEED,devices,scenarios:Object.keys(f)}
  const bindingFile=write(output,dir+manifest,json(binding)),metas=[]
  for(const [name,guid] of [[file,'5f87347e758940e388b32747fd8de89d'],[manifest,'0ab035695e904b34aaf934dc8308ac06']])
    metas.push(write(output,dir+name+'.meta','fileFormatVersion: 2\nguid: '+guid+'\nTextScriptImporter:\n  externalObjects: {}\n  userData:\n  assetBundleName:\n  assetBundleVariant:\n'))
  const profiles={}
  for(const name of ['opening','payable'])profiles[name]=await profile(output,name,w[name])
  const referenceOnly=Object.fromEntries(Object.entries(w).map(([k,state])=>[k,inspect(state)]))
  write(output,'PROVENANCE.json',json({...binding,kind:'m5-television-producer/v1',player:w.opening.hollywood.playerStudioId,draft,profiles,
    referenceOnly,files:[fixture,bindingFile,...metas,...Object.values(profiles)]}))
},300000)
