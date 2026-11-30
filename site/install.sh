#!/bin/bash
# Installs the latest Tempo from GitHub releases.
#   curl -fsSL https://tempo-xi-livid.vercel.app/install.sh | bash
# Tempo is free and open source (github.com/manghat/tempo). It isn't notarised by Apple;
# fetching it with curl means macOS doesn't flag it as a browser download, so it opens normally.
set -euo pipefail

URL="https://github.com/manghat/tempo/releases/latest/download/Tempo.zip"

if [ "$(uname -s)" != "Darwin" ]; then echo "Tempo is a Mac app." >&2; exit 1; fi
MAJOR=$(sw_vers -productVersion | cut -d. -f1)
if [ "$MAJOR" -lt 13 ]; then echo "Tempo needs macOS 13 or later." >&2; exit 1; fi

if [ -w /Applications ]; then DEST=/Applications; else DEST="$HOME/Applications"; mkdir -p "$DEST"; fi
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

echo "Downloading Tempo…"
curl -fsSL "$URL" -o "$TMP/Tempo.zip"
ditto -x -k "$TMP/Tempo.zip" "$TMP"

pkill -x Tempo 2>/dev/null && sleep 1 || true
rm -rf "$DEST/Tempo.app"
mv "$TMP/Tempo.app" "$DEST/"
xattr -dr com.apple.quarantine "$DEST/Tempo.app" 2>/dev/null || true

echo "Installed to $DEST/Tempo.app. Opening it now; look for the ring in your menu bar."
open "$DEST/Tempo.app"
