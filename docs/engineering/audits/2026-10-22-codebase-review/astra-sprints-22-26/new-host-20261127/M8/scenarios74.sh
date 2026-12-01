#!/bin/bash
set -eu
umask 077
join_env="$HOME/Studio-M1a/evidence/save48-env.sh"
test "$(shasum -a 256 "$join_env" | cut -c1-64)" = 41220680770199f5dc6db70c050a9491ee74d57927c71343eac287aa06e06fc2
. "$join_env"
exec /usr/local/bin/python3 -I -B - <<'PY'
"""Replay the certified M2–M6 producers at the admitted engine. All outputs stay in this lane."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

GIT = ['arch', '-arm64', 'git', '-c', 'gc.auto=0', '-c', 'maintenance.auto=0', '--no-optional-locks']
BASE = 'docs/engineering/audits/2026-10-22-codebase-review/astra-sprints-22-26/new-host-20261127/'
RECORDS72 = '2c7977b9e2d6a46df84de0f386500ab7c0a4a73a'
ENGINE72 = '35886986d66393f95c69021535f12013edb9c5a3'
SCHEMA72 = 'sha256:0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a'
run, engine, records, project = [Path(os.environ[k]).resolve() for k in ('run','engine','records','project')]
out = run/'scenarios'
src = run/'scenario-sources'
src.mkdir()
sha = lambda b: hashlib.sha256(b).hexdigest()
load = lambda p: json.loads(p.read_bytes())

def git(path, *args):
    return subprocess.check_output([*GIT, '-C', str(path), *args])

def published(rel):
    return git(records,'show',RECORDS72+':'+BASE+rel)

def replace_exact(text, old, new):
    assert text.count(old)==1, old
    return text.replace(old,new)

def qualified_files(folder, prefix, checksum):
    folder.mkdir()
    pins=published(prefix+'SHA256SUMS')
    assert sha(pins)==checksum
    (folder/'SHA256SUMS').write_bytes(pins)
    for row in pins.decode().splitlines():
        digest,name=row.split()
        assert Path(name).name==name
        body=published(prefix+name)
        assert sha(body)==digest, name
        (folder/name).write_bytes(body)

RECORDS73 = 'fa77aaa09ff6f365b92d3b09efffe6bbebd4e0ff'
predecessor=json.loads(git(records,'show',RECORDS73+':'+BASE+'M7/FIXTURE-MIGRATION.json'))
assert predecessor['engineCommit']=='b892739c39530b14c92423cc2aef422817dbd602' and predecessor['schemaId']=='sha256:33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b'
outgoing=run.parent/'m7-scenarios-r1/scenarios'
head=load(run/'SELECTION.json')['engineHead']
assert git(engine,'rev-parse','HEAD').decode().strip()==head and head!=ENGINE72
git(engine,'merge-base','--is-ancestor',ENGINE72,head)
assert not git(engine,'status','--porcelain')
manifest=load(engine/'generated/unity/project-studio-bridge.contract-manifest.json')
schema=manifest['schemaId']
assert (manifest['protocolVersion'], manifest['projectionVersion'])==(4,74)
assert re.fullmatch('sha256:[a-f0-9]{64}',schema) and schema!=SCHEMA72
assert schema=='sha256:401e3978d88fc8722cdd5f087e92ac7072197ba855203e53c5b08d64535c657a'
assert __debug__ and (run.parent.parent/'HEAVY-LANE-LOCK').is_file()
assert subprocess.check_output(['node','-p','process.version+" "+process.arch']).strip()==b'v20.20.2 arm64'
os.environ['M51_ENGINE_SHA']=head
os.environ['M6_ENGINE_SHA']=head
legacy=src/'M51'
qualified_files(legacy,'M5.1/fixture-replay/','539a65faaac864927be8fca775251694eada2043e8c842d08a444f36e1de8503')
script=legacy/'run-fixtures.py'
code=script.read_text()
for old,new in [(SCHEMA72,schema),('== 72, tag','== 74, tag'),('(4, 72, SCHEMA)','(4, 74, SCHEMA)'),('projection=72, schemaId=SCHEMA','projection=74, schemaId=SCHEMA')]:
    code=replace_exact(code,old,new)
# Retain the original producer/input/manifest checks. Adapt only four explicit
# projection expectations after the historical staged producer hashes have passed.
namespace={'__name__':'qualified_scenarios','__file__':str(script)}
exec(compile(code,str(script),'exec'),namespace)
original_prepare=namespace['prepare']
replayed_hashes={}
def prepare(dest):
    root=original_prepare(dest)
    for tag,source in namespace['SETS'].items():
        for name,pin in source['files'].items():
            path=root/tag/name
            body=path.read_bytes()
            assert sha(body)==pin['stagedSha256']
            updated=body.replace(b'projection-72 engine commit',b'projection-74 engine commit')
            for old,new in [(b'assert.equal(PROJECTION_VERSION,72)',b'assert.equal(PROJECTION_VERSION,74)'),
                            (b'assert.equal(current.projectionVersion,72)',b'assert.equal(current.projectionVersion,74)'),
                            (b'against projection 72 and compares',b'against projection 74 and compares')]:
                updated=updated.replace(old,new)
            path.write_bytes(updated)
            pin['stagedSha256']=sha(updated)
            replayed_hashes[tag+'/'+name]={'qualified':sha(body),'current':sha(updated)}
    return root
namespace['prepare']=prepare
sys.argv=[str(script),str(out)]
namespace['main']()
summary=load(out/'MIGRATION.json')
old_summary=json.loads(published('M5.1/FIXTURE-MIGRATION.json'))
assert old_summary['engineCommit']==ENGINE72
for tag,item in summary['sets'].items():
    old=run.parent/'m51-fixtures-r1/milestone-fixtures'/tag
    assert sha((old/'PROVENANCE.json').read_bytes())==old_summary['sets'][tag]['currentProvenanceSha256']
    assert load(old/'PROVENANCE.json').get('referenceOnly')==load(out/tag/'PROVENANCE.json').get('referenceOnly')
    for name, pair in item['files'].items():
        assert sha((old/name).read_bytes())==old_summary['sets'][tag]['files'][name]['current']['sha256']
        if not name.endswith('.manifest.json'):
            assert load(old/name).keys()==load(out/tag/name).keys(), (tag,name)

p17=src/'M6'
qualified_files(p17,'M6/producer/','24015b9009658e2734c55fe14e8dd2cce8588b4466c07c7d8fed8483da47a657')
for name,old,new in [
    ('engine-runtime.mjs','projection-72 engine commit','projection-74 engine commit'),
    ('featured-producer.test.mjs','assert.equal(PROJECTION_VERSION,72)','assert.equal(PROJECTION_VERSION,74)'),
    ('readback.py',ENGINE72,head)]:
    file=p17/name
    before=file.read_bytes()
    file.write_text(replace_exact(before.decode(),old,new))
    replayed_hashes['m6/'+name]={'qualified':sha(before),'current':sha(file.read_bytes())}
log=out/'m6.log'
print('Running m6 ('+str(log)+')',flush=True)
with log.open('xb') as stream:
    subprocess.run(['node',str(p17/'generate.mjs'),str(engine),str(out/'m6'),str(records)],
                   cwd=out,stdout=stream,stderr=subprocess.STDOUT,check=True)
current=load(out/'m6/PROVENANCE.json')
prior=json.loads(published('M6/PROVENANCE.json'))
assert prior['engineCommit']==ENGINE72 and current['engineCommit']==head
assert (current['protocolVersion'],current['projectionVersion'],current['schemaId'],current['liveSaveVersion'])==(4,74,schema,51)
for key in ('kind','historical','scenarios','player','walk','parentId','projectId','parentAction','script','picks','control','referenceOnly'):
    assert current[key]==prior[key],key
assert {k:v for k,v in current['quote'].items() if k!='intentId'}=={k:v for k,v in prior['quote'].items() if k!='intentId'}
for name,digest in current['scripts'].items():
    assert digest==sha((p17/name).read_bytes())
for slot in ('working','active'):
    with (out/('m6-opening-'+slot+'.json')).open('xb') as stream:
        subprocess.run([sys.executable,'-I','-B',str(p17/'readback.py'),str(out/'m6/PROVENANCE.json'),
                        str(out/'m6'/current['profile']['file']),'--slot',slot,'--reference','opening'],stdout=stream,check=True)
fixture=current['fixture']
assert fixture['file']==prior['fixture']['file']
assert sha((out/'m6'/fixture['file']).read_bytes())==fixture['sha256'] and fixture['sha256']!=prior['fixture']['sha256']
p73_file=str(Path(fixture['file']).relative_to('unity'))
assert sha((project/p73_file).read_bytes())==predecessor['sets']['m6']['files'][p73_file]['new'],p73_file
staged={}
for source in sorted((out/'m6/unity').rglob('*')):
    if not source.is_file():continue
    relative=source.relative_to(out/'m6/unity')
    if source.suffix=='.meta':
        assert source.read_bytes()==(project/relative).read_bytes(),str(relative)
        continue
    target=out/'unity'/relative
    assert not target.exists()
    target.parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(source,target)
    staged[str(relative)]={'old':sha((project/relative).read_bytes()),'new':sha(target.read_bytes())}
assert len(staged)==2
summary['baselineRecordsCommit']=RECORDS72
summary['producerInputs']=replayed_hashes
summary['sets']['m6']={'baselineProvenanceSha256':sha(published('M6/PROVENANCE.json')),
                      'currentProvenanceSha256':sha((out/'m6/PROVENANCE.json').read_bytes()),
                      'comparedReferenceStates':list(current['referenceOnly']), 'files':staged}
assert predecessor['sets'].keys()==summary['sets'].keys()
for tag,item in predecessor['sets'].items():
    qualified = outgoing/tag/'PROVENANCE.json'
    assert sha(qualified.read_bytes())==item['currentProvenanceSha256'], tag
    assert load(qualified).get('referenceOnly')==load(out/tag/'PROVENANCE.json').get('referenceOnly'), tag
    assert item['files'].keys()==summary['sets'][tag]['files'].keys(), tag
    for name,pin in item['files'].items():
        rel = Path(name) if tag=='m6' else Path(name).relative_to('unity')
        old = pin['new'] if tag=='m6' else pin['current']['sha256']
        assert sha((project/rel).read_bytes())==old, rel
        assert sha((out/'unity'/rel).read_bytes())!=old, rel
summary['outgoingRecordsCommit']=RECORDS73
summary['outgoingFixtureMigrationSha256']=sha(git(records,'show',RECORDS73+':'+BASE+'M7/FIXTURE-MIGRATION.json'))
(out/'MIGRATION.json').write_text(json.dumps(summary,indent=2)+'\n')
print('Staged seven fixture sets in '+str(out/'unity'),flush=True)
PY
