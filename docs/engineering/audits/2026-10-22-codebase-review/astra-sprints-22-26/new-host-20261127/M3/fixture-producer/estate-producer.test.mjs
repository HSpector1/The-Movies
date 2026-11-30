import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {test} from 'vitest'
import {actualEstateClosure} from '@m3-engine/tests/helpers/p16-actual-estate.ts'
import {tick} from '@m3-engine/src/core/tick.ts'
import {applyActions} from '@m3-engine/src/core/actions.ts'
import {estateBidRefusal} from '@m3-engine/src/core/estate.ts'
import {rightsDeskView, playerHolds} from '@m3-engine/src/core/rightsDesk.ts'
import {spendableCash} from '@m3-engine/src/core/rightsFinance.ts'
import {exportCurrentState, LIVE_SAVE_VERSION} from '@m3-engine/src/core/save.ts'
import {BridgeSession} from '@m3-engine/bridge/session.ts'
import {BRIDGE_SCHEMA, PROJECTION_VERSION, PROTOCOL_VERSION, SCHEMA_ID, validateIndustry, validateQuote} from '@m3-engine/bridge/protocol.ts'
import {parseWireValue} from '@m3-engine/bridge/schema/runtime.ts'
import {DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS as limits} from '@m3-engine/bridge/runtime-checkpoint.ts'
import {initialCampaignLibrary, encodeCampaignLibrary, loadCampaignLibrary} from '@m3-engine/bridge/runtime/campaign-library.ts'
import {engineCommit, json, sha, write} from './engine-runtime.mjs'

const envelope = session => ({protocolVersion:PROTOCOL_VERSION, schemaId:SCHEMA_ID,
  sessionId:session.sessionId, expectedStateRevision:session.stateRevision})
const assertWire = (schema, value) => assert.deepEqual(parseWireValue(BRIDGE_SCHEMA.$defs[schema],value),value)
function page(session, name) {
  const pageRequest = {...envelope(session), requestId:'m3-page-'+name, type:'industryQuery', view:'estates',
    targetId:null, page:0, pageSize:50, lane:'recent', period:'all'}
  const parsed = validateIndustry(pageRequest)
  assert(parsed.ok)
  const page = session.industry(parsed.request)
  assertWire('StudioIndustryRequest',pageRequest)
  assertWire('StudioIndustryResponse',page)
  assert.equal(page.view,'estates')
  assert.equal(page.estates.estates.length,1)
  assert.equal(page.estates.week,session.gameState.market.tick)
  return {pageRequest,page}
}

function quote(session, name, draft, expectedReason) {
  const request = {...envelope(session), commandId:'m3-quote-'+name, type:'quoteEstateBid', draft}
  const parsed = validateQuote(request)
  assert(parsed.ok)
  const response = session.quote(parsed.quote)
  assertWire('StudioQuoteEstateBidRequest',request)
  assertWire('StudioBridgeQuoteResponse',response)
  assert(response.accepted)
  const q = response.quote
  const world = session.gameState
  const bidderId = world.hollywood.playerStudioId
  assert.equal(q.kind,'submitEstateBid')
  assert.equal(q.refusalReason,estateBidRefusal(world,{...draft,bidderId},world.market.tick))
  assert.equal(q.refusalReason,expectedReason)
  assert.equal(q.ok,expectedReason === null)
  assert.equal(q.startsNow,q.ok)
  assert.equal(q.quotedAtWeek,world.market.tick)
  assert.equal(q.spendableBefore,spendableCash(world,bidderId))
  if (!q.ok) assert.equal(q.spendableAfter,null)
  return {request,response}
}

function commit(session, pair, name, revision = session.stateRevision) {
  return session.command({...envelope(session), expectedStateRevision:revision, commandId:'m3-commit-'+name,
    type:'submitIntent', payload:{intentId:pair.response.quote.intentId}})
}

function seal(session, pair) {
  const before = session.gameState
  const bidderId = before.hollywood.playerStudioId
  const core = applyActions(before,[{kind:'submitEstateBid',...pair.request.draft}])
  assert.equal(pair.response.quote.spendableAfter,spendableCash(core,bidderId))
  assert.equal(pair.response.quote.spendableBefore-pair.response.quote.spendableAfter,pair.request.draft.amount)
  assert(commit(session,pair,'lawful').accepted)
  assert.deepEqual(session.gameState.rights.estates,core.rights.estates)
  assert.equal(session.gameState.studio.cash,core.studio.cash)
}

function throughClose(world, boundary) {
  let state = world
  while (state.market.tick < boundary) {
    const next = tick(state)
    assert.equal(next.market.tick,state.market.tick + 1)
    state = next
  }
  assert.equal(state.market.tick,boundary)
  return state
}

