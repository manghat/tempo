#!/usr/bin/env bash
# Builds dist/Dynadoro.app. Pass --install to copy it into ~/Applications and launch it,
# or --universal for an Apple silicon + Intel build (used by release.sh).
set -euo pipefail
cd "$(dirname "$0")"
APP=dist/Dynadoro.app
BUILD=.build
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$BUILD"

echo "→ Compiling"
FW=(-framework Cocoa -framework WebKit -framework UserNotifications -framework AVFoundation -framework Carbon)
if [ "${1:-}" = "--universal" ]; then
  # Apple silicon + Intel in one binary, for releases.
  for a in arm64 x86_64; do
    swiftc -O -swift-version 5 -target $a-apple-macos13.0 "${FW[@]}" mac/main.swift -o "$BUILD/Dynadoro-$a" 2>&1 | grep -v "libswiftCompatibilityPacks" || true
  done
  lipo -create "$BUILD/Dynadoro-arm64" "$BUILD/Dynadoro-x86_64" -output "$APP/Contents/MacOS/Dynadoro"
else
  swiftc -O -swift-version 5 -target arm64-apple-macos13.0 "${FW[@]}" mac/main.swift -o "$APP/Contents/MacOS/Dynadoro"
fi

echo "→ Icon"
if [ ! -f "$BUILD/AppIcon.icns" ] || [ mac/make-icon.swift -nt "$BUILD/AppIcon.icns" ]; then
  swiftc -O mac/make-icon.swift -o "$BUILD/make-icon"
  "$BUILD/make-icon" "$BUILD/icon-1024.png"
  ICONSET="$BUILD/AppIcon.iconset"; rm -rf "$ICONSET"; mkdir "$ICONSET"
  for s in 16 32 128 256 512; do
    sips -z $s $s "$BUILD/icon-1024.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
    sips -z $((s*2)) $((s*2)) "$BUILD/icon-1024.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns "$ICONSET" -o "$BUILD/AppIcon.icns"
fi
cp "$BUILD/AppIcon.icns" "$APP/Contents/Resources/AppIcon.icns"

echo "→ Bundling"
cp mac/Info.plist "$APP/Contents/Info.plist"
cp -R web "$APP/Contents/Resources/web"
codesign --force --deep --sign - "$APP" >/dev/null 2>&1

echo "✓ Built $APP"
if [ "${1:-}" = "--install" ]; then
  mkdir -p ~/Applications
  pkill -x Dynadoro 2>/dev/null || true
  pkill -x Tempo 2>/dev/null || true   # the app's name before 2.7
  rm -rf ~/Applications/Tempo.app ~/Applications/Dynadoro.app && cp -R "$APP" ~/Applications/
  open ~/Applications/Dynadoro.app
  echo "✓ Installed to ~/Applications/Dynadoro.app"
fi
