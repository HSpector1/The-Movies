import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {engineCommit, freshOutput, json, sha, withEngine, write} from './engine-runtime.mjs'

const [enginePath, outputPath] = process.argv.slice(2)
assert(enginePath && outputPath, 'usage: node generate.mjs <pinned-engine> <fresh-external-output>')
const output = freshOutput(outputPath)
await withEngine(enginePath, output, async (load, engine) => {
  const {buildSeasonWorld, SEED} = await load('tests/helpers/p18-season-world.ts')
  const {STABLE} = await load('tests/helpers/p16-fixtures.ts')
  const {applyActions} = await load('src/core/actions.ts')
  const {tick} = await load('src/core/tick.ts')
  const {makeOffer} = await load('src/core/assetSale.ts')
  const {permittedBidderRefusal} = await load('src/core/rightsFinance.ts')
  const {rightsDeskView} = await load('src/core/rightsDesk.ts')
  const {tvView} = await load('src/core/tvView.ts')
  const {BridgeSession} = await load('bridge/session.ts')
  const {PROTOCOL_VERSION, SCHEMA_ID, PROJECTION_VERSION, BRIDGE_SCHEMA, validateQuote} = await load('bridge/protocol.ts')
  const {parseWireValue} = await load('bridge/schema/runtime.ts')
  const {DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS:limits} = await load('bridge/runtime-checkpoint.ts')
  const {initialCampaignLibrary, encodeCampaignLibrary, loadCampaignLibrary} = await load('bridge/runtime/campaign-library.ts')
  console.log('Building pinned P18 season-world (the natural commissioned Sprint 27 scenario).')
  const route = buildSeasonWorld()
  // p18-route.ts::request/commissionAction; the test-only wrapper commissioned() imports Vitest.
  const state = applyActions(route.state,[{kind:'commissionTvSeason',commission:{seriesTitle:'The Long Night',
    propertyId:route.propertyId, roster:structuredClone(route.roster), adoptionId:route.adoptionId}}])
  const C = state.market.tick
  const me = state.hollywood.playerStudioId
  const rival = state.hollywood.businesses.map(b=>b.studioId).filter(id=>id!==me).sort()
    .find(id=>permittedBidderRefusal(state,id,C,STABLE)===null)
  assert(rival)
  const subject = {right:'R1',propertyId:route.propertyId}
  const held = rightsDeskView(state).titles.find(t=>t.subject.right==='R1' && t.subject.propertyId===subject.propertyId)
  assert(held && held.value !== null)
  const price = held.value
  const season = tvView(state).seasons.find(s=>s.propertyId === subject.propertyId && s.status==='live')
  assert(season)
  const sale = {plan:'offer',counterpartyId:rival,subject,price}
  const session = (world,name) => new BridgeSession(world,'m2-rights-'+name)
  const entries = {}
  const quote = (work,name,draft) => {
    const request = {protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,sessionId:work.sessionId,commandId:'m2-quote-'+name,
      expectedStateRevision:work.stateRevision,type:'quoteRightsOffer',draft}
    const parsed = validateQuote(request)
    assert(parsed.ok,'quote request must validate: '+name)
    const response = work.quote(parsed.quote)
    assert(response.accepted,'full accepted read envelope expected: '+name)
    assert.deepEqual(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse,response),response)
    assert.deepEqual(parseWireValue(BRIDGE_SCHEMA.$defs.StudioQuoteRightsOfferRequest,request),request)
    entries[name]={request,response}
    return response.quote
  }
  const command=(s,id,intentId)=>s.command({protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,sessionId:s.sessionId,
    commandId:id,expectedStateRevision:s.stateRevision,type:'submitIntent',payload:{intentId}})
  const willingSession=session(state,'willing')
  const willing=quote(willingSession,'willing',sale)
  assert(willing.ok && willing.playerSells && willing.willingness.willing && willing.consequence.answer.kind==='closed')
  const disclosed=willing.consequence.seasons.find(s=>s.seasonId===season.seasonId)
  assert.equal(disclosed.after.cancellation.cause,'rights')
  assert.equal(disclosed.after.cancellation.week,C+2)
  const unwillingSession=session(state,'unwilling')
  const unwilling=quote(unwillingSession,'unwilling',{...sale,price:price+1})
  assert(unwilling.ok && !unwilling.willingness.willing && unwilling.willingness.limit===price && unwilling.consequence.answer.kind==='rejected')
  const refused=quote(session(state,'refused'),'refused',{plan:'accept',offerId:'rights-offer-none'})
  assert(!refused.ok && refused.instrument===null && refused.subject===null && refused.consequence===null && refused.refusalReason)
  const unknown=quote(session(state,'unknown-studio'),'unknownStudio',{...sale,counterpartyId:'studio-nobody'})
  assert(!unknown.ok && unknown.refusalReason==='unknownStudio')
  assert(command(willingSession,'m2-willing-reference-commit',willing.intentId).accepted)
  const made=willingSession.gameState.rights.offers.find(o=>!state.rights.offers.some(old=>old.id===o.id))
  assert(made && made.status==='open')
  const duplicate=quote(willingSession,'duplicate',sale)
  assert(!duplicate.ok && duplicate.refusalReason==='duplicateOpenOffer')
  const reached=tick(tick(willingSession.gameState))
  const actual=tvView(reached).seasons.find(s=>s.seasonId===season.seasonId)
  assert(actual)
  const seasonFacts=s=>({status:s.status,cancellation:s.cancellation,deliveredWeek:s.deliveredWeek,
    creditedUnits:s.creditedUnits,earned:s.agreement.earned,settlement:s.agreement.settlement,outstanding:s.agreement.outstanding})
  assert.deepEqual(seasonFacts(actual),disclosed.after)
  assert(command(unwillingSession,'m2-unwilling-reference-commit',unwilling.intentId).accepted)
  const open=unwillingSession.gameState.rights.offers.find(o=>!state.rights.offers.some(old=>old.id===o.id))
  assert(open && open.status==='open')
  let expiryWorld=unwillingSession.gameState
  while(expiryWorld.market.tick<open.expiresWeek) expiryWorld=tick(expiryWorld)
  const terminal=expiryWorld.rights.offers.find(o=>o.id===open.id)
  assert(['expired','rejected'].includes(terminal.status))
  // The Sprint 27 test discloses this device: rivals never initiate bilateral offers in play.
  const incoming=(direction,source,amount)=>makeOffer(state,{offerorId:rival,counterpartyId:me,direction,
    instrument:{kind:'title',subject:source},price:amount},C,STABLE)
  const seller=incoming('buy',subject,price)
  const accepted=quote(session(seller.state,'accept'),'accept',{plan:'accept',offerId:seller.offer.id})
  assert(accepted.ok && accepted.playerSells && accepted.direction==='buy' && accepted.consequence.seasons.some(s=>s.seasonId===season.seasonId))
  const film=state.hollywood.films.find(f=>f.studioId===rival && f.provenance==='simulation/v1' && f.settledWeek!==null)
  assert(film)
  const buyer=incoming('sell',{right:'R2',filmId:film.filmId},100000)
  const purchased=quote(session(buyer.state,'purchase'),'purchase',{plan:'accept',offerId:buyer.offer.id})
  assert(purchased.ok && !purchased.playerSells && purchased.direction==='sell' && purchased.consequence===null)
  const files=[]
  files.push(write(output,'unity/Assets/Studio/Tests/EditMode/Fixtures/m2-rights-offer-quotes.json',json(entries)))
  console.log('Verified seven rights quote request/response pairs.')
  const branches=[
    ['willing',state,'Quote at valuation, confirm, advance twice; compare the actual season.'],
    ['unwilling',state,'Quote valuation + 1, confirm despite predicted refusal, advance through expiry.'],
    ['stale',state,'Quote at valuation, advance one week in the player, test stale confirmation, re-quote.'],
    ['duplicate',willingSession.gameState,'One willing offer already open, created via Bridge. Quote same rival and title.'],
    ['unknown-studio',state,'Unknown studio cannot be selected from a validated native counterparty list. The protocol fixture contains this refusal.'],
    ['accept',seller.state,'Injected rival buy offer on the player’s R1. Player sells, needs quoted season disclosure.'],
    ['purchase',buyer.state,'Injected rival sell offer on the rival R2. Player buys, two-gesture confirmation.'],
  ]
  const profiles={}
  let catalogue
  for (const [name,world,action] of branches) {
    const native=session(world,name)
    const checkpoint=native.exportRuntimeCheckpointEncoded().encoded
    const library=initialCampaignLibrary(native,limits,checkpoint)
    assert.equal(library.records.length,1)
    library.records[0].label='M2 Rights '+name
    // Same native library assembly as scripts/p13a-generate-review-library.ts: each record/UUID
    // is minted by initialCampaignLibrary; its checkpoint is preserved byte-for-byte.
    if (!catalogue) catalogue={...library,records:[library.records[0]]}
    else catalogue.records.push(library.records[0])
    const bytes=await encodeCampaignLibrary(library)
    const restored=loadCampaignLibrary(bytes,limits)
    assert.equal(restored.session.snapshot().stateDigest,native.snapshot().stateDigest)
    const path='profiles/'+name+'/bridge-runtime/bridge-runtime-v1.json'
    const binding=write(output,path,bytes)
    files.push(binding)
    profiles[name]={...binding,sessionId:restored.session.sessionId,week:world.market.tick,
      catalogueId:library.records[0].id,checkpointSha256:sha(restored.library.workingCheckpointJson),
      stateDigest:restored.session.snapshot().stateDigest,action}
    console.log('Validated dedicated supervisor profile: '+name)
  }
  const allBytes=await encodeCampaignLibrary(catalogue)
  const all=loadCampaignLibrary(allBytes,limits)
  assert.equal(all.library.records.length,branches.length)
  assert.deepEqual(all.library.records.map(r=>r.label),branches.map(([name])=>'M2 Rights '+name))
  assert.equal(all.library.activeCampaignId,profiles.willing.catalogueId)
  for(const [name] of branches) {
    const slot=all.library.records.find(r=>r.id===profiles[name].catalogueId)
    assert.equal(sha(slot.checkpointJson),profiles[name].checkpointSha256)
  }
  const combined=write(output,'profiles/all-scenarios/bridge-runtime/bridge-runtime-v1.json',allBytes)
  files.push(combined)
  const paths=['tests/bridge-astra27-rights-estate.test.ts','tests/helpers/p18-season-world.ts','tests/helpers/p18-route.ts',
    'tests/helpers/p16-fixtures.ts','src/core/rightsDesk.ts','src/core/assetSale.ts','src/core/rightsFinance.ts','src/core/tvView.ts',
    'bridge/rightsDesk.ts','bridge/session.ts','bridge/runtime/campaign-library.ts','bridge/runtime-checkpoint.ts']
  const sourceHashes=Object.fromEntries(paths.map(p=>[p,sha(readFileSync(join(engine,p)))]))
  const fixtureBinding=write(output,'unity/Assets/Studio/Tests/EditMode/Fixtures/m2-rights-offer-quotes.manifest.json',
    json({kind:'native-rights-quote-fixture/v1',engineCommit,protocolVersion:PROTOCOL_VERSION,projectionVersion:PROJECTION_VERSION,
      schemaId:SCHEMA_ID,sourceHashes,fixture:files[0],scenarios:Object.keys(entries),generatorSha256:sha(readFileSync(fileURLToPath(import.meta.url))),
      devices:'Natural P18 season with the documented two cash bootstraps. Only incoming offers use the explicit Sprint 27 core makeOffer device. All requests are validated and responses emitted by BridgeSession.'}))
  files.push(fixtureBinding)
  write(output,'PROVENANCE.json',json({kind:'m2-sprint27-engine-fixtures/v1',engineCommit,sourceHashes,
    scripts:Object.fromEntries(['generate.mjs','engine-runtime.mjs'].map(n=>[n,sha(readFileSync(fileURLToPath(new URL(n,import.meta.url))))])),
    protocol:PROTOCOL_VERSION,projection:PROJECTION_VERSION,schemaId:SCHEMA_ID,seed:SEED,week:C,player:me,rival,title:held.title,
    subject,price,unwillingPrice:price+1,seasonId:season.seasonId,sellerIncomingOffer:seller.offer.id,rivalSaleOffer:buyer.offer.id,
    disclosedDevices:['P18 season builder funds the test studio twice with its documented ledger entries. The P16 test’s STABLE readers select the candidate rival and construct incoming offers. Engine quotes and commits use their ordinary production law.',
      'Every profile is a separate current-engine test campaign. Rival-initiated incoming offers use core makeOffer as in the Sprint 27 test. The player cannot make rivals originate them in play.',
      'Quoted replies include actual processingMs. Native catalogue IDs are minted by initialCampaignLibrary. Hashes identify this generation. Independent branches and core oracle rows are setup/expectations, not observed native actions.'],
    referenceOnly:{saleOfferId:made.id,predicted:willing.consequence,coreAfterTwoWeeks:seasonFacts(actual),unwillingOfferId:open.id,
      unwillingExpiresWeek:open.expiresWeek,unwillingCoreTerminal:terminal.status,unwillingResolvedWeek:terminal.resolvedWeek},profiles,combined,files}))
  console.log('M2 fixture generation complete: '+output)
})