function settlement(world, projection, lotId, bidWeek) {
  const e = projection.page.estates.estates[0]
  const r = world.rights.estates.find(row=>row.estateId===e.estateId)
  const lot = e.lots.find(row=>row.lotId===lotId)
  const core = rightsDeskView(world).closedEstates.find(row=>row.estateId===e.estateId)
  assert.equal(e.closedWeek,176)
  assert.deepEqual(e.claims,core.claims)
  assert.equal(e.claims.length,1)
  assert.equal(e.claims[0].kind,'employment')
  assert.equal(e.claims[0].count,6)
  assert.equal(lot.status,'sold')
  assert.equal(lot.myBid.week,bidWeek)
  assert.equal(lot.myBid.status,'won')
  assert.equal(lot.myBid.amount,lot.minimumBid)
  assert.equal(lot.myBid.disqualification,null)
  assert.equal(lot.sale.amount,lot.minimumBid)
  assert.equal(lot.sale.buyerId,world.hollywood.playerStudioId)
  assert(lot.sale.buyerName)
  assert(playerHolds(world,lot.subjects[0].subject))
  for (const other of e.lots.filter(row=>row.lotId!==lotId)) {
    assert.equal(other.status,'archived')
    assert.equal(other.sale,null)
    assert.equal(other.myBid,null)
  }
  const coreLot = r.lots.find(row=>row.lotId===lotId)
  const sale = world.rights.transactions.find(row=>row.id===coreLot.transactionId)
  assert.equal(sale.amount,lot.sale.amount)
  assert.equal(sale.payerId,lot.sale.buyerId)
  return {week:world.market.tick, stateDigest:projection.page.stateDigest, estateId:e.estateId, lotId,
    closureId:r.closureId, closedWeek:e.closedWeek, lotStatus:lot.status, ownBid:lot.myBid,
    sale:lot.sale, transactionId:sale.id, claims:e.claims,
    archivedLots:e.lots.filter(row=>row.status==='archived').map(row=>row.lotId)}
}

