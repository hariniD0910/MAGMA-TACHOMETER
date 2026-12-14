import { CONFIG } from '../config.js';
import { LEVEL_DATA } from '../src/data/levelData.js';
import { StationManager } from '../src/game/stationManager.js';
import { PathManager } from '../src/game/pathManager.js';
import { PlayerController } from '../src/game/playerController.js';
import { MachineManager } from '../src/game/machineManager.js';
import { RpmController } from '../src/game/rpmController.js';
import { HeatSystem } from '../src/game/heatSystem.js';
import { StabilitySystem } from '../src/game/stabilitySystem.js';
import { HazardManager } from '../src/game/hazardManager.js';
import { CrustSystem } from '../src/game/crustSystem.js';
import { VentSystem } from '../src/game/ventSystem.js';
import { ShadowSystem } from '../src/game/shadowSystem.js';
import { STAGE_STATUS } from '../src/game/reactorStageManager.js';
import { Level5Controller } from '../src/levels/level5.js';
import { LEVEL_OUTCOME } from '../src/levels/level1.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runLevel5Tests() {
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
    const data = LEVEL_DATA[5];
    const stationManager = new StationManager();
    stationManager.loadStations(data.stations);
    const pathManager = new PathManager();
    pathManager.loadGraph(stationManager, data.edges);
    const playerController = new PlayerController({
      stationManager,
      pathManager,
      moveSpeed: 4.0,
    });
    playerController.placeAtStation(data.startStationId);

    const machineManager = new MachineManager(CONFIG.MECHANICS.RPM);
    machineManager.loadMachines(data.machinery, data.assembly);

    const rpmController = new RpmController(CONFIG.MECHANICS.RPM);
    const heatSystem = new HeatSystem(CONFIG.MECHANICS.HEAT, CONFIG.MECHANICS.RPM);
    const stabilitySystem = new StabilitySystem(CONFIG.MECHANICS.STABILITY);
    const hazardManager = new HazardManager();
    const crustSystem = new CrustSystem();
    const ventSystem = new VentSystem({
      durations: CONFIG.MECHANICS.VENT.DURATIONS,
      hazardManager,
      crustSystem,
      pathManager,
      machineManager,
    });
    ventSystem.loadVents(data.vents);

    const shadowSystem = new ShadowSystem({ delayMs: 3000 });
    shadowSystem.reset(0);

    const level5 = new Level5Controller(CONFIG.MECHANICS.RPM);
    level5.init({ machineManager });

    let timeMs = 0;

    function step(dt) {
      timeMs += dt * 1000;
      playerController.update(dt);
      ventSystem.update(dt);
      shadowSystem.update(timeMs, playerController.getSnapshot());
      hazardManager.updateShadowHazard({ shadowSystem, playerController });

      const machines = machineManager.getAllMachines();
      rpmController.computeCoupledDriveRpm(machines);
      rpmController.update(dt);
      heatSystem.update(dt, rpmController.currentRpm);
      stabilitySystem.evaluate({
        rpmController,
        heatSystem,
        validConnections: true,
        activeHazards: hazardManager.getActiveHazardCount(),
      });
      machineManager.update(dt, rpmController.currentRpm);

      level5.update(dt, {
        rpmController,
        heatSystem,
        stabilitySystem,
        machineManager,
        playerController,
        ventSystem,
        shadowSystem,
        hazardManager,
      });
    }

    return {
      level5,
      playerController,
      machineManager,
      rpmController,
      heatSystem,
      ventSystem,
      shadowSystem,
      step,
    };
  }

  // 1. All 5 stages, final synchronization, victory, and stage/full restart
  test('Level 5 completes all 5 stages, synchronizes reactor, wins, and supports stage/full restart', () => {
    const h = createHarness();
    const sm = h.level5.reactor.stageManager;

    // Stage 1: Activate Primary Caldera Drive (660 RPM)
    h.machineManager.setMachineActive('l5-primary', true);
    for (let i = 0; i < 30; i += 1) h.step(0.1);
    assertEqual(sm.stages[0].status, STAGE_STATUS.COMPLETED, 'Stage 1 Completed');

    // Stage 2: Coupled Alpha Ring balanced
    for (let i = 0; i < 20; i += 1) h.step(0.1);
    assertEqual(sm.stages[1].status, STAGE_STATUS.COMPLETED, 'Stage 2 Completed');

    // Stage 3: Configure Beta Gear Ratio (1:1)
    h.level5.reactor.setBetaGearPreset(1, h.machineManager);
    for (let i = 0; i < 20; i += 1) h.step(0.1);
    assertEqual(sm.stages[2].status, STAGE_STATUS.COMPLETED, 'Stage 3 Completed');

    // Stage 4: Wait for vent activity & 3s shadow, move safely to TACH
    h.playerController.placeAtStation('st-tach');
    for (let i = 0; i < 45; i += 1) h.step(0.1);
    assertEqual(sm.stages[3].status, STAGE_STATUS.COMPLETED, 'Stage 4 Completed');

    // Stage restart preserves Stages 1-4 completed!
    h.level5.reactor.restartCurrentStage(h.heatSystem);
    assertEqual(sm.getCompletedCount(), 4, 'Stage restart keeps Stages 1-4 completed');

    // Stage 5: Activate Reactor Core (490 RPM) and hold stable for 3.0s -> WIN
    h.machineManager.setMachineActive('l5-core', true);
    h.machineManager.setLeverPosition('l5-core', 2);
    h.machineManager.setGearRatio('l5-core', 1);
    h.machineManager.setLeverPosition('l5-primary', 2);
    h.machineManager.setGearRatio('l5-primary', 1);

    for (let i = 0; i < 90; i += 1) {
      h.step(0.1);
      if (h.level5.outcome === LEVEL_OUTCOME.WON) {
        break;
      }
    }
    assertEqual(sm.stages[4].status, STAGE_STATUS.COMPLETED, 'Stage 5 Completed');
    assertEqual(h.level5.outcome, LEVEL_OUTCOME.WON, 'Level 5 Won');

    // Full restart resets all stages
    h.level5.init({ machineManager: h.machineManager });
    assertEqual(sm.getCompletedCount(), 0, 'Full restart resets all 5 stages');
    assertEqual(h.level5.outcome, LEVEL_OUTCOME.PLAYING, 'Outcome reset to PLAYING');
  });

  // 2. Critical overheat failure
  test('Level 5 triggers critical failure on sustained 100% heat', () => {
    const h = createHarness();
    h.machineManager.setMachineActive('l5-primary', true);
    h.machineManager.setLeverPosition('l5-primary', 3);
    h.machineManager.setGearRatio('l5-primary', 3);
    h.machineManager.setMachineActive('l5-core', true);
    h.machineManager.setLeverPosition('l5-core', 3);
    h.machineManager.setGearRatio('l5-core', 3);

    for (let i = 0; i < 120; i += 1) {
      h.step(0.1);
      if (h.level5.outcome === LEVEL_OUTCOME.LOST) {
        break;
      }
    }
    assertEqual(h.level5.outcome, LEVEL_OUTCOME.LOST, 'Level 5 Lost on critical overheat');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
