# MAGMA TACHOMETER

**GOVERN THE FIRE. MASTER THE MACHINE.**

**MAGMA TACHOMETER** is a 2D HTML5 Canvas and JavaScript fantasy puzzle/arcade game presented in an isometric 2.5D perspective across five distinct volcanic industrial levels.

---

## Game Overview

You operate ancient bronze mechanical stations perched over molten magma rivers and volcanic craters. Navigate between fixed stations, govern coupled flywheels within safe RPM limits, manage thermal heat and basalt vent lifecycles, and evade your own **exact three-second delayed shadow**.

---

## Controls

### Main Menu
- **Navigate**: `W` / `S` or `Arrow Up` / `Arrow Down`, or mouse hover
- **Select**: `Enter` / `Space` or Left Click
- **Back**: `Esc` / `Backspace`

### In-Game Navigation & Camera
- **Move Between Connected Stations**: `W` / `A` / `S` / `D` or Left Click a connected station
- **Pan Camera**: `Arrow Keys` or Click-and-Drag on the map
- **Zoom Camera**: Mouse Wheel, `Q` / `E`, or `-` / `+`
- **Reset Camera**: `R`

### Mechanical Station Controls
- **Activate / Deactivate Machine**: `Space` or `F` (or Control Panel button)
- **Cycle Machines at Station**: `Tab` (or click machine tabs)
- **Control Lever (Notch 1 / 2 / 3)**: `Z` / `X` / `C` (or click Notch buttons)
- **Gear Ratio (1:1 / 2:1 / 3:1)**: `[` / `]` (or click Gear buttons)
- **Level-Specific Controls** (Energy Shift in Level 2, Gear Routing in Level 3, Bridges/Shafts in Level 4, Beta Gear in Level 5): `,` / `.` or on-screen panel buttons
- **Pause / Resume**: `P` or `Esc` (or top-right `PAUSE` button)

---

## Gameplay Mechanics

- **Station-Based Navigation**: Movement is strictly constrained to predefined connected station graphs in 2D world coordinates. Disconnected or blocked stations cannot be entered.
- **RPM Governance & Inertia**:
  - Normal Operating Range: **400–800 RPM** (Target: **650 RPM**)
  - Warning Threshold: **850 RPM**
  - Redline Limit: **1000 RPM**
  - Critical Threshold: **1100 RPM**
- **Coupled Flywheel Physics**: External gear pairs transmit `Driven RPM = Driver RPM × Driver Teeth / Driven Teeth` and invert rotational direction. Shafts transmit 1:1 RPM in the same direction.
- **Heat, Stability & Recovery**: Heat rises above redline (and faster at critical RPM), warns at **70%**, and triggers critical overheat failure at **100%**. Lowering RPM back into safe ranges cools heat and allows stability recovery.
- **Basalt Vent Lifecycle**: Deterministic 7-state cycle — `Dormant` → `Pressure Building` → `Warning` → `Eruption` → `Basalt Crusting` → `Fracture` → `Reactivation`.
- **Exact Three-Second Delayed Shadow**: Records timestamped 2D world coordinates every frame and reproduces your exact historical path, stops, and direction changes **3000 ms** later after an initial 3-second history collection warmup.

---

## The Five Playable Levels

1. **Infernal Kingdom** *(Tutorial)* — Three-station introductory foundry (`TACH`, `COUPLED`, `GATE`) featuring seven playable lessons covering tachometer reading, lever control, coupled flywheels, redline/recovery, basalt vents, the 3-second shadow, and activating the fortress gate.
2. **Ashen Rift Valley** — Dual-system energy distribution across four stations (`ST-A`, `ST-B`, `ST-C`, `ST-D`) with a shared limited energy supply and periodic lava surges blocking/reopening passages.
3. **Obsidian Clockwork Empire** — Gear-routing puzzle and sequential chain reaction across five stations (`ROUTER`, `FW-WEST`, `FW-NORTH`, `FW-EAST`, `CONSOLE`) requiring proper tooth ratios, alternating directions, and strict activation order.
4. **Shattered Magma Highlands** — Separated volcanic platforms connected by moving mechanical bridges and reconfigurable shaft junctions (`RIM`, `BRIDGE`, `JUNCTION`, `ANVIL`, `KILN`, `SEAL`).
5. **Primordial Caldera** — Five-stage final reactor synchronization combining primary stabilization, coupled balance, gear configuration, vent/crust/shadow management, and final multi-flywheel synchronization.

---

## Tutorial Instructions (Level 1)