test('produce authoritative Sprint 27 R04 Bridge exchanges and isolated native campaigns', async () => {
  const {M3_ENGINE:engine, M3_OUTPUT:output, M3_PRODUCER:producer} = process.env
  const input = process.env.P16_JOIN_PREC48_PATH
  const manifestPath = join(dirname(input),'CAPTURE-MANIFEST.json')
  const captureBytes = readFileSync(manifestPath)
  assert.equal(sha(captureBytes),'e7cf4625a1198ff229047460a5c25b82f50e70e5efa2523474abe2ade161a528')
  const capture = JSON.parse(captureBytes)
  const inputBytes = readFileSync(input)
  assert.equal(inputBytes.length,1124940)
  console.log('Calling the original actualEstateClosure helper with its hash-bound Save48.')
  const {prior, state:opened, estate, closure} = actualEstateClosure()
  const player = opened.hollywood.playerStudioId
  const start = new BridgeSession(opened,'m3-estates-sprint27')
  const minimum = estate.lots[0].minimumBid
  const draft = {estateId:estate.estateId,lotId:estate.lots[0].lotId,amount:minimum}
  assert.equal(minimum,9528)
  assert.equal(closure.studioId,'studio-aca408ec-r04')
  assert.deepEqual([estate.opensWeek,estate.closesWeek],[163,176])
  const fixtures = {open:page(start,'open')}
  const openRow = fixtures.open.page.estates.estates[0]
  const first = openRow.lots[0]
  assert.equal(first.subjects[0].title,'Portrait of a Meridian')
  assert.equal(first.lotId,draft.lotId)
  assert(openRow.lots.every(lot => lot.status==='open' && lot.myBid===null && lot.sale===null))
  assert.deepEqual(openRow.claims,[])
  fixtures.belowMinimum = quote(start,'belowMinimum',{...draft,amount:minimum-1},'belowMinimumBid')
  const denied = commit(start,fixtures.belowMinimum,'refused')
  assert(!denied.accepted && denied.reasonCode==='INTENT_NOT_AVAILABLE')
  assert.equal(start.gameState,opened)
  fixtures.unknownLot = quote(start,'unknownLot',{...draft,lotId:'no-such-lot'},'unknownLot')
  fixtures.unknownEstate = quote(start,'unknownEstate',{...draft,estateId:'no-such-estate'},'unknownEstate')
  fixtures.lawful = quote(start,'lawful',draft,null)
  seal(start,fixtures.lawful)
  fixtures.sealed = page(start,'sealed')
  const sealed = fixtures.sealed.page.estates.estates[0].lots[0]
  assert.equal(sealed.myBid.status,'sealed')
  assert.equal(sealed.myBid.week,163)
  assert.equal(sealed.myBid.amount,minimum)
  assert.equal(sealed.bidRefusal,'duplicateBid')
  assert.equal(sealed.sale,null)
  fixtures.duplicateBid = quote(start,'duplicateBid',draft,'duplicateBid')
  const closed = throughClose(start.gameState,estate.closesWeek)
  const closedSession = new BridgeSession(closed,'m3-estates-sprint27-closed')
  fixtures.closed = page(closedSession,'closed')
  const sprint27 = settlement(closed,fixtures.closed,draft.lotId,163)
  fixtures.estateClosed = quote(closedSession,'estateClosed',draft,'estateClosed')

  // Independent private oracle for the native journey when its open quote goes stale after a week.
  const later = new BridgeSession(tick(opened),'m3-estates-week164-oracle')
  assert.equal(later.gameState.market.tick,164)
  const fresh = quote(later,'week164',draft,null)
  seal(later,fresh)
  const laterClosed = throughClose(later.gameState,estate.closesWeek)
  const laterView = page(new BridgeSession(laterClosed,'m3-estates-week164-closed'),'week164-closed')
  const week164 = settlement(laterClosed,laterView,draft.lotId,164)
  const files = []
  const fixtureDir = 'unity/Assets/Studio/Tests/EditMode/Fixtures/'
  const fixture = write(output,fixtureDir+'m3-estate-bid-quotes.json',json(fixtures))
  files.push(fixture)
  const sourcePaths = ['tests/bridge-astra27-rights-estate.test.ts','tests/helpers/p16-actual-estate.ts',
    'tests/helpers/p15b-live.ts','tests/p14d1-rival-shelving-fixtures.ts','src/core/save.ts','src/core/tick.ts',
    'src/core/actions.ts','src/core/estate.ts','src/core/rights.ts','src/core/rightsDesk.ts','src/core/rightsFinance.ts',
    'src/core/studioClosure.ts','bridge/session.ts','bridge/rightsDesk.ts','bridge/industry.ts','bridge/protocol.ts',
    'bridge/schema/bridge-schema.ts','bridge/schema/industry-schema.ts','bridge/schema/runtime.ts',
    'bridge/runtime-checkpoint.ts','bridge/runtime/campaign-library.ts','bridge/runtime/campaign-storage-codec.ts']
  const sourceHashes = Object.fromEntries(sourcePaths.map(p=>[p,sha(readFileSync(join(engine,p)))]))
  const scripts = Object.fromEntries(['engine-runtime.mjs','generate.mjs','estate-producer.test.mjs','readback.py']
    .map(name=>[name,sha(readFileSync(join(producer,name)))]))
  const devices = [
    'The capture originated from the p13a-core-causal-01 week-130 Save42. The historical fixture charged 10,000,000 to a settled R04 production, adjusting its project, film direct commitment, rival cash and closing finance period together, then advanced to the genuine week-162 Save48. This is a prepared test campaign.',
    'The unmodified current tests/helpers/p16-actual-estate.ts validates the captured bytes, converts Save48 to the rights-era state, validates at the current makeSave boundary, ticks once and checks the actual closure handoff, lots, claims context and cash reconciliation.',
    'The reference bid is the current-engine minimum on lot zero at week 163. Only the private alternate oracle bids at 164. Each uses a real Bridge quote and submitIntent followed by ordinary ticks through week 176. Both are producer references. Native actions require separate observation.',
    'Raw responses retain their processingMs. Runtime profiles use engine-minted catalogue UUIDs. The pinned state and gameplay facts are deterministic; the byte hashes identify the enclosed generation.'
  ]
  const captureBinding = {input:{name:'r04-pre162.save48.json',sha256:sha(inputBytes),bytes:inputBytes.length,week:162},
    manifestSha256:sha(captureBytes),captureWriter:capture.source,originalScope:capture.scope}
  const binding = {kind:'native-estate-bid-fixture/v1', engineCommit, projectionVersion:PROJECTION_VERSION,
    protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,liveSaveVersion:LIVE_SAVE_VERSION,
    fixture,sourceHashes,scripts,captureBinding,devices,quotes:Object.keys(fixtures).filter(k=>fixtures[k].request),
    industryPages:['open','sealed','closed']}
  files.push(write(output,fixtureDir+'m3-estate-bid-quotes.manifest.json',json(binding)))

  const profiles = {}
  for (const [name,world] of [['open',opened],['sealed',start.gameState],['closed',closed]]) {
    const session = new BridgeSession(world,'m3-estates-native-'+name)
    const checkpoint = session.exportRuntimeCheckpointEncoded().encoded
    const library = initialCampaignLibrary(session,limits,checkpoint)
    assert.equal(library.records.length,1)
    library.records[0].label = 'M3 Estates '+name
    const bytes = await encodeCampaignLibrary(library)
    const restored = loadCampaignLibrary(bytes,limits)
    const wanted = sha(exportCurrentState(world))
    assert.equal(restored.session.snapshot().stateDigest,wanted)
    assert.equal(restored.library.records[0].checkpointJson,checkpoint)
    const path = 'profiles/'+name+'/bridge-runtime/bridge-runtime-v1.json'
    const file = write(output,path,bytes)
    profiles[name] = {...file,week:world.market.tick,catalogueId:library.records[0].id,
      sessionId:restored.session.sessionId,stateDigest:wanted,checkpointSha256:sha(checkpoint)}
    files.push(file)
    console.log('Validated and wrote isolated supervisor profile '+name)
  }
  write(output,'PROVENANCE.json',json({...binding,kind:'m3-estate-producer/v1',seed:opened.seed,player,
    priorDigest:sha(exportCurrentState(prior)),estateId:draft.estateId,lotId:draft.lotId,minimum,
    title:first.subjects[0].title,opensWeek:estate.opensWeek,closesWeek:estate.closesWeek,profiles,
    referenceOnly:{week163:sprint27,week164},files}))
}, 300000)
