// M5.1 outgoing projection capture. Run on engine 18c3e8cf before integrating projection 72.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { BridgeSession, createManagedBridgeState } from '/Users/zacheryspector/Studio-M1a/The Movies - Unity Production Convergence 80H/bridge/session.ts'
import { PROTOCOL_VERSION, SCHEMA_ID } from '/Users/zacheryspector/Studio-M1a/The Movies - Unity Production Convergence 80H/bridge/protocol.ts'
import { PROJECTION_VERSION } from '/Users/zacheryspector/Studio-M1a/The Movies - Unity Production Convergence 80H/bridge/schema/bridge-schema.ts'
import { decodeBridgeRuntimeCheckpoint } from '/Users/zacheryspector/Studio-M1a/The Movies - Unity Production Convergence 80H/bridge/runtime-checkpoint.ts'
import { LIVE_SAVE_VERSION } from '/Users/zacheryspector/Studio-M1a/The Movies - Unity Production Convergence 80H/src/core/save.ts'
const sha=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex')
const output=process.env.CONTRACT72_OUTPUT
assert.ok(output)
assert.equal(PROTOCOL_VERSION,4);assert.equal(PROJECTION_VERSION,71);assert.equal(LIVE_SAVE_VERSION,51)
assert.equal(SCHEMA_ID,'sha256:3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441')
const dto=readFileSync('/Users/zacheryspector/Studio-M1a/The Movies - Unity Production Convergence 80H/generated/unity/StudioBridgeDtos.Generated.cs')
assert.equal(sha(dto),'f1e65d2e171e3a68b9d91a3757874e7483fca67fbf66b7d7c11e26645688f3c7')
const state=createManagedBridgeState('p18-authentic-outgoing71')
assert.equal(state.market.tick,0,'public managed founding performs no tick')
const session=new BridgeSession(state,'p18-authentic-outgoing71-session')
const result=session.dispatchWithRuntimeCheckpoint('save',{protocolVersion:PROTOCOL_VERSION,schemaId:SCHEMA_ID,sessionId:session.sessionId,commandId:'outgoing71-real-save',expectedStateRevision:session.stateRevision})
assert.equal(result.response.accepted,true)
assert.ok(result.prepared)
const {checkpoint,encoded}=result.prepared
assert.equal(checkpoint.schemaId,SCHEMA_ID);assert.equal(checkpoint.journal.length,1)
assert.equal(checkpoint.journal[0]!.route,'save')
assert.ok(checkpoint.savedSaveJson)
assert.equal(JSON.parse(checkpoint.currentSaveJson).saveVersion,51)
decodeBridgeRuntimeCheckpoint(encoded)
const zipped=gzipSync(encoded)
writeFileSync(`${output}/outgoing71.checkpoint.json.gz`,zipped,{flag:'wx'})
writeFileSync(`${output}/OUTGOING71-RECEIPT.json`,JSON.stringify({status:'ACTUAL-PUBLIC-RUNTIME-CAPTURE',sourceHead:'18c3e8cfe11d0e294bef5e64aff362907ec2c627',producerSha256:sha(readFileSync(new URL(import.meta.url))),schemaId:SCHEMA_ID,protocolVersion:PROTOCOL_VERSION,projectionVersion:PROJECTION_VERSION,saveVersion:LIVE_SAVE_VERSION,generatedDtoSha256:sha(dto),decodedSha256:sha(encoded),compressedSha256:sha(zipped),compressedBytes:zipped.length,currentSaveSha256:sha(checkpoint.currentSaveJson),savedSaveSha256:sha(checkpoint.savedSaveJson),journalEntries:checkpoint.journal.length,publicRoute:'BridgeSession.dispatchWithRuntimeCheckpoint(save)',actualTicks:0,node:process.version},null,2)+'\n',{flag:'wx'})
console.log('captured outgoing71')
