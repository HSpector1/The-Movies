import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {test} from 'vitest'
import {greenlight,releaseNewest} from '@m6-engine/tests/helpers/p17-cameo-route.ts'
import {commissionFor} from '@m6-engine/tests/_m4Fixtures.ts'
import {applyActions} from '@m6-engine/src/core/actions.ts'
import {tick} from '@m6-engine/src/core/tick.ts'
import {importSave,exportCurrentState,migrateToLive,LIVE_SAVE_VERSION} from '@m6-engine/src/core/save.ts'
import {BridgeSession,authoritativeDigest} from '@m6-engine/bridge/session.ts'
import {castingProjection} from '@m6-engine/bridge/casting.ts'
import {BRIDGE_SCHEMA,PROTOCOL_VERSION,PROJECTION_VERSION,SCHEMA_ID,validateQuote,validateIndustry,validateCommand} from '@m6-engine/bridge/protocol.ts'
import {parseWireValue} from '@m6-engine/bridge/schema/runtime.ts'
import {DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS as limits} from '@m6-engine/bridge/runtime-checkpoint.ts'
import {initialCampaignLibrary,encodeCampaignLibrary,loadCampaignLibrary} from '@m6-engine/bridge/runtime/campaign-library.ts'
import {engineCommit,json,sha,write} from './engine-runtime.mjs'

