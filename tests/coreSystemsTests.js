import { CONFIG } from '../config.js';
import { ErrorReporter } from '../src/core/ErrorReporter.js';
import { SceneManager } from '../src/core/SceneManager.js';
import { Camera2D } from '../src/render/Camera2D.js';
import { DepthSorter } from '../src/render/DepthSorter.js';
import { StationManager } from '../src/game/stationManager.js';
import { PathManager } from '../src/game/pathManager.js';
import { PlayerController, PLAYER_STATE } from '../src/game/playerController.js';
import { MachineManager } from '../src/game/machineManager.js';
import { StationInteraction } from '../src/game/stationInteraction.js';
import { RpmController } from '../src/game/rpmController.js';
import { HeatSystem, HEAT_STATE } from '../src/game/heatSystem.js';
import { StabilitySystem, STABILITY_STATUS } from '../src/game/stabilitySystem.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function assertAlmostEqual(actual, expected, tol = 0.01, label = '') {
  if (Math.abs(actual - expected) > tol) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function assertTrue(cond, label = '') {
  if (!cond) {
    throw new Error(`${label}: expected true`);
  }
}

export function runCoreSystemsTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  // System 1 & 2: ErrorReporter & SceneManager
  test('ErrorReporter records missing assets cleanly and SceneManager transitions scenes', () => {
    const er = new ErrorReporter(null);
    er.reportMissingAsset('level1Bg', 'assets/images/level-1.png', 'Missing');
    assertEqual(er.getMissingAssets().length, 1, 'Missing asset recorded');

    let entered = false;
    let exited = false;
    const sm = new SceneManager({ ok: true });
    sm.register('a', {
      onEnter: () => { entered = true; },
      onExit: () => { exited = true; },
    });
    sm.register('b', { onEnter: () => {} });
    sm.switchTo('a');
    assertTrue(entered, 'Scene A entered');
    sm.switchTo('b');
    assertTrue(exited, 'Scene A exited on switch');
  });

  // System 3: Isometric coordinate conversion, Camera2D panning/zooming, DepthSorter
  test('Camera2D worldToScreen/screenToWorld round-trip and DepthSorter ordering', () => {
    const cam = new Camera2D(CONFIG);
    cam.setPosition(3.2, 1.8, true);
    cam.setZoom(1.35, true);

    const screen = cam.worldToScreen(2.5, 1.5, 0);
    const back = cam.screenToWorld(screen.x, screen.y);
    assertAlmostEqual(back.wx, 2.5, 0.001, 'Round-trip wx');
    assertAlmostEqual(back.wy, 1.5, 0.001, 'Round-trip wy');

    const sorter = new DepthSorter();
    sorter.add({ id: 'front', wx: 4, wy: 4 });
    sorter.add({ id: 'back', wx: 0, wy: 0 });
    const ordered = sorter.sort();
    assertEqual(ordered[0].id, 'back', 'Back object renders first');
    assertEqual(ordered[1].id, 'front', 'Front object renders second');
  });

  // System 4: Station-based movement & disconnected rejection
  test('PlayerController navigates connected paths and rejects disconnected stations', () => {
    const sm = new StationManager();
    sm.loadStations([
      { id: 'A', label: 'A', wx: 0, wy: 0 },
      { id: 'B', label: 'B', wx: 2, wy: 0 },
      { id: 'ISO', label: 'ISO', wx: 4, wy: 4, kind: 'isolated' },
    ]);
    const pm = new PathManager();
    pm.loadGraph(sm, [['A', 'B']]);
    const pc = new PlayerController({ stationManager: sm, pathManager: pm, moveSpeed: 2.0 });
    pc.placeAtStation('A');

    assertEqual(pc.moveToStation('ISO').ok, false, 'Disconnected station rejected');
    assertEqual(pc.state, PLAYER_STATE.IDLE, 'Remains IDLE after invalid move');

    assertEqual(pc.moveToStation('B').ok, true, 'Connected station accepted');
    assertEqual(pc.state, PLAYER_STATE.MOVING, 'Enters MOVING state');
    pc.update(1.5);
    assertEqual(pc.state, PLAYER_STATE.IDLE, 'Stops at destination');
    assertEqual(pc.currentStationId, 'B', 'Arrived at B');
  });

  // System 5: Station interaction accessibility
  test('StationInteraction blocks inaccessible stations and mutates accessible machines', () => {
    const sm = new StationManager();
    sm.loadStations([
      { id: 'A', label: 'A', wx: 0, wy: 0 },
      { id: 'B', label: 'B', wx: 2, wy: 0 },
    ]);
    const pm = new PathManager();
    pm.loadGraph(sm, [['A', 'B']]);
    const pc = new PlayerController({ stationManager: sm, pathManager: pm });
    pc.placeAtStation('A');

    const mm = new MachineManager(CONFIG.MECHANICS.RPM);
    mm.loadMachines([
      { id: 'mA', stationId: 'A', name: 'Machine A', wx: 0, wy: 0 },
      { id: 'mB', stationId: 'B', name: 'Machine B', wx: 2, wy: 0 },
    ]);
    const si = new StationInteraction({ machineManager: mm, playerController: pc });

    assertEqual(si.selectMachine('mB').ok, false, 'Distant machine B inaccessible');
    assertEqual(si.selectMachine('mA').ok, true, 'Local machine A accessible');
    assertEqual(si.toggleSelectedPower().ok, true, 'Machine A activated');
    assertEqual(mm.getMachine('mA').active, true, 'Machine A state mutated');
  });

  // System 6 & 7: RPM Regression (accel, decel, inertia, redline, heat, stability, recovery)
  test('RPM, Heat, and Stability handle redline, overheating, cooling, and recovery', () => {
    const rpm = new RpmController(CONFIG.MECHANICS.RPM);
    const heat = new HeatSystem(CONFIG.MECHANICS.HEAT, CONFIG.MECHANICS.RPM);
    const stab = new StabilitySystem(CONFIG.MECHANICS.STABILITY);

    // Accelerate toward Critical (1150 RPM)
    rpm.setDriveRpm(1150);
    for (let i = 0; i < 60; i += 1) {
      rpm.update(0.1);
      heat.update(0.1, rpm.currentRpm);
    }
    assertTrue(rpm.currentRpm >= 1000, 'Reached redline/critical RPM');
    assertTrue(heat.heat > 50, 'Heat accumulated above redline');

    let evalRes = stab.evaluate({ rpmController: rpm, heatSystem: heat, validConnections: true, activeHazards: 0 });
    assertTrue(evalRes.status !== STABILITY_STATUS.STABLE, 'Unstable/Critical during redline');

    // Recover by lowering RPM to target 650 RPM
    rpm.setDriveRpm(650);
    for (let i = 0; i < 90; i += 1) {
      rpm.update(0.1);
      heat.update(0.1, rpm.currentRpm);
    }
    assertAlmostEqual(rpm.currentRpm, 650, 5, 'Decelerated smoothly to 650 RPM');
    assertEqual(heat.state, HEAT_STATE.COOL, 'Heat cooled back to COOL');
    evalRes = stab.evaluate({ rpmController: rpm, heatSystem: heat, validConnections: true, activeHazards: 0 });
    assertEqual(evalRes.status, STABILITY_STATUS.STABLE, 'Stability recovered to Stable');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
