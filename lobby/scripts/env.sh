# Sourced by the other scripts. The newest Command Line Tools SDK ships without SwiftUI's macro
# plugin, so build against the 26.5 SDK when it is there. A set SDKROOT wins.
CLT_SDK=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk
if [ -z "$SDKROOT" ] && [ "$(xcode-select -p)" = "/Library/Developer/CommandLineTools" ] && [ -d "$CLT_SDK" ]; then
  export SDKROOT="$CLT_SDK"
fi
