set -eu
ev=$(dirname "$run")
base=42c0e651968829346f6c3ac6cc883c6ceded452a
g(){ git -c gc.auto=0 -c maintenance.auto=0 --no-optional-locks "$@"; }
g clone --quiet --local --shared --no-checkout "$engine" "$run/source"
g -C "$run/source" checkout -q --detach "$base"
ln -s "$engine/node_modules" "$run/source/node_modules"
mkdir "$run/outgoing"
python3 - "$ev/m7-contract-r1/capture72.ts" "$run" <<'PY'
from pathlib import Path
import hashlib,sys
old,run=map(Path,sys.argv[1:])
s=old.read_text().replace(str(old.parent/'source'),str(run/'source'))
for a,b in [('M7 outgoing projection capture, generated with the exact M6 engine.','M8 outgoing projection capture, generated with the exact M7 engine.'),('outgoing72','outgoing73'),('OUTGOING72','OUTGOING73'),('PROJECTION_VERSION,72','PROJECTION_VERSION,73'),('CONTRACT73_OUTPUT','CONTRACT74_OUTPUT'),('35886986d66393f95c69021535f12013edb9c5a3','42c0e651968829346f6c3ac6cc883c6ceded452a'),('0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a','33b1ddb1df8b5666ed8818815c51eb04eb4ab6f82b7167cb8ec175c625249e4b'),('57bd0e28264a7549980444805c892cc3cafd64af805fa67d04f96439f8f03a9f','7336ee39f6f88c43fa72c24cf7e64958152f092c')]:
    assert a in s,a
    s=s.replace(a,b)
# Verify the bound Git blob as SHA-1 with its Git header; capture script separately pins raw SHA-256.
dto=(run/'source/generated/unity/StudioBridgeDtos.Generated.cs').read_bytes()
assert hashlib.sha1(f'blob {len(dto)}\0'.encode()+dto).hexdigest()=='7336ee39f6f88c43fa72c24cf7e64958152f092c'
s=s.replace('7336ee39f6f88c43fa72c24cf7e64958152f092c',hashlib.sha256(dto).hexdigest())
(run/'capture73.ts').write_text(s)
PY
cd "$run/source"
CONTRACT74_OUTPUT="$run/outgoing" node node_modules/vite-node/vite-node.mjs --root "$run/source" "$run/capture73.ts" > "$run/capture.log" 2>&1
