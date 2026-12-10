# E-Builder

A hands-on building simulator for **PCs**, **smartphones** and **electronic circuits**,
with realistic PBR 3D graphics tuned to run well on phones.

Android (APK) was the first build. The PC port (Windows / Linux / macOS) runs the same game in Electron.

## Game modes

| Mode | What you do |
|---|---|
| **PC Workshop** | Take client contracts (office PC, 1080p gamer, streaming rig, 4K workstation) or free-build. Buy parts within budget, then mount the motherboard on standoffs, seat the CPU, close the socket lever, apply thermal paste, mount the cooler, slot RAM, screw in the M.2 SSD, fit the GPU and PSU, and plug every cable (24-pin, EPS, PCIe, CPU fan, front-panel header). Press **POWER** for a BIOS POST and a benchmark on the monitor. |
| **Phone Lab** | Build a phone layer by layer: display into frame, logic board, camera, battery, speaker, USB-C port. Plug the flex cables, fit the connector shield, lay the adhesive gasket and close it with the back glass. The phone flips over and boots E-OS, then runs a benchmark. |
| **Electronics Bench** | Place batteries, resistors, LEDs, switches, potentiometers, buzzers, motors and lamps on a module board. A live DC circuit simulator (modified nodal analysis) drives everything. Too much current burns LEDs, shorted batteries overheat, and parallel LEDs hog current just like real ones. Five projects plus a sandbox. |

The simulation behaves like the real thing:
- The wrong CPU socket or RAM generation won't fit, and an oversized GPU or cooler won't go in the case.
- If the GPU covers the M.2 slot, you have to take it out first.
- Missing cables give a realistic failure: no front-panel header means the power button does nothing, a missing EPS cable lights the CPU LED, and so on.
- RAM in the wrong slots runs single-channel and lowers performance.
- No thermal paste or a weak cooler makes the CPU throttle.
- A PSU that's too small shuts the PC down under load.

### Controls
- **Camera:** drag to orbit, pinch or scroll to zoom, two-finger drag or right-drag to pan. ⌖ resets the camera.
- **Build:** tap a part in the tray, then tap a glowing blue slot.
  - Yellow dots are screws.
  - Green dots are tasks (socket lever, thermal paste, shield, gasket).
  - Orange dots are cables.
  - Tap an installed part to inspect or remove it.
- **Bench:** pick a component, then tap two holes. On batteries, LEDs and buzzers the first hole is **+**. Tap a switch to flip it, or a pot to turn it. The 📟 meter tool reads voltage and current.
- **Desktop:** F11 or Alt+Enter toggles fullscreen.

### Graphics and performance
- Uses three.js PBR materials with image-based lighting (PMREM room environment) and ACES tone mapping.
- All textures are generated procedurally at runtime (PCBs, chip markings, labels, wood, ESD mat), so the APK is about 0.5 MB.
- Three quality presets: **Low** (no shadows, 1× resolution), **Medium** (soft shadows) and **High** (2× resolution, shadows, bloom).
- The default preset is chosen from the device. Dynamic resolution drops the pixel ratio if FPS falls below about 38.
- Geometry is shared and LED glows are additive sprites rather than real lights, which avoids shader recompiles on mobile GPUs.
- Rendering pauses when the app goes to the background.

## Project layout

```
game/      The game (three.js + Vite). Builds to a single self-contained dist/index.html
  src/core      stage (renderer, camera, picking, tweens), materials kit, textures, audio, save
  src/data      parts catalogs and client jobs
  src/models    procedural 3D models (PC, phone, circuit components)
  src/modes     assembly engine, PC / phone / circuit modes, main menu showcase
  src/sim       DC circuit solver
android/   Native Android app: full-screen WebView served via WebViewAssetLoader
desktop/   Electron PC port (Windows portable/zip, Linux AppImage/tar.gz, macOS dmg)
builds/    Prebuilt APK
scripts/   build-all.sh
```

## Building

Requirements: Node 20+, JDK 17+, and the Android SDK (platform 34, build-tools 34) with `ANDROID_HOME` set.

```bash
# 1. the game
cd game && npm ci && npm run build        # -> game/dist/index.html
npm run dev                                # play in a browser at http://localhost:5173

# 2. Android APK (bundles game/dist automatically)
cd android && ./gradlew assembleRelease    # -> app/build/outputs/apk/release/E-Builder-1.0.0-release.apk

# 3. PC port
cd desktop && npm ci
npm start                                  # run it
npm run dist:win                           # Windows portable .exe + .zip
npm run dist:linux                         # AppImage + tar.gz
npm run dist:mac                           # dmg (on macOS)
```

Or run `scripts/build-all.sh`. The GitHub Actions workflow (`.github/workflows/build.yml`, run it manually or push a `v*` tag) builds the APK and all desktop packages as downloadable artifacts.

### Release signing
Without a key, release APKs are signed with the Android debug key. That's fine for sideloading but not for the Play Store.
To sign with your own key, create `android/keystore.properties` and keep it out of git:
```
storeFile=/path/to/release.jks
storePassword=...
keyAlias=...
keyPassword=...
```

Brands and product names in the game are fictional.
