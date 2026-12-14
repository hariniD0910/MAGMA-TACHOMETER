import { CONFIG } from '../config.js';
import { LEVEL_DATA } from '../src/data/levelData.js';
import { StationManager } from '../src/game/stationManager.js';
import { PathManager } from '../src/game/pathManager.js';
import { PlayerController } from '../src/game/playerController.js';
import { MachineManager } from '../src/game/machineManager.js';
import { HazardManager } from '../src/game/hazardManager.js';
import { EnergyDistributor } from '../src/game/energyDistributor.js';
import { LavaSurgeSystem, SURGE_STATES } from '../src/game/lavaSurgeSystem.js';
import { Level2Controller } from '../src/levels/level2.js';
import { LEVEL_OUTCOME } from '../src/levels/level1.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runLevel2Tests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  // 1. Energy redistribution trade-off
  test('EnergyDistributor shifts limited supply between Assembly A and Assembly B', () => {
    const dist = new EnergyDistributor({ totalSupply: 100, minPerSystem: 20, maxPerSystem: 80, initialAllocationA: 65 });
    assertEqual(dist.allocationA, 65, 'Initial A');
    assertEqual(dist.allocationB, 35, 'Initial B');

    dist.shiftToB(15);
    assertEqual(dist.allocationA, 50, 'Balanced A at 50');
    assertEqual(dist.allocationB, 50, 'Balanced B at 50');

    dist.shiftToA(20);
    assertEqual(dist.allocationA, 70, 'Shifted A to 70');
    assertEqual(dist.allocationB, 30, 'Shifted B reduced to 30');
  });

  // 2. Lava surge lifecycle: Warning -> Surge (blocked) -> Cooling -> Dormant (reopens)
  test('LavaSurgeSystem cycles Warning -> Surge -> Cooling -> Dormant and blocks/reopens routes', () => {
    const sm = new StationManager();
    sm.loadStations([
      { id: 'st-a', label: 'A', wx: 0, wy: 1 },
      { id: 'st-d', label: 'D', wx: 2, wy: 3 },
    ]);
    const pm = new PathManager();
    pm.loadGraph(sm, [['st-a', 'st-d']]);
    const hm = new HazardManager();

    const surgeSys = new LavaSurgeSystem({
      durations: { DORMANT: 1, WARNING: 1, SURGE: 1, COOLING: 1 },
      hazardManager: hm,
      pathManager: pm,
    });
    surgeSys.loadSurges([
      { id: 's1', label: 'Test Surge', wx: 1, wy: 2, affectedEdges: [['st-a', 'st-d']] },
    ]);

    const s = surgeSys.getAllSurges()[0];
    assertEqual(s.state, SURGE_STATES.DORMANT, 'Starts DORMANT');
    assertEqual(pm.isEdgeBlocked('st-a', 'st-d'), false, 'Route open in DORMANT');

    surgeSys.update(1.0);
    assertEqual(s.state, SURGE_STATES.WARNING, 'Transitions to WARNING');
    assertEqual(hm.getWarnings().length, 1, 'Warning issued');
    assertEqual(pm.isEdgeBlocked('st-a', 'st-d'), false, 'Route still open during WARNING');

    surgeSys.update(1.0);
    assertEqual(s.state, SURGE_STATES.SURGE, 'Transitions to SURGE');
    assertEqual(pm.isEdgeBlocked('st-a', 'st-d'), true, 'Route blocked during SURGE');

    surgeSys.update(1.0);
    assertEqual(s.state, SURGE_STATES.COOLING, 'Transitions to COOLING');
    assertEqual(pm.isEdgeBlocked('st-a', 'st-d'), true, 'Route still cooling');

    surgeSys.update(1.0);
    assertEqual(s.state, SURGE_STATES.DORMANT, 'Reopens to DORMANT');
    assertEqual(pm.isEdgeBlocked('st-a', 'st-d'), false, 'Route reopened after cooling');
  });

  // 3. Dual-system stabilization & Shared Bridge victory
  test('Level 2 stabilizes both assemblies, activates Shared Bridge, and wins', () => {
    const data = LEVEL_DATA[2];
    const sm = new StationManager();
    sm.loadStations(data.stations);
    const pm = new PathManager();
    pm.loadGraph(sm, data.edges);
    const player = new PlayerController({ stationManager: sm, pathManager: pm, moveSpeed: 4 });
    player.placeAtStation(data.startStationId);

    const mm = new MachineManager(CONFIG.MECHANICS.RPM);
    mm.loadMachines(data.machinery, data.assembly);
    const hm = new HazardManager();

    const l2 = new Level2Controller(CONFIG.MECHANICS.RPM, CONFIG.MECHANICS.HEAT);
    l2.init({ surgeDefs: data.lavaSurges, hazardManager: hm, pathManager: pm, machineManager: mm });

    // Balance energy 50/50 at ST-C and activate Shared Bridge Drive
    l2.energyDistributor.setAllocationA(50);
    mm.setMachineActive('l2-bridge-drive', true);

    for (let i = 0; i < 45; i += 1) {
      mm.update(0.1);
      l2.update(0.1, { machineManager: mm, playerController: player });
      if (l2.outcome === LEVEL_OUTCOME.WON) {
        break;
      }
    }

    assertEqual(l2.bridgeActivated, true, 'Shared Bridge activated');
    assertEqual(l2.outcome, LEVEL_OUTCOME.WON, 'Level 2 Won');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
