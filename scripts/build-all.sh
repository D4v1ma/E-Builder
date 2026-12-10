#!/usr/bin/env bash
# Builds the web game, the Android APK and the desktop (PC) port.
# Requirements: Node 20+, JDK 17+, Android SDK (ANDROID_HOME) with platform 34.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> Web game"
(cd "$ROOT/game" && npm ci && npm run build)

echo "==> Android APK"
(cd "$ROOT/android" && ./gradlew assembleRelease)
mkdir -p "$ROOT/builds"
cp "$ROOT"/android/app/build/outputs/apk/release/*.apk "$ROOT/builds/"

echo "==> Desktop (PC) port"
(cd "$ROOT/desktop" && npm ci)
case "$(uname -s)" in
  Linux*)  (cd "$ROOT/desktop" && npm run dist:linux && npm run dist:win) ;;
  Darwin*) (cd "$ROOT/desktop" && npm run dist:mac) ;;
  *)       (cd "$ROOT/desktop" && npm run dist:win) ;;
esac
echo "Done. APK in builds/, desktop packages in desktop/release/"