- Complete **Lessons 1–7** in order by performing the actual mechanical or navigation actions.
- **Retry Lesson**: Resets the current lesson's progress.
- **Skip Lesson**: Prompts for confirmation and marks the lesson as **SKIPPED** (skipped lessons never award mastery).
- **Final Objective (Lesson 7)**: Cannot be skipped—stabilize the fortress gate machinery for 3.0 seconds to complete Level 1 and unlock Level 2.

---

## Project Structure

```text
MAGMA_TACHOMETER/
├── index.html
├── style.css
├── config.js
├── game.js
├── README.md
├── assets/
│   └── images/              # User-supplied level-1.png .. level-5.png
├── src/
│   ├── audio/
│   │   └── soundEvents.js
│   ├── core/
│   │   ├── AssetLoader.js
│   │   ├── AudioManager.js
│   │   ├── Engine.js
│   │   ├── ErrorReporter.js
│   │   ├── InputManager.js
│   │   ├── saveManager.js
│   │   ├── SceneManager.js
│   │   ├── settingsManager.js
│   │   └── StorageManager.js
│   ├── data/
│   │   └── levelData.js
│   ├── effects/
│   │   └── Atmosphere.js
│   ├── game/
│   │   ├── chainReactionSystem.js
│   │   ├── crustSystem.js
│   │   ├── energyDistributor.js
│   │   ├── feedbackManager.js
│   │   ├── finalSynchronization.js
│   │   ├── flywheelSystem.js
│   │   ├── gearRoutingSystem.js
│   │   ├── gearSystem.js
│   │   ├── hazardManager.js
│   │   ├── lavaSurgeSystem.js
│   │   ├── lessonManager.js
│   │   ├── levelObjectiveManager.js
│   │   ├── machineComponents.js
│   │   ├── machineManager.js
│   │   ├── movementHistory.js
│   │   ├── movingBridgeSystem.js
│   │   ├── pathManager.js
│   │   ├── pauseManager.js
│   │   ├── playerController.js
│   │   ├── progressionManager.js
│   │   ├── reactorManager.js
│   │   ├── reactorStageManager.js
│   │   ├── routeAccessManager.js
│   │   ├── rpmController.js
│   │   ├── sequenceManager.js
│   │   ├── shadowSystem.js
│   │   ├── shaftNetworkSystem.js
│   │   ├── shaftSystem.js
│   │   ├── stabilitySystem.js
│   │   ├── stationInteraction.js
│   │   ├── stationManager.js
│   │   ├── tutorialManager.js
│   │   └── ventSystem.js
│   ├── levels/
│   │   ├── level1.js
│   │   ├── level2.js
│   │   ├── level3.js
│   │   ├── level4.js
│   │   └── level5.js
│   ├── math/
│   │   └── IsoProjection.js
│   ├── render/
│   │   ├── animationManager.js
│   │   ├── Camera2D.js
│   │   ├── DepthSorter.js
│   │   ├── effectsManager.js
│   │   ├── IsoRenderer.js
│   │   ├── machineryRenderer.js
│   │   └── particleSystem.js
│   ├── scenes/
│   │   ├── BootScene.js
│   │   ├── LevelPlaceholderScene.js
│   │   └── TitleScene.js
│   └── ui/
│       ├── controlPanel.js
│       ├── hud.js
│       ├── levelSelect.js
│       └── resultsScreen.js
└── tests/
    ├── testRunner.html
    ├── coreSystemsTests.js
    ├── coupledFlywheelTests.js
    ├── basaltVentTests.js
    ├── shadowTests.js
    ├── hudFeedbackTests.js
    ├── level1Tests.js
    ├── level2Tests.js
    ├── level3Tests.js
    ├── level4Tests.js
    ├── level5Tests.js
    ├── animationEffectsTests.js
    ├── audioTests.js
    └── progressionTests.js
```

---

## How to Launch the Game

1. The five level background images are included in `assets/images/`:
   - `assets/images/level-1.png` — Infernal Kingdom
   - `assets/images/level-2.png` — Ashen Rift Valley
   - `assets/images/level-3.png` — Obsidian Clockwork Empire
   - `assets/images/level-4.png` — Shattered Magma Highlands
   - `assets/images/level-5.png` — Primordial Caldera
   If you replace an image, keep the same filename so the paths in `config.js` continue to work.
2. Serve the project over HTTP (required for ES modules):
   ```powershell
   python -m http.server 8123
   ```
3. Open `http://localhost:8123` in your browser.

---

## Testing Instructions

With the local HTTP server running, open:
- `http://localhost:8123/tests/testRunner.html`

All 13 automated test suites (48 tests) run automatically in the browser and display a pass/fail summary.
