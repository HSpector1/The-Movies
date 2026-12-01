"""Compare the complete native P17 working or saved campaign to the independently advanced engine control."""
import argparse, base64, gzip, hashlib, io, json
from pathlib import Path

LIMIT=64*1024*1024
def digest(data):
    return hashlib.sha256(data).hexdigest()

def read(path):
    with path.open('rb') as f: data=f.read(LIMIT+1)
    if len(data)>LIMIT: raise ValueError("oversized runtime file")
    return data

def unpack(cell):
    if isinstance(cell,str): return cell.encode()
    size=cell['decodedBytes']
    if cell['codec']!='gzip-base64/v1' or not 0<size<=LIMIT: raise ValueError('invalid checkpoint metadata')
    with gzip.GzipFile(fileobj=io.BytesIO(base64.b64decode(cell['data'],validate=True))) as stream:
        out=stream.read(size+1)
    if len(out)!=size or digest(out)!=cell['sha256']: raise ValueError('invalid compressed checkpoint')
    return out

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('provenance',type=Path);parser.add_argument('library',type=Path)
parser.add_argument('--slot',choices=['working','active'],default='working')
parser.add_argument('--reference',required=True);args=parser.parse_args()
if not __debug__:raise RuntimeError('Python assertions are required')
p=json.loads(read(args.provenance))
assert p['kind']=='m6-p17-casting-fixture/v1' and p['engineCommit']=='35886986d66393f95c69021535f12013edb9c5a3'
expected=p['referenceOnly'][args.reference]
library_bytes=read(args.library);library=json.loads(library_bytes);assert library['libraryVersion'] in (1,2)
if args.slot=='active':
    row,=[r for r in library['records'] if r['id']==library['activeCampaignId']]
    checkpoint_bytes=unpack(row['checkpointJson'])
else:checkpoint_bytes=unpack(library['workingCheckpointJson'])
checkpoint=json.loads(checkpoint_bytes);save_bytes=checkpoint['currentSaveJson'].encode()
save=json.loads(save_bytes);s=save['state']
assert save['saveVersion']==p['liveSaveVersion'] and s['hollywood']['playerStudioId']==p['player']
facts=dict(stateDigest=digest(save_bytes),week=s['market']['tick'],cash=s['studio']['cash'],
    bookings=(s.get('cameos') or {}).get('bookings',[]),productions=[{k:prod[k] for k in ['id','conceptId','remainingTicks']} for prod in s['studio']['activeProductions']],
    franchiseEdges=[dict(storyPropertyId=prop['storyPropertyId'],child=edge['childProductionId'],parent=edge['parentProductionId'],type=edge['type']) for prop in (s.get('franchises') or {}).get('properties',[]) for edge in prop['installments']])
assert facts['stateDigest']==checkpoint['currentStateDigest']
for key,want in expected.items():assert facts[key]==want,f"{key}: expected {want}, actual {facts[key]}"
print(json.dumps(dict(slot=args.slot,reference=args.reference,engine=p['engineCommit'],stateDigestMatch=True,librarySHA256=digest(library_bytes),checkpointSHA256=digest(checkpoint_bytes),**facts),indent=2))
