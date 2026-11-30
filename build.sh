#!/usr/bin/env bash
# Builds dist/Tempo.app. Pass --install to copy it into ~/Applications and launch it.
set -euo pipefail
cd "$(dirname "$0")"
APP=dist/Tempo.app
BUILD=.build
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$BUILD"

echo "→ Compiling"
swiftc -O -swift-version 5 -target arm64-apple-macos13.0 \
  -framework Cocoa -framework WebKit -framework UserNotifications -framework AVFoundation -framework Carbon \
  mac/main.swift -o "$APP/Contents/MacOS/Tempo"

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
  pkill -x Tempo 2>/dev/null || true
  rm -rf ~/Applications/Tempo.app && cp -R "$APP" ~/Applications/
  open ~/Applications/Tempo.app
  echo "✓ Installed to ~/Applications/Tempo.app"
fi
