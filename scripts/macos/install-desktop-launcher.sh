#!/bin/bash
# Install the Finder application for an existing paired Studio release on this Mac.
set -euo pipefail
if [[ "$(/usr/sbin/sysctl -in sysctl.proc_translated)" == 1 ]]; then
    exec /usr/bin/arch -arm64 /bin/bash "$0" "$@"
fi
refresh_only=false
if [[ "${1:-}" == --refresh-installed ]]; then refresh_only=true; shift; fi
source_dir="$(cd "$(dirname "$0")" && pwd -P)"
release="$(cd "${1:-$HOME/Studio-Roster}" && pwd -P)"
desktop="$HOME/Desktop"
destination="$desktop/The Movies.app"
identifier=com.hspector1.themovies.desktop
if [[ ! -x "$release/Play Studio Release.command" ]]; then
    echo "Missing release launcher in $release" >&2
    exit 1
fi
art="$source_dir/../../ui/public/favicon-180.png"
revision="$(cat "$0" "$source_dir/DesktopLauncher.swift" "$art" | /usr/bin/shasum -a 256 | cut -d' ' -f1)"
replace=false
if [[ -e "$destination" || -L "$destination" ]]; then
    previous="$destination/Contents/Info.plist"
    if [[ -L "$destination" ]] ||
        [[ "$(/usr/bin/plutil -extract CFBundleIdentifier raw "$previous" 2>/dev/null)" != "$identifier" ]] ||
        [[ "$(/usr/bin/plutil -extract StudioReleaseDirectory raw "$previous" 2>/dev/null)" != "$release" ]]; then
        if "$refresh_only"; then exit 0; fi
        echo "The desktop already contains a different item at $destination." >&2
        exit 1
    fi
    /usr/bin/codesign --verify --strict "$destination"
    if [[ "$(/usr/bin/plutil -extract StudioLauncherRevision raw "$previous" 2>/dev/null)" == "$revision" ]]; then
        echo "Already current: $destination"
        exit 0
    fi
    replace=true
elif "$refresh_only"; then
    exit 0
fi

stage="$(mktemp -d "$desktop/.the-movies.XXXXXXXX")"
trap 'rm -rf "$stage"' EXIT
app="$stage/The Movies.app"
icons="$stage/Game.iconset"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$icons"
/usr/bin/xcrun swiftc -O "$source_dir/DesktopLauncher.swift" -o "$app/Contents/MacOS/TheMovies"
for size in 16 32 128 256 512; do
    for scale in 1 2; do
        pixels=$((size * scale))
        suffix=""
        if [[ "$scale" == 2 ]]; then suffix="@2x"; fi
        /usr/bin/sips -z "$pixels" "$pixels" "$art" \
            --out "$icons/icon_${size}x${size}${suffix}.png" >/dev/null
    done
done
/usr/bin/iconutil -c icns "$icons" -o "$app/Contents/Resources/Game.icns"
plist="$app/Contents/Info.plist"
/usr/bin/plutil -create xml1 "$plist"
set_key() { /usr/bin/plutil -insert "$1" "-$2" "$3" "$plist"; }
set_key CFBundleIdentifier string "$identifier"
set_key CFBundleName string "The Movies"
set_key CFBundleExecutable string TheMovies
set_key CFBundleIconFile string Game.icns
set_key CFBundlePackageType string APPL
set_key CFBundleVersion string 1
set_key LSUIElement bool true
set_key StudioReleaseDirectory string "$release"
set_key StudioLauncherRevision string "$revision"
/usr/bin/codesign --force --sign - "$app"
/usr/bin/codesign --verify --strict "$app"
# Keep the old item in place until the complete signed application is ready.
/usr/bin/xcrun swift - "$app" "$destination" "$replace" <<'SWIFT'
import Foundation
let source = URL(fileURLWithPath: CommandLine.arguments[1])
let destination = URL(fileURLWithPath: CommandLine.arguments[2])
if CommandLine.arguments[3] == "true" {
    _ = try FileManager.default.replaceItemAt(destination, withItemAt: source)
} else {
    try FileManager.default.moveItem(at: source, to: destination)
}
SWIFT
echo "Installed $destination"
