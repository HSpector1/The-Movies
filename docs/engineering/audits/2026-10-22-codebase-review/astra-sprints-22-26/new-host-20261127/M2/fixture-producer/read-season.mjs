import assert from 'node:assert/strict'
import {readFileSync,realpathSync} from 'node:fs'
import {resolve} from 'node:path'
import {engineCommit,freshOutput,json,sha,withEngine,write} from './engine-runtime.mjs'

const [enginePath, profileFile, provenanceFile, outputPath, capturedQuoteFile] = process.argv.slice(2)
assert(enginePath && profileFile && provenanceFile && outputPath,
  'usage: node read-season.mjs <pinned-engine> <native-profile/bridge-runtime/bridge-runtime-v1.json> <generation/PROVENANCE.json> <fresh-output> [native-quote-response.json]')
const database=realpathSync(profileFile)
const provenance=realpathSync(provenanceFile)
const output=freshOutput(outputPath)
const source=readFileSync(database)
const premiseBytes=readFileSync(provenance)
const premise=JSON.parse(premiseBytes)
assert.equal(premise.engineCommit,engineCommit)
await withEngine(enginePath,output,async load=>{
  const {loadCampaignLibrary}=await load('bridge/runtime/campaign-library.ts')
  const {DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS:limits}=await load('bridge/runtime-checkpoint.ts')
  const {PROTOCOL_VERSION,SCHEMA_ID,BRIDGE_SCHEMA,validateIndustry}=await load('bridge/protocol.ts')
  const {parseWireValue}=await load('bridge/schema/runtime.ts')
  const {playerHolds}=await load('src/core/rightsDesk.ts')
  const {session,library}=loadCampaignLibrary(source.toString('utf8'),limits)
  const state=session.gameState
  assert.equal(state.seed,premise.seed)
  assert.equal(state.hollywood.playerStudioId,premise.player)
  const record=library.records.find(r=>r.id===library.activeCampaignId)
  const request={protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,sessionId:session.sessionId,
    requestId:'m2-rights-actual-season-readback',expectedStateRevision:session.stateRevision,type:'industryQuery',
    view:'television',targetId:null,page:0,pageSize:50,lane:'recent',period:'all'}
  const parsed=validateIndustry(request)
  assert(parsed.ok)
  const response=session.industry(parsed.request)
  parseWireValue(BRIDGE_SCHEMA.$defs.StudioIndustryResponse,response)
  const rows=response.television?.seasons ?? []
  const row=rows.find(s=>s.seasonId===premise.seasonId)
  assert(row,'native working campaign did not contain this season')
  let quoted=premise.referenceOnly.predicted
  let nativeQuote=null
  if (capturedQuoteFile) {
    const file=realpathSync(capturedQuoteFile)
    const input=readFileSync(file)
    const captured=JSON.parse(input)
    const envelope=captured.response ?? captured
    parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse,envelope)
    assert(envelope.accepted && envelope.quote.ok && envelope.quote.playerSells && envelope.quote.willingness.willing)
    assert.equal(envelope.quote.kind,'makeRightsOffer')
    assert.equal(envelope.quote.quotedAtWeek,premise.week)
    assert.equal(envelope.quote.consequence.digest,quoted.digest)
    quoted=envelope.quote.consequence
    nativeQuote={file,sha256:sha(input),commandId:envelope.commandId}
  }
  const predicted=quoted.seasons.find(s=>s.seasonId===row.seasonId).after
  const actual={status:row.status,cancellation:row.cancellation,deliveredWeek:row.deliveredWeek,creditedUnits:row.creditedUnits,
    earned:row.agreement.earned,settlement:row.agreement.settlement,outstanding:row.agreement.outstanding}
  const offer=state.rights.offers.find(o=>o.id===premise.referenceOnly.saleOfferId)
  const transaction=state.rights.transactions.find(t=>t.id===offer?.transactionId)
  const holds=playerHolds(state,premise.subject)
  let passed=true
  const failures=[]
  for(const [key,value,wanted] of [['week',state.market.tick,premise.week+2],['held title',holds,false],
    ['accepted sale status',offer?.status,'accepted'],['sale closed week',offer?.resolvedWeek,premise.week+1],
    ['sale direction',offer?.direction,'sell'],['seller',offer?.offerorId,premise.player],['sale amount',offer?.price,premise.price],
    ['transaction kind',transaction?.kind,'titleSale'],['transaction payer',transaction?.payerId,premise.rival],
    ['transaction payee',transaction?.payeeId,premise.player],['transaction amount',transaction?.amount,premise.price],
    ['transferred subject',transaction?.subject,premise.subject],['sale counterparty',offer?.counterpartyId,premise.rival],
    ['cancellation cause',row.cancellation?.cause,'rights'],['actual season facts',actual,predicted]]) {
    try { assert.deepEqual(value,wanted) } catch { passed=false; failures.push({check:key,actual:value??null,expected:wanted}) }
  }
  write(output,'ACTUAL-SEASON.json',json({kind:'m2-native-persisted-season-readback/v1',passed,failures,
    scope:'Independent read-only observation of the native supervisor’s atomically persisted working checkpoint using the production Bridge Industry television query. It does not establish a rendered Television screen or who performed the input.',
    engineCommit,database,profileSha256:sha(source),profileBytes:source.length,provenance,provenanceSha256:sha(premiseBytes),
    activeCampaignId:library.activeCampaignId,activeCampaignLabel:record?.label,sessionId:session.sessionId,
    week:state.market.tick,revision:session.stateRevision,stateDigest:session.snapshot().stateDigest,
    workingCheckpointSha256:sha(library.workingCheckpointJson),request,observedRow:row,saleOffer:offer,transaction,holdsTitle:holds,nativeQuote,predicted,actual}))
  assert(passed,'Actual state did not match the Sprint 27 willing-sale disclosure; inspect '+resolve(output,'ACTUAL-SEASON.json'))
  console.log('Verified native persisted season row against the complete C+2 disclosure: '+resolve(output,'ACTUAL-SEASON.json'))
})
