#!/usr/bin/env bash
# Publishes a free (unsigned, not notarised) release of Tempo:
#   1. builds a universal Tempo.app and zips it as dist/Tempo.zip
#   2. creates GitHub release v<version> on manghat/tempo with that zip
#   3. points the Homebrew tap (manghat/homebrew-tempo) at the new zip
# The version comes from CFBundleShortVersionString in mac/Info.plist; bump it first.
#   ./release.sh "What changed, in a line or two"
# Tempo.zip is signed with the release key (mac/update-key.swift, kept at ~/.config/tempo/update-signing.key);
# copies from 2.5 on refuse an update without a matching Tempo.zip.sig.
# Installed copies of Tempo (2.1 and later) find the new release within a day and offer to update;
# the "What's new" link in Settings opens this release's page, so the notes are what people read.
set -euo pipefail
cd "$(dirname "$0")"
REPO=manghat/tempo
TAP=manghat/homebrew-tempo
V=$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" mac/Info.plist)

if gh release view "v$V" -R "$REPO" >/dev/null 2>&1; then
  echo "✗ v$V is already released. Bump CFBundleShortVersionString (and CFBundleVersion) in mac/Info.plist." >&2; exit 1
fi

# The key must be the one installed copies trust, or every one of them would refuse this release.
PUB=$(swift mac/update-key.swift public)
grep -q "updatePublicKey = \"$PUB\"" mac/main.swift || { echo "✗ The signing key doesn't match updatePublicKey in mac/main.swift." >&2; exit 1; }

./build.sh --universal
rm -f dist/Tempo.zip
ditto -c -k --sequesterRsrc --keepParent dist/Tempo.app dist/Tempo.zip
swift mac/update-key.swift sign dist/Tempo.zip > dist/Tempo.zip.sig
NOTES="${1:-}"
SHA=$(shasum -a 256 dist/Tempo.zip | cut -d' ' -f1)
echo "→ Tempo.zip  $SHA"

gh release create "v$V" dist/Tempo.zip dist/Tempo.zip.sig -R "$REPO" --title "Tempo $V" --notes "${NOTES:+$NOTES

}Install: \`curl -fsSL https://tempo-xi-livid.vercel.app/install.sh | bash\` or \`brew install --cask manghat/tempo/tempo\`.

Downloading the zip by hand: Tempo isn't notarised by Apple, so the first time you open it macOS will say it can't check it. Open System Settings → Privacy & Security and click Open Anyway.

Works on Apple silicon and Intel Macs, macOS 13 or later. Already have Tempo? It updates itself: Settings → Updates."

echo "→ Updating Homebrew tap"
T=$(mktemp -d)
gh repo clone "$TAP" "$T" -- -q
sed -E -i '' "s/^  version \".*\"/  version \"$V\"/; s/^  sha256 \".*\"/  sha256 \"$SHA\"/" "$T/Casks/tempo.rb"
git -C "$T" commit -qam "Tempo $V" && git -C "$T" push -q
rm -rf "$T"
echo "✓ Released Tempo $V"
