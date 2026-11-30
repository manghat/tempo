#!/usr/bin/env bash
# Publishes a free (unsigned, not notarised) release of Tempo:
#   1. builds a universal Tempo.app and zips it as dist/Tempo.zip
#   2. creates GitHub release v<version> on manghat/tempo with that zip
#   3. points the Homebrew tap (manghat/homebrew-tempo) at the new zip
# The version comes from CFBundleShortVersionString in mac/Info.plist; bump it first.
set -euo pipefail
cd "$(dirname "$0")"
REPO=manghat/tempo
TAP=manghat/homebrew-tempo
V=$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" mac/Info.plist)

if gh release view "v$V" -R "$REPO" >/dev/null 2>&1; then
  echo "✗ v$V is already released. Bump CFBundleShortVersionString (and CFBundleVersion) in mac/Info.plist." >&2; exit 1
fi

./build.sh --universal
rm -f dist/Tempo.zip
ditto -c -k --sequesterRsrc --keepParent dist/Tempo.app dist/Tempo.zip
SHA=$(shasum -a 256 dist/Tempo.zip | cut -d' ' -f1)
echo "→ Tempo.zip  $SHA"

gh release create "v$V" dist/Tempo.zip -R "$REPO" --title "Tempo $V" --notes "Install: \`curl -fsSL https://tempo-xi-livid.vercel.app/install.sh | bash\` or \`brew install --cask manghat/tempo/tempo\`.

Downloading the zip by hand: Tempo isn't notarised by Apple, so the first time you open it macOS will say it can't check it. Open System Settings → Privacy & Security and click Open Anyway.

Works on Apple silicon and Intel Macs, macOS 13 or later."

echo "→ Updating Homebrew tap"
T=$(mktemp -d)
gh repo clone "$TAP" "$T" -- -q
sed -E -i '' "s/^  version \".*\"/  version \"$V\"/; s/^  sha256 \".*\"/  sha256 \"$SHA\"/" "$T/Casks/tempo.rb"
git -C "$T" commit -qam "Tempo $V" && git -C "$T" push -q
rm -rf "$T"
echo "✓ Released Tempo $V"
