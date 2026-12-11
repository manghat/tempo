#!/usr/bin/env bash
# Publishes a free (unsigned, not notarised) release of Dynadoro:
#   1. builds a universal Dynadoro.app and zips it as dist/Dynadoro.zip
#   2. creates GitHub release v<version> on manghat/dynadoro with that zip
#   3. points the Homebrew tap (manghat/homebrew-dynadoro) at the new zip
# The version comes from CFBundleShortVersionString in mac/Info.plist; bump it first.
#   ./release.sh "What changed, in a line or two"
# Dynadoro.zip is signed with the release key (mac/update-key.swift, kept at ~/.config/tempo/update-signing.key);
# copies from 2.5 on refuse an update without a matching signature.
# Installed copies (2.1 and later) find the new release within a day and offer to update;
# the "What's new" link in Settings opens this release's page, so the notes are what people read.
#
# The app was called Tempo until 2.7. Copies from before then look for an asset named Tempo.zip holding Tempo.app,
# so every release also carries that (the same app, its bundle folder named Tempo.app, signed as Tempo.zip.sig).
# Once it runs, the app renames its bundle to Dynadoro.app (renameBundleIfNeeded in mac/main.swift).
set -euo pipefail
cd "$(dirname "$0")"
REPO=manghat/dynadoro
TAP=manghat/homebrew-dynadoro
SITE=https://dynadoro.app
V=$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" mac/Info.plist)

if gh release view "v$V" -R "$REPO" >/dev/null 2>&1; then
  echo "✗ v$V is already released. Bump CFBundleShortVersionString (and CFBundleVersion) in mac/Info.plist." >&2; exit 1
fi

# The key must be the one installed copies trust, or every one of them would refuse this release.
PUB=$(swift mac/update-key.swift public)
grep -q "updatePublicKey = \"$PUB\"" mac/main.swift || { echo "✗ The signing key doesn't match updatePublicKey in mac/main.swift." >&2; exit 1; }

./build.sh --universal
rm -f dist/Dynadoro.zip dist/Dynadoro.zip.sig dist/Tempo.zip dist/Tempo.zip.sig
ditto -c -k --sequesterRsrc --keepParent dist/Dynadoro.app dist/Dynadoro.zip
swift mac/update-key.swift sign dist/Dynadoro.zip > dist/Dynadoro.zip.sig
# For copies from before the rename (see above).
L=$(mktemp -d)
ditto dist/Dynadoro.app "$L/Tempo.app"
ditto -c -k --sequesterRsrc --keepParent "$L/Tempo.app" dist/Tempo.zip
rm -rf "$L"
swift mac/update-key.swift sign dist/Tempo.zip > dist/Tempo.zip.sig
NOTES="${1:-}"
SHA=$(shasum -a 256 dist/Dynadoro.zip | cut -d' ' -f1)
echo "→ Dynadoro.zip  $SHA"

gh release create "v$V" dist/Dynadoro.zip dist/Dynadoro.zip.sig dist/Tempo.zip dist/Tempo.zip.sig -R "$REPO" --title "Dynadoro $V" --notes "${NOTES:+$NOTES

}Install: \`curl -fsSL $SITE/install.sh | bash\` or \`brew install --cask manghat/dynadoro/dynadoro\`.

Downloading the zip by hand: Dynadoro isn't notarised by Apple, so the first time you open it macOS will say it can't check it. Open System Settings → Privacy & Security and click Open Anyway. (Tempo.zip is the same app, for copies from before the rename.)

Works on Apple silicon and Intel Macs, macOS 13 or later. Already have Dynadoro (or Tempo)? It updates itself: Settings → Updates."

echo "→ Updating Homebrew tap"
T=$(mktemp -d)
gh repo clone "$TAP" "$T" -- -q
if [ ! -f "$T/Casks/dynadoro.rb" ]; then
  # First release after the rename: the cask becomes dynadoro, and brew moves anyone on the old tempo cask over.
  cat > "$T/Casks/dynadoro.rb" <<'CASK'
cask "dynadoro" do
  version "0"
  sha256 "0"
  url "https://github.com/manghat/dynadoro/releases/download/v#{version}/Dynadoro.zip"
  name "Dynadoro"
  desc "Timer you drive with plain text: write your day, it runs itself"
  homepage "https://dynadoro.app"
  depends_on macos: ">= :ventura"
  auto_updates true
  app "Dynadoro.app"
  postflight do
    system_command "/usr/bin/xattr", args: ["-dr", "com.apple.quarantine", "#{appdir}/Dynadoro.app"]
  end
  uninstall quit: "app.tempo.timer"
  zap trash: "~/Library/Application Support/Tempo"
end
CASK
  printf '{\n  "tempo": "dynadoro"\n}\n' > "$T/cask_renames.json"
  git -C "$T" rm -q --ignore-unmatch Casks/tempo.rb
  git -C "$T" add Casks/dynadoro.rb cask_renames.json
fi
sed -E -i '' "s/^  version \".*\"/  version \"$V\"/; s/^  sha256 \".*\"/  sha256 \"$SHA\"/" "$T/Casks/dynadoro.rb"
git -C "$T" add -A && git -C "$T" commit -qm "Dynadoro $V" && git -C "$T" push -q
rm -rf "$T"
echo "✓ Released Dynadoro $V"
