set -eu
base="$HOME/Studio-M1a"
alpha="$base/M8-Alpha"
evidence="$base/evidence"
test "$(jq -er .head "$run/SELECTION.json")" = 'c1600b1ce9c1318efd04e29a8874b0f6d77c50b0'
test "$(jq -er .engineHead "$run/SELECTION.json")" = '88f51b55dbd2fda0702f3053e7ccf4de4ea42152'
test "$(cat "$evidence/m8-build-c1600b1ce9c1318efd04e29a8874b0f6d77c50b0/outcome.txt")" = 'payload=0 wrapper=0 postflight=0'
app="$project/Builds/macOS/Project Studio Visual Spike.app"
python3 "$alpha/bundle-manifest.py" "$app" > "$run/launched-bundle.json"
test "$(shasum -a 256 "$run/launched-bundle.json" | cut -c1-64)" = '071b6a91975c18ddfdb10ebc5df1510ef2aacf1aaa75bfde47b0622a79a4ca81'
export PROJECT_STUDIO_PROFILE_ROOT="$base/Owner-M8-Alpha"
umask 077
mkdir -p "$PROJECT_STUDIO_PROFILE_ROOT"
cd "$engine"
npm run play
