#!/bin/bash
# Installs the latest Dynadoro from GitHub releases.
#   curl -fsSL https://dynadoro.app/install.sh | bash
# Dynadoro is free and open source (github.com/manghat/dynadoro). It isn't notarised by Apple;
# fetching it with curl means macOS doesn't flag it as a browser download, so it opens normally.
set -euo pipefail

BASE="https://github.com/manghat/dynadoro/releases/latest/download"

if [ "$(uname -s)" != "Darwin" ]; then echo "Dynadoro is a Mac app." >&2; exit 1; fi
MAJOR=$(sw_vers -productVersion | cut -d. -f1)
if [ "$MAJOR" -lt 13 ]; then echo "Dynadoro needs macOS 13 or later." >&2; exit 1; fi

if [ -w /Applications ]; then DEST=/Applications; else DEST="$HOME/Applications"; mkdir -p "$DEST"; fi
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

echo "Downloading Dynadoro…"
# Releases before 2.7, when the app was called Tempo, only have Tempo.zip.
if curl -fsSL "$BASE/Dynadoro.zip" -o "$TMP/app.zip"; then NAME=Dynadoro; else curl -fsSL "$BASE/Tempo.zip" -o "$TMP/app.zip"; NAME=Tempo; fi
ditto -x -k "$TMP/app.zip" "$TMP"

pkill -x Dynadoro 2>/dev/null && sleep 1 || true
pkill -x Tempo 2>/dev/null && sleep 1 || true
rm -rf "$DEST/Dynadoro.app" "$DEST/Tempo.app"
mv "$TMP/$NAME.app" "$DEST/"
xattr -dr com.apple.quarantine "$DEST/$NAME.app" 2>/dev/null || true

echo "Installed to $DEST/$NAME.app. Opening it now; look for the ring in your menu bar."
open "$DEST/$NAME.app"
