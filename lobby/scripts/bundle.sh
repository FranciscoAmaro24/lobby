#!/bin/sh
# Builds build/Lobby.app (ad-hoc signed).   --install  also copies it to /Applications
set -e
cd "$(dirname "$0")/.."
. scripts/env.sh
[ -f Resources/AppIcon.icns ] || swift scripts/make-icon.swift
swift build -c release
APP=build/Lobby.app
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$(swift build -c release --show-bin-path)/Lobby" "$APP/Contents/MacOS/Lobby"
cp Resources/AppIcon.icns "$APP/Contents/Resources/"
PLIST="$APP/Contents/Info.plist"
set_key() { plutil -insert "$1" "$2" "$3" "$PLIST"; }
plutil -create xml1 "$PLIST"
set_key CFBundleName -string Lobby
set_key CFBundleIdentifier -string local.lobby
set_key CFBundleExecutable -string Lobby
set_key CFBundleIconFile -string AppIcon
set_key CFBundlePackageType -string APPL
set_key CFBundleShortVersionString -string 1.0
set_key CFBundleVersion -string 1
set_key LSMinimumSystemVersion -string 14.0
set_key NSHighResolutionCapable -bool true
set_key NSDocumentsFolderUsageDescription -string "Your apps are kept in the Documents folder."
set_key NSMicrophoneUsageDescription -string "Lóngxiā records you for speaking practice."
# Plain http is allowed for servers on this Mac only.
set_key NSAppTransportSecurity -json '{"NSAllowsLocalNetworking":true}'
# The app reads the list from here, so editing apps.json needs no rebuild.
set_key LobbyManifest -string "$PWD/apps.json"
xattr -cr "$APP"
codesign --force --sign - "$APP"
echo "Built $APP"
if [ "$1" = "--install" ]; then
  pkill -x Lobby 2>/dev/null && sleep 3 || true
  rm -rf /Applications/Lobby.app
  cp -R "$APP" /Applications/Lobby.app
  echo "Installed /Applications/Lobby.app"
fi
