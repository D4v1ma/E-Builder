# E-Builder

A hands-on building simulator for **PCs**, **smartphones** and **electronic circuits**,
with realistic PBR 3D graphics tuned to run well on phones.

Android (APK) was the first build. The PC port (Windows / Linux / macOS) runs the same game in Electron.

## Game modes

| Mode | What you do |
|---|---|
| **PC Workshop** | Take build contracts or free-build: buy parts within budget (more unlock as you level up), then assemble the PC with real tools. Mount the motherboard, seat the CPU, apply paste and mount an air cooler or AIO (radiator under the top panel). Add RAM, M.2 and SATA drives in the drive cage, the GPU, a Wi-Fi card, top fans and the PSU. Plug every cable, tie them down and close the glass. Then **power it on and actually test it**: see below. |
| **PC Repair** | Broken PCs come in with a symptom ("it won't turn on", "it shuts off in games", "no signal", "blue screens"). Read the debug LEDs and beep codes, measure the PSU with the multimeter, test RAM sticks one at a time, reseat the GPU, blow out dust, re-paste the CPU, or fix bad BIOS settings. Then prove it's fixed with a stress test. |
| **Phone Lab** | Build a phone layer by layer: display, logic board, camera, battery, speaker, USB-C port, connector shield, gasket and back glass. Plug the flex cables with the spudger, and **connect the battery last**: plug a flex in with the battery connected and you get a spark that can fry the board. The phone boots E-OS Mobile with real test apps: E-Bench, a camera viewfinder with lens switching, a stereo speaker test, battery and charging info, and Neon Drift (capped by the display refresh rate). |
| **Electronics Bench** | A live circuit simulator (modified nodal analysis with time stepping). Parts: batteries, resistors, LEDs, switches, push buttons, potentiometers, diodes, 470 µF capacitors, NPN transistors, a 555 blinker module, a light sensor (LDR) with room-light toggle, a solar cell, fuses, buzzers, motors and lamps. There are 10 projects (night light, blinker, capacitor fade-out, solar power, blow a fuse…) plus a sandbox. LEDs burn without resistors, capacitors pop if reversed, and transistors fry without a base resistor. |

### Testing the PC you built
Pressing **POWER** turns the build into a real (simulated) computer on its monitor:
- **POST / debug LEDs.** Missing cables, an open socket lever, bad RAM, no GPU power, or no iGPU with an F-series CPU each show the right Q-code, LED and beeps.
- **BIOS (DEL).** Turn on XMP, overclock the CPU and GPU (the headroom differs per chip, so it's a silicon lottery) and pick a fan curve.
- **E-OS install** from the USB stick onto any drive. NVMe, SATA and HDD install and boot at different speeds.
- **E-Mark** benchmark with CPU, GPU and storage scores and FPS at 1080p, 1440p and 4K.
- **Stress test** with a live CPU/GPU temperature and power graph. Weak coolers throttle, dry paste and dust cook the CPU, an undersized PSU trips, and unstable overclocks blue-screen.
- **Neon Drift**, an arcade racer that renders at the build's actual frame rate, so a weak GPU really feels choppy.
- **HW Monitor**, **System Info** and a **Test Report**.

When you **Deliver**, the client checks the recorded results (boot, stress test, FPS, temperatures, noise, RAM, storage, Wi-Fi, overclock…) and rates you 1–5★. Payment, XP, levels and achievements follow.

### Tools
🪛 screwdriver · 🧴 thermal paste · 🧽 alcohol wipe (clean old paste) · 🎗 cable ties (better airflow) · 💨 air duster · 📟 multimeter · 🔧 spudger (phones) · 🔗 **ESD strap**. Without the strap, static can silently kill a chip: find it with the multimeter and buy a replacement (♻) from your wallet.

The simulation behaves like the real thing:
- The wrong CPU socket or RAM generation won't fit, an oversized GPU, cooler or radiator won't go in the case, and a GPU covering the M.2 slot has to come out first.
- RAM in the wrong slots runs single-channel, and four sticks of fast DDR5 can be unstable with XMP on.
- Case airflow, dust, cable management, fan curves and a quiet case all change temperatures and noise.
- Removing a cooler smears the paste, so clean it off and re-apply before remounting.

### Controls
- **Camera:** drag to orbit, pinch or scroll to zoom, two-finger drag or right-drag to pan. ⌖ resets the camera.
- **Build:** tap a part in the tray, then tap a glowing blue slot. Choose tools from the tool belt.
  - Yellow dots are screws (use the 🪛).
  - Green and other coloured dots are tasks (lever, paste, ties, dust…).
  - Orange dots are cables.
  - Tap an installed part to inspect, measure, remove or replace it.
- **Bench:** pick a component, then tap two holes. Polarised parts take **+** first; 3-pin parts are C·B·E (transistor) or +·OUT·− (555). Tap switches, buttons, pots and the 555 module to use them. 💡 toggles the room lights.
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
  src/sim       circuit solver (DC + transient), PC performance / thermal / power / stability model
  src/os        E-OS (PC: POST, BIOS, installer, desktop apps), E-OS Mobile, Neon Drift game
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
cd android && ./gradlew assembleRelease    # -> app/build/outputs/apk/release/E-Builder-2.0.0-release.apk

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
