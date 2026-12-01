set -eu
ev=$(dirname "$run")
g(){ git -c gc.auto=0 -c maintenance.auto=0 --no-optional-locks "$@"; }
base=35886986d66393f95c69021535f12013edb9c5a3
sha=$(jq -er .engineHead "$run/SELECTION.json")
g clone --quiet --local --shared --no-checkout "$engine" "$run/source"
g -C "$run/source" checkout -q --detach "$base"
ln -s "$engine/node_modules" "$run/source/node_modules"
mkdir "$run/outgoing" "$run/consumer"
old="$records/docs/engineering/audits/2026-10-22-codebase-review/astra-sprints-22-26/new-host-20261127/M5.1/capture71.ts"
test "$(shasum -a 256 "$old" | cut -c1-64)" = 752d61bedfce3b26f2991300a6da89c7f4baa7c114d81abcbb9dde50d7c81d37
python3 - "$old" "$engine" "$run" <<'PY'
from pathlib import Path
import sys
old,engine,run=map(Path,sys.argv[1:])
s=old.read_text().replace('M5.1 outgoing projection capture. Run on engine 18c3e8cf before integrating projection 72.','M7 outgoing projection capture, generated with the exact M6 engine.')
s=s.replace(str(engine),str(run/'source')).replace('outgoing71','outgoing72').replace('OUTGOING71','OUTGOING72').replace('PROJECTION_VERSION,71','PROJECTION_VERSION,72').replace('CONTRACT72_OUTPUT','CONTRACT73_OUTPUT').replace('18c3e8cfe11d0e294bef5e64aff362907ec2c627','35886986d66393f95c69021535f12013edb9c5a3').replace('3ce933d743ecbcdd15f4eec9c6d243599957393ce3e8aab90875303923a14441','0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a').replace('f1e65d2e171e3a68b9d91a3757874e7483fca67fbf66b7d7c11e26645688f3c7','57bd0e28264a7549980444805c892cc3cafd64af805fa67d04f96439f8f03a9f')
(run/'capture72.ts').write_text(s)
PY
cd "$run/source"
CONTRACT73_OUTPUT="$run/outgoing" node node_modules/vite-node/vite-node.mjs --root "$run/source" "$run/capture72.ts" > "$run/capture.log" 2>&1
g checkout -q --detach "$sha"
for target in generate:bridge-contract generate:bridge-contract:fixtures check:bridge-contract check:bridge-contract:fixtures; do
 npm run -s "$target" -- --unity-project "$run/consumer" >> "$run/generation.log" 2>&1
done
g diff --name-only -z > "$run/engine-generated.z"
jq '{schemaId,protocolVersion,projectionVersion,typescriptGeneratedContractSha256}' generated/unity/project-studio-bridge.contract-manifest.json
