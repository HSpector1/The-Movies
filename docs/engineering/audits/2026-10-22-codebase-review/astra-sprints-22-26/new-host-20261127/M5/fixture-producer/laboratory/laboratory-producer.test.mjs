import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {basename, join} from 'node:path'
import {test} from 'vitest'
import {FIGURES, season, tickUntil} from '@m5-engine/tests/helpers/p18-route.ts'
import {queryPlacement} from '@m5-engine/src/core/placement.ts'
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
  const request={...envelope(s), commandId:'m5-lab-quote-'+id,type:'quoteTvCommission',draft}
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
test('pay for and operate a Laboratory from the unmodified P18 opening, then quote and exercise its discoverable season chain',async()=>{
  const {M5_ENGINE:engine,M5_OUTPUT:output,M5_PRODUCER:producer,M5_PRIMARY:primary}=process.env
  const originalBytes=readFileSync(join(primary,'PROVENANCE.json')),original=JSON.parse(originalBytes)
  assert.equal(original.engineCommit,engineCommit);assert.equal(original.kind,'m5-television-producer/v1')
  assert.equal(sha(readFileSync(join(primary,original.fixture.file))),'f8cb13259fb5cdd35614a884262725aa0e311641f43bd47553327f3a98af01a9')
  const source=original.profiles.opening, bytes=readFileSync(join(primary,source.file))
  assert.equal(sha(bytes),'7009b047cb0378e87c19ff23d2b2a8a5b8320148769c3ea712f1692ef12e2539')
  const {session:restored}=loadCampaignLibrary(bytes.toString('utf8'),limits)
  const initial=restored.gameState, inputDigest=authoritativeDigest(initial)
  assert.equal(inputDigest,source.stateDigest);assert.equal(initial.seed,original.seed)
  const f={}, w={}, blueprintId='research-laboratory'
  assert(!initial.placement.facilities.some(p=>p.blueprintId===blueprintId))
  let placement={blueprintId,origin:{gx:0,gy:9}} // original P13A lab construction coordinate
  for(let gy=0;gy<32&&!queryPlacement(initial,placement).ok;gy++)
    for(let gx=0;gx<32&&!queryPlacement(initial,placement).ok;gx++)placement={blueprintId,origin:{gx,gy}}
  const placedQuote=queryPlacement(initial,placement);assert(placedQuote.ok)
  const build=new BridgeSession(initial,'m5-lab-placement')
  const request={...envelope(build),commandId:'m5-laboratory-build',type:'quotePlacement',draft:{verb:'build',...placement}}
  const checked=validateQuote(request);assert(checked.ok)
  const response=build.quote(checked.quote);wire('StudioBridgeQuoteResponse',response)
  assert(response.accepted&&response.quote.ok)
  const paid=commit(build,'place-lab',response.quote.intentId,{kind:'placeFacility',placement})
  const placementRow=paid.placement.facilities.find(r=>r.blueprintId===blueprintId)
  assert(placementRow)
  const capex=paid.ledger.find(r=>r.kind==='constructionCapex'&&r.constructionProjectId===placementRow.projectId)
  assert.equal(capex.amount,-placedQuote.cost);assert.equal(paid.studio.cash,initial.studio.cash+capex.amount)
  let ready=paid
  while(ready.market.tick<placedQuote.completesOnWeek)ready=tick(ready)
  const operational=ready.placement.facilities.find(r=>r.id===placementRow.id)
  assert.equal(operational.status,'operational')
  assert(ready.operations.facilities.some(r=>r.id===operational.facilityId))
  w.laboratory=ready;w.laboratoryNext=tick(ready)
  const s=new BridgeSession(ready,'m5-laboratory-season'), draft=original.draft
  f.openingSnapshot=snapshot(s);f.openingPage=page(s,'opening')
  f.openingLaboratoryPage=page(s,'laboratory','laboratory','placed-'+placementRow.id)
  f.openingRightsPage=page(s,'rights','rights')
  const equipment=f.openingLaboratoryPage.response.laboratory.equipment
  assert(equipment.some(r=>r.holderAdoptionId===draft.adoptionId))
  f.commissionRefused=quote(s,'blank-lab',{...draft,seriesTitle:'   '},'a new series needs a non-empty title')
  f.commissionLawful=quote(s,'lab-season',draft)
  const q=f.commissionLawful.response.quote
  assert.equal(q.terms.fee,FIGURES.fee);assert.equal(q.terms.advance,FIGURES.advance)
  w.live=commit(s,'commission',q.intentId,{kind:'commissionTvSeason',commission:draft})
  f.livePage=page(s,'live');f.liveSnapshot=snapshot(s)
  const seasonId=season(w.live).seasonId
  w.progress=tickUntil(w.live,state=>season(state).work.creditedUnits>=1,4,'one credited unit')
  w.progressNext=tick(w.progress)
  const progress=new BridgeSession(w.progress,'m5-laboratory-progress')
  f.progressPage=page(progress,'progress');f.progressSnapshot=snapshot(progress)
  const terms=f.progressPage.response.television.seasons[0].cancelPreview
  w.cancelled=commit(progress,'cancel',rowOption(progress,f.progressPage,'cancelIntent','cancelTvSeason').intentId,{kind:'cancelTvSeason',seasonId})
  assert.equal(w.cancelled.studio.cash,w.progress.studio.cash-terms.refundPaidNow-terms.chargePaidNow)
  f.cancelledPage=page(progress,'cancelled')
  const dir='unity/Assets/Studio/Tests/EditMode/Fixtures/',file='m5-television-laboratory.json'
  const fixture=write(output,dir+file,json(f))
  const meta=write(output,dir+file+'.meta','fileFormatVersion: 2\nguid: 9aef94eaee974aded18d84a5b5b68a87\nTextScriptImporter:\n  externalObjects: {}\n  userData:\n  assetBundleName:\n  assetBundleVariant:\n')
  const paths=['src/core/actions.ts','src/core/placement.ts','src/core/tick.ts','src/core/tuning.ts','bridge/placement.ts','bridge/laboratory.ts',
    'bridge/television.ts','bridge/session.ts','src/core/tvCommission.ts','src/core/tvView.ts','tests/helpers/p18-route.ts','tests/helpers/p18-season-world.ts','src/harness/p13a/fixtures.ts']
  const sourceHashes=Object.fromEntries(paths.map(path=>[path,sha(readFileSync(join(engine,path)))]))
  const scripts=Object.fromEntries(['generate.mjs','laboratory-producer.test.mjs','engine-runtime.mjs','readback.py'].map(path=>[path,sha(readFileSync(join(producer,path)))]))
  const binding={kind:'m5-legal-laboratory-variant/v1',engineCommit,fixture,sourceHashes,scripts,seed:initial.seed,
    campaignLabel:'M5 laboratory',originalFixtureSHA256:original.fixture.sha256,originalProvenanceSHA256:sha(originalBytes),
    originalOpeningProfileSHA256:sha(bytes),originalOpeningDigest:inputDigest,placementQuote:{request,response},
    placement:placementRow,capex,completed:operational,weekBefore:initial.market.tick,weekOpened:ready.market.tick,
    cashBefore:initial.studio.cash,cashAfterCapex:paid.studio.cash,cashWhenOperational:ready.studio.cash,
    gear:equipment.filter(r=>r.holderAdoptionId===draft.adoptionId),draft,
    procedure:'The published primary P18 opening is read from its hash-verified isolated campaign. Pay for a research laboratory through a genuine Bridge quote and command, advance ordinary engine weeks through completion, then use the same historical commission request. No campaign edits or new funding. The original campaign, its seed and its starting week are preserved.'}
  write(output,'LABORATORY-PROVENANCE.json',json(binding))
  const profiles={laboratory:await profile(output,'laboratory',ready)}
  const referenceOnly=Object.fromEntries(Object.entries(w).map(([k,state])=>[k,inspect(state)]))
  write(output,'PROVENANCE.json',json({...binding,kind:'m5-television-producer/v1',liveSaveVersion:LIVE_SAVE_VERSION,player:initial.hollywood.playerStudioId,
    referenceOnly,profiles,files:[fixture,meta,profiles.laboratory]}))
},300000)
