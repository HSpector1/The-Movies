set -eu
sha=$(jq -er .engineHead "$run/SELECTION.json")
cd "$engine"
node node_modules/vite-node/vite-node.mjs --script scripts/generate-p11-editmode-fixtures.mts "$run/p11" > "$run/p11.log" 2>&1
python3 - "$project" "$run" "$engine" "$sha" <<'PY'
from pathlib import Path
import json,sys
p,r,e=map(Path,sys.argv[1:4]);sha=sys.argv[4]
s=(p/'Tools/generate-current-playmode-wire.mjs').read_text()
m=json.loads((e/'generated/unity/project-studio-bridge.contract-manifest.json').read_text())
assert (m['protocolVersion'],m['projectionVersion'])==(4,74)
assert m["schemaId"]=="sha256:401e3978d88fc8722cdd5f087e92ac7072197ba855203e53c5b08d64535c657a"
for a,b in [('b892739c39530b14c92423cc2aef422817dbd602',sha),('PROJECTION_VERSION, 73','PROJECTION_VERSION, 74'),('sha256:33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b',m['schemaId']),('projection73.wire.json','projection74.wire.json')]:
 assert s.count(a)==1,a
 s=s.replace(a,b)
(r/'playmode-producer.mjs').write_text(s)
PY
node "$run/playmode-producer.mjs" --engine "$engine" --unity "$project" --out "$run/generated" > "$run/playmode-generation.log" 2>&1
