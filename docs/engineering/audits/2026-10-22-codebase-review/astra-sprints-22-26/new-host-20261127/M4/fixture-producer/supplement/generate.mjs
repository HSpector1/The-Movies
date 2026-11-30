import assert from 'node:assert/strict'
import {readFileSync, realpathSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {engineCommit,freshOutput,json,sha,withEngine,write} from './engine-runtime.mjs'

const [engine,outputDir,originalDir] = process.argv.slice(2)
assert(engine && outputDir && originalDir,'node generate.mjs <engine> <fresh-output> <m4-fixture-r1/generated>')
const original=realpathSync(originalDir)
const output=freshOutput(outputDir)
const originalBytes=readFileSync(join(original,'PROVENANCE.json'))
const originalSha=sha(originalBytes)
assert.equal(originalSha,'d69b86228ebf4c3904db44aa77970c669b4fad7fd5280b715ad56950632b2237')
const provenance=JSON.parse(originalBytes)
assert.equal(provenance.engineCommit,engineCommit)
const primaryBytes=readFileSync(join(original,provenance.fixture.file))
assert.equal(sha(primaryBytes),provenance.fixture.sha256)
const primary=JSON.parse(primaryBytes)
const scenarios=[
  ['absorptionPartialDefault','partial','partialDiligenceDetail','absorptionPartial','disclosureScope'],
  ['absorptionExpiredDefault','expired','expiredDiligenceDetail','absorptionExpired','quoteTooOld'],
  ['absorptionInvalidConsideration','paid','diligenceDetail','absorptionLawful','invalidConsideration'],
]
await withEngine(engine,output,async load=>{
  const {BridgeSession}=await load('bridge/session.ts')
  const {loadCampaignLibrary}=await load('bridge/runtime/campaign-library.ts')
  const {DEFAULT_BRIDGE_RUNTIME_CHECKPOINT_LIMITS:limits}=await load('bridge/runtime-checkpoint.ts')
  const {BRIDGE_SCHEMA,validateQuote}=await load('bridge/protocol.ts')
  const {parseWireValue}=await load('bridge/schema/runtime.ts')
  const fixture={},inputs={}
  for(const [name,profileName,pageName,reviewName,reason] of scenarios) {
    const profile=provenance.profiles[profileName], bytes=readFileSync(join(original,profile.file))
    assert.equal(sha(bytes),profile.sha256)
    const {session:restored}=loadCampaignLibrary(bytes.toString('utf8'),limits)
    const page=primary[pageName].response, previous=primary[reviewName].request
    assert.equal(page.stateDigest,restored.snapshot().stateDigest)
    assert.equal(page.stateDigest,profile.stateDigest)
    const session=new BridgeSession(restored.gameState,page.sessionId,null,{revision:page.stateRevision})
    // Query the original Industry page against this same state/session/revision to prove the full origin.
    assert.deepEqual(session.industry(primary[pageName].request),page)
    const {draft}=previous
    const consideration=profileName==='paid' ? 12.50 : draft.consideration
    const request={...previous,commandId:'m4-extra-'+name,draft:{...draft,consideration,retention:{kind:'default'}}}
    assert.equal(request.sessionId,page.sessionId)
    assert.equal(request.expectedStateRevision,page.stateRevision)
    const parsed=validateQuote(request)
    assert(parsed.ok,JSON.stringify(parsed))
    const response=session.quote(parsed.quote)
    assert.deepEqual(parseWireValue(BRIDGE_SCHEMA.$defs.StudioBridgeQuoteResponse,response),response)
    assert(response.accepted)
    assert.equal(response.quote.ok,false)
    assert.equal(response.quote.startsNow,false)
    assert.equal(response.quote.terms,null)
    assert.equal(response.quote.refusalReason,reason)
    assert.equal(response.stateDigest,page.stateDigest)
    assert.equal(response.stateRevision,page.stateRevision)
    assert.equal(response.gameWeek,page.calendar.absoluteWeek)
    const denied=session.command({protocolVersion:request.protocolVersion,schemaId:request.schemaId,sessionId:request.sessionId,
      expectedStateRevision:page.stateRevision,type:'submitIntent',commandId:'m4-extra-denied-'+name,payload:{intentId:response.quote.intentId}})
    assert.equal(denied.reasonCode,'INTENT_NOT_AVAILABLE')
    assert.equal(denied.stateDigest,page.stateDigest)
    assert.equal(session.stateRevision,page.stateRevision)
    fixture[name]={request,response}
    inputs[name]={profile:profileName,profileSha256:profile.sha256,page:pageName,stateDigest:page.stateDigest,reason}
  }
  const directory='unity/Assets/Studio/Tests/EditMode/Fixtures/'
  const data=write(output,directory+'m4-financial-refusals.json',json(fixture))
  const meta=write(output,directory+'m4-financial-refusals.json.meta',
    'fileFormatVersion: 2\nguid: 0d6e97016a8d4f568eb917d655f2db77\nTextScriptImporter:\n  externalObjects: {}\n  userData:\n  assetBundleName:\n  assetBundleVariant:\n')
  const scripts=Object.fromEntries(['generate.mjs','engine-runtime.mjs'].map(name=>
    [name,sha(readFileSync(fileURLToPath(new URL(name,import.meta.url))))]))
  write(output,'PROVENANCE.json',json({kind:'m4-default-retention-refusals/v1',engineCommit,originalSha,
    primaryFixture:provenance.fixture,inputs,scripts,files:[data,meta]}))
})
