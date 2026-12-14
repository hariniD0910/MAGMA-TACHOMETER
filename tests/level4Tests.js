import { CONFIG } from '../config.js';
import { LEVEL_DATA } from '../src/data/levelData.js';
import { StationManager } from '../src/game/stationManager.js';
import { PathManager } from '../src/game/pathManager.js';
import { PlayerController } from '../src/game/playerController.js';
import { MachineManager } from '../src/game/machineManager.js';
import { HeatSystem } from '../src/game/heatSystem.js';
import { Level4Controller } from '../src/levels/level4.js';
import { LEVEL_OUTCOME } from '../src/levels/level1.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runLevel4Tests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  function createHarness() {
    const data = LEVEL_DATA[4];
    const sm = new StationManager();
    sm.loadStations(data.stations);
    const pm = new PathManager();
    pm.loadGraph(sm, data.edges);
    const player = new PlayerController({ stationManager: sm, pathManager: pm, moveSpeed: 4 });
    player.placeAtStation(data.startStationId);

    const mm = new MachineManager(CONFIG.MECHANICS.RPM);
    mm.loadMachines(data.machinery, data.assembly);
    const heat = new HeatSystem(CONFIG.MECHANICS.HEAT, CONFIG.MECHANICS.RPM);

    const l4 = new Level4Controller(CONFIG.MECHANICS.RPM);
    l4.init({
      bridgeDefs: data.bridges,
      pathManager: pm,
      stationManager: sm,
      machineManager: mm,
    });

    return { sm, pm, player, mm, heat, l4 };
  }

  // 1. Bridge movement updates station accessibility
  test('Moving bridges dynamically update station accessibility', () => {
    const { player, mm, heat, l4 } = createHarness();

    assertEqual(l4.routeAccess.isStationAccessible('st-rim', 'st-anvil'), true, 'ANVIL accessible initially');
    assertEqual(l4.routeAccess.isStationAccessible('st-rim', 'st-seal'), false, 'SEAL unreachable initially');

    // Move Bridge A to BRIDGE <-> KILN and Bridge B to KILN <-> SEAL
    l4.bridgeSystem.cycleBridge('br-l4-a');
    l4.bridgeSystem.cycleBridge('br-l4-b');

    // While moving, neither new destination is accessible yet
    assertEqual(l4.routeAccess.isStationAccessible('st-rim', 'st-seal'), false, 'SEAL unreachable while moving');

    for (let i = 0; i < 10; i += 1) {
      l4.update(0.1, { machineManager: mm, heatSystem: heat, playerController: player });
    }

    assertEqual(l4.routeAccess.isStationAccessible('st-rim', 'st-kiln'), true, 'KILN accessible after Bridge A moves');
    assertEqual(l4.routeAccess.isStationAccessible('st-rim', 'st-seal'), true, 'SEAL accessible after Bridge B moves');
  });

  // 2. Changing shaft connections recalculates dependent flywheel RPMs
  test('Changing shaft connections recalculates dependent flywheel RPMs immediately', () => {
    const { mm, l4 } = createHarness();

    const fw1 = mm.flywheelSystem.getFlywheel('l4-fw-1');
    const fw2 = mm.flywheelSystem.getFlywheel('l4-fw-2');
    const fw3 = mm.flywheelSystem.getFlywheel('l4-fw-3');

    assertEqual(fw1.currentRpm, 660, 'FW1 running at 660 RPM');
    assertEqual(fw2.currentRpm, 0, 'FW2 at 0 RPM while J1 disconnected');
    assertEqual(fw3.currentRpm, 0, 'FW3 at 0 RPM while J2 disconnected');

    l4.shaftNetwork.toggleJunction('j1');
    assertEqual(fw2.currentRpm, 660, 'FW2 propagates 660 RPM when J1 connected');
    assertEqual(fw3.currentRpm, 0, 'FW3 still 0 RPM while J2 disconnected');

    l4.shaftNetwork.toggleJunction('j2');
    assertEqual(fw3.currentRpm, 660, 'FW3 propagates 660 RPM when J2 connected');
  });

  // 3. Full Level 4 victory
  test('Restoring shafts, aligning Seal bridge, and stabilizing flywheels wins Level 4', () => {
    const { player, mm, heat, l4 } = createHarness();

    l4.shaftNetwork.setJunctionConnected('j1', true);
    l4.shaftNetwork.setJunctionConnected('j2', true);
    l4.bridgeSystem.setBridgePosition('br-l4-a', 1, true); // BRIDGE <-> KILN
    l4.bridgeSystem.setBridgePosition('br-l4-b', 1, true); // KILN <-> SEAL

    for (let i = 0; i < 35; i += 1) {
      mm.update(0.1);
      l4.update(0.1, { machineManager: mm, heatSystem: heat, playerController: player });
      if (l4.outcome === LEVEL_OUTCOME.WON) {
        break;
      }
    }

    assertEqual(l4.outcome, LEVEL_OUTCOME.WON, 'Level 4 Won');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
