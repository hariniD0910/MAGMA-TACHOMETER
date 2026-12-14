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
import { Level1Controller, LEVEL_OUTCOME } from '../src/levels/level1.js';
import { LESSON_STATUS } from '../src/game/lessonManager.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runLevel1Tests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  function createLevel1Harness() {
    const data = LEVEL_DATA[1];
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

    const level1 = new Level1Controller();
    level1.init();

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

      level1.update(dt, {
        rpmController,
        heatSystem,
        stabilitySystem,
        machineManager,
        playerController,
        ventSystem,
        shadowSystem,
      });
    }

    return {
      level1,
      stationManager,
      pathManager,
      playerController,
      machineManager,
      rpmController,
      heatSystem,
      stabilitySystem,
      ventSystem,
      shadowSystem,
      step,
    };
  }

  // 1. Skip confirmation, Mastered vs Skipped separation, and Lesson 7 non-skippable
  test('Skip requires confirmation, does not award mastery, and Lesson 7 cannot be skipped', () => {
    const h = createLevel1Harness();
    const lm = h.level1.tutorial.lessonManager;

    assertEqual(lm.getCurrentLesson().id, 'lesson-1', 'Starts on Lesson 1');
    const req = h.level1.tutorial.requestSkip();
    assertEqual(req.ok, true, 'Skip requested');
    assertEqual(lm.skipConfirmationPending, true, 'Skip confirmation pending');

    h.level1.tutorial.confirmSkip({});
    assertEqual(lm.lessons[0].status, LESSON_STATUS.SKIPPED, 'Lesson 1 marked SKIPPED');
    assertEqual(lm.getCounts().mastered, 0, 'Skipped lesson did NOT award mastery');
    assertEqual(lm.getCurrentLesson().id, 'lesson-2', 'Advanced to Lesson 2');

    // Skip Lessons 2..6
    for (let i = 2; i <= 6; i += 1) {
      h.level1.tutorial.requestSkip();
      h.level1.tutorial.confirmSkip({});
    }
    assertEqual(lm.getCurrentLesson().id, 'lesson-7', 'Now at Lesson 7');
    const finalSkip = h.level1.tutorial.requestSkip();
    assertEqual(finalSkip.ok, false, 'Lesson 7 cannot be skipped');
  });

  // 2. Retry resets current lesson state
  test('Retry resets current lesson progress cleanly', () => {
    const h = createLevel1Harness();
    h.machineManager.setMachineActive('l1-tach-drive', true);
    h.step(0.5);
    h.level1.tutorial.retryCurrentLesson({ heatSystem: h.heatSystem, playerController: h.playerController });
    assertEqual(h.level1.tutorial.progress.holdTimer, 0, 'Hold timer reset on retry');
    assertEqual(h.level1.tutorial.lessonManager.getCurrentLesson().id, 'lesson-1', 'Still on Lesson 1');
  });

  // 3. Complete all 7 lessons & Win
  test('Completing all 7 lessons in order stabilizes Fortress Gate and wins Level 1', () => {
    const h = createLevel1Harness();
    const lm = h.level1.tutorial.lessonManager;

    // Lesson 1: Activate Tachometer Drive
    h.machineManager.setMachineActive('l1-tach-drive', true);
    for (let i = 0; i < 20; i += 1) h.step(0.1);
    assertEqual(lm.lessons[0].status, LESSON_STATUS.MASTERED, 'Lesson 1 Mastered');

    // Lesson 2: Adjust Lever/Gear to reach 400-800 RPM
    h.machineManager.setLeverPosition('l1-tach-drive', 2);
    for (let i = 0; i < 25; i += 1) h.step(0.1);
    assertEqual(lm.lessons[1].status, LESSON_STATUS.MASTERED, 'Lesson 2 Mastered');

    // Lesson 3: Move to COUPLED, activate Coupled Driver
    h.playerController.moveToStation('st-coupled');
    for (let i = 0; i < 10; i += 1) h.step(0.1);
    h.machineManager.setMachineActive('l1-tach-drive', false);
    h.machineManager.setMachineActive('l1-coupled-driver', true);
    for (let i = 0; i < 25; i += 1) h.step(0.1);
    assertEqual(lm.lessons[2].status, LESSON_STATUS.MASTERED, 'Lesson 3 Mastered');

    // Lesson 4: Redline & Overheating exercise, then cool down
    h.machineManager.setLeverPosition('l1-coupled-driver', 3);
    h.machineManager.setGearRatio('l1-coupled-driver', 3);
    for (let i = 0; i < 40; i += 1) h.step(0.1);
    h.machineManager.setLeverPosition('l1-coupled-driver', 2);
    h.machineManager.setGearRatio('l1-coupled-driver', 1);
    for (let i = 0; i < 85; i += 1) h.step(0.1);
    assertEqual(lm.lessons[3].status, LESSON_STATUS.MASTERED, 'Lesson 4 Mastered');

    // Lesson 5: Observe vent transition & safely activate Fortress Gate Drive
    for (let i = 0; i < 45; i += 1) h.step(0.1); // Wait for DORMANT -> PRESSURE_BUILDING
    h.playerController.moveToStation('st-gate');
    for (let i = 0; i < 10; i += 1) h.step(0.1);
    h.machineManager.setMachineActive('l1-coupled-driver', false);
    h.machineManager.setMachineActive('l1-gate-fly', true);
    h.step(0.1);
    assertEqual(lm.lessons[4].status, LESSON_STATUS.MASTERED, 'Lesson 5 Mastered');

    // Lesson 6: Move between stations while 3s shadow is active
    h.playerController.moveToStation('st-coupled');
    for (let i = 0; i < 25; i += 1) h.step(0.1);
    assertEqual(lm.lessons[5].status, LESSON_STATUS.MASTERED, 'Lesson 6 Mastered');

    // Lesson 7: Hold stable for 3.0s -> WIN
    for (let i = 0; i < 40; i += 1) h.step(0.1);
    assertEqual(lm.lessons[6].status, LESSON_STATUS.MASTERED, 'Lesson 7 Mastered');
    assertEqual(h.level1.outcome, LEVEL_OUTCOME.WON, 'Level 1 Won');
  });

  // 4. Lose on critical overheat failure
  test('Critical overheat (100% heat) triggers Level 1 loss', () => {
    const h = createLevel1Harness();
    h.machineManager.setMachineActive('l1-tach-drive', true);
    h.machineManager.setLeverPosition('l1-tach-drive', 3);
    h.machineManager.setGearRatio('l1-tach-drive', 3);

    for (let i = 0; i < 120; i += 1) {
      h.step(0.1);
      if (h.level1.outcome === LEVEL_OUTCOME.LOST) {
        break;
      }
    }
    assertEqual(h.level1.outcome, LEVEL_OUTCOME.LOST, 'Level 1 Lost on critical overheat');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
