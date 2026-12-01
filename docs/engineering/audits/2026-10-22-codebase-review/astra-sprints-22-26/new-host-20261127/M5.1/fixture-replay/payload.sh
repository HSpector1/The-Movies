#!/bin/bash
set -eu
: "${M51_ENGINE_SHA:?Set M51_ENGINE_SHA from the hash-bound engine selection}"
. "$HOME/Studio-M1a/evidence/save48-env.sh"
bundle="$(cd "$(dirname "$0")" && pwd -P)"
(cd "$bundle" && shasum -a 256 -c SHA256SUMS)
exec /usr/local/bin/python3 -I -B "$bundle/run-fixtures.py" "$run/milestone-fixtures"