const historicalPath='docs/engineering/audits/2026-10-22-codebase-review/sprint16-playtest/owner-saves/p17-cameo-world.json'
const expectedOriginal='95ed888717b8e4df83d354ba5f0fb695f27bbdd60630476d1a939cea6134a84f'
const pageSize=12
const envelope=s=>({protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,sessionId:s.sessionId,expectedStateRevision:s.stateRevision})
function wire(type,obj){assert.deepEqual(parseWireValue(BRIDGE_SCHEMA.$defs[type],obj),obj);return obj}
function snapshot(s){return {response:wire('StudioBridgeSnapshotResponse',s.snapshot())}}
function industry(s,id,view,page=0){
  const request={...envelope(s),type:'industryQuery',requestId:'m6-'+id,view,targetId:null,page,pageSize,lane:'recent',period:'all'}
  const parsed=validateIndustry(request);assert(parsed.ok,JSON.stringify(parsed))
  const response=wire('StudioIndustryResponse',s.industry(parsed.request));assert.equal(response.view,view)
  assert.equal(response.stateDigest,authoritativeDigest(s.gameState));return {request,response}
}
function quote(s,id,draft){
  const before=s.gameState;const request={...envelope(s),type:'quoteCasting',commandId:'m6-quote-'+id,draft}
  const parsed=validateQuote(request);assert(parsed.ok,JSON.stringify(parsed))
  const response=s.quote(parsed.quote);wire(response.accepted?'StudioBridgeQuoteResponse':'StudioBridgeRejectedResponse',response)
  assert.equal(s.gameState,before);assert.equal(response.stateDigest,authoritativeDigest(before));return {request,response}
}
function submit(s,id,intentId,expectedStateRevision=s.stateRevision){
  const request={...envelope(s),type:'submitIntent',commandId:'m6-submit-'+id,expectedStateRevision,payload:{intentId}}
  const parsed=validateCommand(request);assert(parsed.ok,JSON.stringify(parsed))
  const response=s.command(parsed.command)
  wire(response.accepted?'StudioBridgeAcceptedCommandResponse':'StudioBridgeRejectedResponse',response)
  assert.deepEqual(s.command(parsed.command),response)
  return {request,response}
}
function roleIds(state,role){
  return state.contracts.map(c=>c.talentId).filter(id=>state.talent.find(p=>p.id===id)?.role===role)
}
function stages(original){
  const walk=[]
  const step=(what,state)=>{walk.push({what,week:state.market.tick,stateDigest:authoritativeDigest(state)});return state}
  // Original 1956 setup follows the same first concept, one-week continuation, recruited roster and release
  // path used by the original browser and core journeys. All transitions are normal current engine actions.
  let s=step('One week from the published owner save',tick(original,{develop:true}))
  const pkg={director:roleIds(s,'director')[0],cast:roleIds(s,'actor').slice(0,3),craft:roleIds(s,'craft')[0]}
  const parentAction=greenlight(s,s.concepts[0],pkg,roleIds(s,'writer')[0])
  s=step('Greenlight the original',applyActions(s,[parentAction]))
  const parentId=s.studio.activeProductions.at(-1).id
  s=step('Commit and release the original through the P17 route',releaseNewest(s))
  assert(s.studio.releasedFilms.some(f=>f.productionId===parentId))
  s=step('Enable the managed casting package door on the empty active slate',applyActions(s,
    [{kind:'activateStudioOperations'},{kind:'activateScriptDevelopment'},{kind:'activateCastingSessions'}]))
  const script=commissionFor(s,1,0)
  s=step('Commission the second historical concept',applyActions(s,[{kind:'commissionScript',project:script}]))
  const project=s.scriptDevelopment.projects.find(p=>p.conceptId===script.conceptId);assert(project)
  for(let i=0;i<12 && s.scriptDevelopment.projects.find(p=>p.id===project.id).status!=='review';i++)s=tick(s,{develop:true})
  s=step('Accept the second screenplay at review',applyActions(s,[{kind:'acceptScript',projectId:project.id}]))
  return {opening:s,walk,parentId,projectId:project.id,parentAction,script}
}
function greenlightAction(d){
  return {kind:'greenlightScriptProject',production:{projectId:d.projectId,directorId:d.directorId,cast:{lead:d.castLead,antagonist:d.castAntagonist,support:d.castSupport},craftIds:[d.craftLeadId],budget:{negative:d.budgetNegative,marketing:d.budgetMarketing}},continuation:d.continuation,cameos:d.cameos}
}
function inspect(s){
  return {stateDigest:authoritativeDigest(s),week:s.market.tick,cash:s.studio.cash,bookings:s.cameos?.bookings??[],
    productions:s.studio.activeProductions.map(p=>({id:p.id,conceptId:p.conceptId,remainingTicks:p.remainingTicks})),
    franchiseEdges:(s.franchises?.properties??[]).flatMap(p=>p.installments.map(e=>({storyPropertyId:p.storyPropertyId,child:e.childProductionId,parent:e.parentProductionId,type:e.type})))}
}
async function profile(output,s){
  const native=new BridgeSession(s,'m6-native-p17')
  const encoded=native.exportRuntimeCheckpointEncoded().encoded
  const library=initialCampaignLibrary(native,limits,encoded);assert.equal(library.records.length,1)
  library.records[0].label='M6 P17 Casting'
  const bytes=await encodeCampaignLibrary(library);const read=loadCampaignLibrary(bytes,limits)
  assert.equal(authoritativeDigest(read.session.gameState),authoritativeDigest(s));assert.equal(read.library.records[0].checkpointJson,encoded)
  return {...write(output,'profiles/opening/bridge-runtime/bridge-runtime-v1.json',bytes),sessionId:native.sessionId,catalogueId:library.records[0].id,checkpointSHA256:sha(encoded)}
}
function packageFor(s,projectId,parentId,frames) {
  const project=castingProjection(s.gameState).board.projects.find(p=>p.projectId===projectId);assert(project)
  const crew=new Set([s.gameState.scriptDevelopment.projects.find(p=>p.id===projectId).writerId])
  const opts={},people={}
  for(const [key,source] of Object.entries({directorId:'directorCandidates',castLead:'leadCandidates',castAntagonist:'antagonistCandidates',castSupport:'supportCandidates',craftLeadId:'craftCandidates'})){
    const row=project[source].find(c=>c.available && !crew.has(c.talentId));assert(row,source)
    crew.add(row.talentId);opts[key]=row.talentId;people[key]=row.name
  }
  const d={kind:'greenlightPackage',projectId,slateLead:null,slateAntagonist:null,slateSupport:null,...opts,budgetNegative:project.negativeOptions[0].amount,budgetMarketing:project.marketingOptions[0].amount,signTalentId:null,signTermWeeks:null,continuation:{type:'directSequel',predecessorProductionId:parentId}}
  let selection=null,refusal=null
  for(let page=0;;page++){
    const frame=industry(s,'guests-'+page,'featuredAppearances',page)
    frames.openingFeaturedPages??=[];frames.openingFeaturedPages.push(frame);frames.openingFeaturedFirst??=frame
    for (const person of frame.response.featuredAppearances.guests){
      const refused=person.weeks.find(w=>!w.ok && w.refusal)
      if(refused&&!refusal)refusal={name:person.name,page,...refused}
      const wk=person.weeks.find(w=>w.ok && w.standardShooting)
      if(!selection && !crew.has(person.talentId) && wk){
        selection={person,page,week:wk};frames.openingFeatured=frame
      }
    }
    if(selection && refusal || page+1>=frame.response.pageCount)break
  }
  assert(selection,'No eligible guest in the released P17 campaign')
  assert(refusal,'No real per-week refusal in the projected talent')
  const {person,page,week}=selection
  d.cameos=[{talentId:person.talentId,workWeek:week.workWeek,fee:person.fee,basis:week.basis}]
  return {draft:d,projectTitle:project.title,people,guestName:person.name,guestPage:page,refusal,week:week.workWeek}
}
test('produce M6 casting, first sequel, guest, refund and full-campaign controls from the published P17 input',async()=>{
  const {M6_ENGINE:engine,M6_OUTPUT:output,M6_PRODUCER:producer,M6_RECORDS:records}=process.env
  assert.equal(PROTOCOL_VERSION,4);assert.equal(PROJECTION_VERSION,72);assert.equal(LIVE_SAVE_VERSION,51)
  const bytes=readFileSync(join(records,historicalPath));assert.equal(bytes.length,453449);assert.equal(sha(bytes),expectedOriginal)
  const imported=importSave(bytes.toString('utf8'));assert.equal(imported.saveVersion,LIVE_SAVE_VERSION)
  const original=migrateToLive(imported).state;assert.equal(original.market.tick,1872);assert.equal(original.seed,'p17-cameo-booking-01')
  assert.equal(exportCurrentState(original),bytes.toString('utf8'))
  const {opening,walk,parentId,projectId,parentAction,script}=stages(original)
  // Independent core control is derived from opening, never from a native checkpoint or Bridge successor.
  const s=new BridgeSession(opening,'m6-native-p17'),f={openingSnapshot:snapshot(s)}
  f.openingFilmsPages=[]
  for(let page=0;;page++){
    const frame=industry(s,'opening-films-'+page,'films',page)
    f.openingFilmsPages.push(frame)
    if(frame.response.films.some(film=>film.filmId===parentId)){f.openingFilms=frame;break}
    assert(page+1<frame.response.pageCount,'released parent not visible in the public film list')
  }
  f.openingFranchises=industry(s,'opening-franchises','franchises')
  const picks=packageFor(s,projectId,parentId,f),d=picks.draft
  f.refusedQuote=quote(s,'wrong-fee',{...d,cameos:[{...d.cameos[0],fee:d.cameos[0].fee+1}]})
  assert.equal(f.refusedQuote.response.reasonCode,'ENGINE_REJECTED')
  f.acceptedQuote=quote(s,'guest',d);const q=f.acceptedQuote.response;assert(q.accepted,JSON.stringify(q));assert.equal(q.quote.continuation.predecessorProductionId,parentId)
  assert.equal(q.quote.featuredGuests[0].fee,d.cameos[0].fee)
  const booked=applyActions(opening,[greenlightAction(d)])
  assert(submit(s,'greenlight',q.quote.intentId).response.accepted)
  assert.equal(exportCurrentState(s.gameState),exportCurrentState(booked))
  f.bookedSnapshot=snapshot(s);f.bookedFeatured=industry(s,'booked','featuredAppearances',picks.guestPage)
  f.bookedFranchises=industry(s,'booked-franchise','franchises')
  const booking=f.bookedFeatured.response.featuredAppearances.bookings[0];assert.equal(booking.status,'reserved')
  const cancelAction={kind:'cancelCameoBooking',bookingId:booking.bookingId};assert.equal(booking.cancelIntent.confirmation,'required')
  const cancelled=applyActions(booked,[cancelAction]);assert(submit(s,'cancel',booking.cancelIntent.intentId).response.accepted)
  assert.equal(exportCurrentState(s.gameState),exportCurrentState(cancelled));assert.equal(cancelled.studio.cash-booked.studio.cash,booking.fee-booking.retained)
  f.cancelledFeatured=industry(s,'cancelled','featuredAppearances',picks.guestPage)
  const advance=s.snapshot().availableIntents.find(i=>i.kind==='advanceWeek');assert(advance)
  const advanced=tick(cancelled,{develop:true});assert(submit(s,'advance',advance.intentId).response.accepted);assert.equal(exportCurrentState(s.gameState),exportCurrentState(advanced))
  f.advancedSnapshot=snapshot(s);f.advancedFeatured=industry(s,'advance','featuredAppearances',picks.guestPage)
  // An alternate path actually advances while cancellation is on review; the retained current-week booking may be cancelled afresh.
  const held=new BridgeSession(booked,'m6-stale-cancel'),heldCancel=held.snapshot().availableIntents.find(i=>i.kind==='cancelFeaturedBooking')
  const oldRev=held.stateRevision;assert(submit(held,'advance-held',held.snapshot().availableIntents.find(i=>i.kind==='advanceWeek').intentId).response.accepted)
  const bookedNext=tick(booked,{develop:true});assert.equal(exportCurrentState(held.gameState),exportCurrentState(bookedNext))
  f.staleCancel=submit(held,'stale-cancel',heldCancel.intentId,oldRev);assert.equal(f.staleCancel.response.reasonCode,'STALE_REVISION')
  const references={opening,openingNext:tick(opening,{develop:true}),booked,cancelled,advanced,bookedNext}
  const nextCancel=held.snapshot().availableIntents.find(i=>i.kind==='cancelFeaturedBooking')
  if(nextCancel){
    references.cancelledAfterAdvance=applyActions(bookedNext,[cancelAction])
    assert(submit(held,'cancel-advanced',nextCancel.intentId).response.accepted)
    assert.equal(exportCurrentState(held.gameState),exportCurrentState(references.cancelledAfterAdvance))
    references.progressAfterLateCancel=tick(references.cancelledAfterAdvance,{develop:true})
  }
  const filename='m6-featured.json',dir='unity/Assets/Studio/Tests/EditMode/Fixtures/'
  const fixture=write(output,dir+filename,JSON.stringify(f)+'\n')
  const sourceHashes=Object.fromEntries(['ui/e2e/p17-continuation.spec.ts','tests/bridge-p17-featured-appearances.test.ts','tests/bridge-p17-continuation-greenlight.test.ts','tests/helpers/p17-cameo-route.ts','tests/_m4Fixtures.ts','src/core/actions.ts','src/core/save.ts','src/core/tick.ts','bridge/casting.ts','bridge/industry.ts','bridge/appearances.ts','bridge/franchises.ts','bridge/session.ts','bridge/runtime/campaign-library.ts'].map(path=>[path,sha(readFileSync(join(engine,path)))]))
  const scripts=Object.fromEntries(['generate.mjs','featured-producer.test.mjs','engine-runtime.mjs','readback.py'].map(path=>[path,sha(readFileSync(join(producer,path)))]))
  const historical={file:historicalPath,bytes:bytes.length,sha256:sha(bytes),seed:original.seed,week:original.market.tick}
  const manifest={kind:'m6-p17-casting-fixture/v1',engineCommit,protocolVersion:PROTOCOL_VERSION,projectionVersion:PROJECTION_VERSION,schemaId:SCHEMA_ID,liveSaveVersion:LIVE_SAVE_VERSION,historical,fixture,sourceHashes,scripts,scenarios:Object.keys(f)}
  write(output,dir+'m6-featured.manifest.json',json(manifest))
  for(const [name,guid] of [[filename,'d626c2acf1be4d8b9b34603bf7ba9e42'],['m6-featured.manifest.json','a626c2acf1be4d8b9b34603bf7ba9e44']])
    write(output,dir+name+'.meta','fileFormatVersion: 2\nguid: '+guid+'\nTextScriptImporter:\n  externalObjects: {}\n  userData:\n  assetBundleName:\n  assetBundleVariant:\n')
  write(output,'PROVENANCE.json',json({...manifest,player:opening.hollywood.playerStudioId,walk,parentId,projectId,parentAction,script,picks,quote:q.quote,
    control:'Separately apply the authentic draft as a greenlightScriptProject core action, cancelCameoBooking and tick({develop:true}); compare exportCurrentState to each Bridge successor. readback.py verifies entire native working and named saves against these independent digests.',
    profile:await profile(output,opening),referenceOnly:Object.fromEntries(Object.entries(references).map(([k,state])=>[k,inspect(state)]))}))
},300000)
