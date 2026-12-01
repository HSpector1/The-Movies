#!/bin/bash
set -eu
base="$HOME/Studio-M1a"
name="m8-owner-$(date +%Y%m%d-%H%M%S)-$(uuidgen | cut -c1-8)"
echo "Starting Project Studio. Keep this window open while playing."
echo "The native launcher checks AC power, the installed build and the single-player lane."
if ! "$base/evidence/m8-tools/run-one" "$name" owner-play.sh; then
  echo "Launch or shutdown needs attention. The session record is in $base/evidence/$name."
  tail -12 "$base/evidence/$name/startup.log" 2>/dev/null || true
  exit 1
fi
echo "Project Studio closed. Your saved campaigns are in the Owner playtest profile."
