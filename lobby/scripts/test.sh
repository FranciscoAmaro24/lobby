#!/bin/bash
# Runs the tests.
#
# swift-testing's Foundation cross-import overlay ships incomplete in the
# Command Line Tools (no _Testing_Foundation.swiftmodule), so on a machine
# without full Xcode the overlay has to be switched off. With Xcode installed,
# plain `swift test` works too.
set -euo pipefail
cd "$(dirname "$0")/.."
SDKROOT="${SDKROOT:-}"; . scripts/env.sh

TOOLCHAIN_ROOT="$(dirname "$(dirname "$(dirname "$(xcrun --find swift)")")")"
FRAMEWORKS="$TOOLCHAIN_ROOT/Library/Developer/Frameworks"
ARGS=()
if [ -d "$FRAMEWORKS/Testing.framework" ] && [ ! -d "$FRAMEWORKS/_Testing_Foundation.framework/Versions/A/Modules/_Testing_Foundation.swiftmodule" ]; then
  ARGS+=(-Xswiftc -F -Xswiftc "$FRAMEWORKS" -Xlinker -F -Xlinker "$FRAMEWORKS"
         -Xlinker -rpath -Xlinker "$FRAMEWORKS"
         -Xswiftc -Xfrontend -Xswiftc -disable-cross-import-overlays)
fi
# The compiler does not always find the Testing macros in the Command Line Tools by itself.
PLUGINS="$TOOLCHAIN_ROOT/usr/lib/swift/host/plugins/testing"
[ -d "$PLUGINS" ] && ARGS+=(-Xswiftc -plugin-path -Xswiftc "$PLUGINS")
exec swift test ${ARGS[@]+"${ARGS[@]}"} "$@"
