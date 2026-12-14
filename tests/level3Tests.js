import { CONFIG } from '../config.js';
import { LEVEL_DATA } from '../src/data/levelData.js';
import { StationManager } from '../src/game/stationManager.js';
import { PathManager } from '../src/game/pathManager.js';
import { PlayerController } from '../src/game/playerController.js';
import { MachineManager } from '../src/game/machineManager.js';
import { HeatSystem } from '../src/game/heatSystem.js';
import { Level3Controller } from '../src/levels/level3.js';
import { LEVEL_OUTCOME } from '../src/levels/level1.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runLevel3Tests() {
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
    const data = LEVEL_DATA[3];
    const sm = new StationManager();
    sm.loadStations(data.stations);
    const pm = new PathManager();
    pm.loadGraph(sm, data.edges);
    const player = new PlayerController({ stationManager: sm, pathManager: pm, moveSpeed: 4 });
    player.placeAtStation(data.startStationId);

    const mm = new MachineManager(CONFIG.MECHANICS.RPM);
    mm.loadMachines(data.machinery, data.assembly);
    const heat = new HeatSystem(CONFIG.MECHANICS.HEAT, CONFIG.MECHANICS.RPM);

    const l3 = new Level3Controller(CONFIG.MECHANICS.RPM);
    l3.init({ machineManager: mm });

    return { sm, pm, player, mm, heat, l3 };
  }

  // 1. Invalid / wrong activation order & recovery
  test('SequenceManager rejects out-of-order activation and allows recovery', () => {
    const { player, mm, l3 } = createHarness();

    player.placeAtStation('st-north');
    const wrong = l3.engageCurrentStationInSequence(player, mm);
    assertEqual(wrong.ok, false, 'Out-of-order st-north rejected');
    assertEqual(l3.sequence.wrongAttempts, 1, 'Wrong attempt counted');

    player.placeAtStation('st-west');
    assertEqual(l3.engageCurrentStationInSequence(player, mm).ok, true, 'Step 1 st-west accepted');
    player.placeAtStation('st-north');
    assertEqual(l3.engageCurrentStationInSequence(player, mm).ok, true, 'Step 2 st-north accepted');
    player.placeAtStation('st-east');
    assertEqual(l3.engageCurrentStationInSequence(player, mm).ok, true, 'Step 3 st-east accepted');
    assertEqual(l3.sequence.isSequenceComplete(), true, 'Sequence complete');
  });

  // 2. Overdrive route causes overspeed rejection; valid route propagates RPM & alternating direction
  test('Gear routing validates tooth ratios, alternating directions, and rejects overdrive', () => {
    const { player, mm, heat, l3 } = createHarness();

    // Activate West driver at 490 RPM (Lever 2, Gear 1)
    player.placeAtStation('st-west');
    l3.engageCurrentStationInSequence(player, mm);

    // Set Overdrive 2:1 on Route A (490 * 2 = 980 > 800) & 1:1 on Route B
    l3.gearRouting.setRouteAPreset(2, mm.gearSystem);
    l3.gearRouting.setRouteBPreset(1, mm.gearSystem);
    mm.flywheelSystem.propagate(mm.gearSystem, mm.shaftSystem, 0, true);
    l3.update(0.1, { machineManager: mm, heatSystem: heat, playerController: player });
    assertEqual(l3.lastNetworkValidation.valid, false, 'Overdrive route invalid (> 800 RPM)');

    // Recover: Route A = 3:2 (490 * 1.5 = 735), Route B = 2:3 (735 * 2/3 = 490)
    l3.gearRouting.setRouteAPreset(1, mm.gearSystem);
    l3.gearRouting.setRouteBPreset(0, mm.gearSystem);
    mm.flywheelSystem.propagate(mm.gearSystem, mm.shaftSystem, 0, true);
    l3.update(0.1, { machineManager: mm, heatSystem: heat, playerController: player });
    assertEqual(l3.lastNetworkValidation.valid, true, 'Balanced 3:2 -> 2:3 route valid');

    const fw1 = mm.flywheelSystem.getFlywheel('l3-fw-1');
    const fw2 = mm.flywheelSystem.getFlywheel('l3-fw-2');
    const fw3 = mm.flywheelSystem.getFlywheel('l3-fw-3');
    assertEqual(fw2.direction, -fw1.direction, 'FW2 opposite to FW1');
    assertEqual(fw3.direction, -fw2.direction, 'FW3 opposite to FW2');
  });

  // 3. Full Level 3 completion (sequence + valid gear network + chain reaction)
  test('Completing sequence, valid gear network, and chain reaction wins Level 3', () => {
    const { player, mm, heat, l3 } = createHarness();

    // Configure valid routes at ROUTER
    l3.gearRouting.setRouteAPreset(1, mm.gearSystem);
    l3.gearRouting.setRouteBPreset(0, mm.gearSystem);

    // Engage in exact order
    player.placeAtStation('st-west');
    l3.engageCurrentStationInSequence(player, mm);
    player.placeAtStation('st-north');
    l3.engageCurrentStationInSequence(player, mm);
    player.placeAtStation('st-east');
    l3.engageCurrentStationInSequence(player, mm);

    mm.flywheelSystem.propagate(mm.gearSystem, mm.shaftSystem, 0, true);

    // Trigger at CONSOLE
    player.placeAtStation('st-console');
    const trig = l3.triggerConsoleReaction(player, mm);
    assertEqual(trig.ok, true, 'Chain reaction triggered');

    for (let i = 0; i < 35; i += 1) {
      mm.update(0.1);
      l3.update(0.1, { machineManager: mm, heatSystem: heat, playerController: player });
      if (l3.outcome === LEVEL_OUTCOME.WON) {
        break;
      }
    }

    assertEqual(l3.outcome, LEVEL_OUTCOME.WON, 'Level 3 Won');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
