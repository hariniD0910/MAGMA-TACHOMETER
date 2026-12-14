import { ShadowSystem } from '../src/game/shadowSystem.js';
import { StationManager } from '../src/game/stationManager.js';
import { PathManager } from '../src/game/pathManager.js';
import { PlayerController } from '../src/game/playerController.js';
import { HazardManager } from '../src/game/hazardManager.js';

function assertAlmostEqual(actual, expected, tolerance = 0.01, label = '') {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runShadowTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  // 1. Initial 3000ms history collection & activation indicator
  test('Shadow remains inactive during initial 3000ms and activates at exactly 3000ms', () => {
    const shadow = new ShadowSystem({ delayMs: 3000 });
    shadow.reset(0);

    const s0 = shadow.update(0, { wx: 0, wy: 2, state: 'IDLE', stationId: 'st-gate' });
    assertEqual(s0.active, false, 'Inactive at 0ms');
    assertEqual(s0.remainingActivationMs, 3000, '3000ms remaining at 0ms');

    const s1 = shadow.update(1500, { wx: 1, wy: 2, state: 'MOVING', stationId: 'st-gate' });
    assertEqual(s1.active, false, 'Inactive at 1500ms');
    assertEqual(s1.remainingActivationMs, 1500, '1500ms remaining at 1500ms');

    const s2 = shadow.update(2999, { wx: 2, wy: 2, state: 'IDLE', stationId: 'st-valve' });
    assertEqual(s2.active, false, 'Inactive at 2999ms');

    const s3 = shadow.update(3000, { wx: 2, wy: 2, state: 'IDLE', stationId: 'st-valve' });
    assertEqual(s3.active, true, 'Active at 3000ms');
    assertAlmostEqual(s3.wx, 0, 0.001, 'Reproduces 0ms wx at 3000ms');
    assertAlmostEqual(s3.wy, 2, 0.001, 'Reproduces 0ms wy at 3000ms');
  });

  // 2. Exact movement, stopping, direction changes, and station transitions without teleportation
  test('Shadow reproduces movement, stopping, and direction change at exact t - 3000ms', () => {
    const sm = new StationManager();
    sm.loadStations([
      { id: 'A', label: 'A', wx: 0, wy: 0 },
      { id: 'B', label: 'B', wx: 2, wy: 0 },
      { id: 'C', label: 'C', wx: 2, wy: 2 },
    ]);
    const pm = new PathManager();
    pm.loadGraph(sm, [
      ['A', 'B'],
      ['B', 'C'],
    ]);
    const player = new PlayerController({ stationManager: sm, pathManager: pm, moveSpeed: 2.0 });
    player.placeAtStation('A');

    const shadow = new ShadowSystem({ delayMs: 3000 });
    shadow.reset(0);

    const recorded = [];
    let t = 0;

    // Move A -> B (takes 1.0s at 2.0 units/sec), stop 0.5s, then move B -> C (1.0s), then idle to 6.0s
    player.moveToStation('B');
    for (let step = 0; step <= 60; step += 1) {
      t = step * 100;
      if (step === 15) {
        player.moveToStation('C');
      }
      if (step > 0) {
        player.update(0.1);
      }
      const snap = player.getSnapshot();
      recorded.push({ t, ...snap });
      shadow.update(t, snap);

      if (t >= 3000) {
        const expected = recorded.find((r) => r.t === t - 3000);
        assertAlmostEqual(shadow.wx, expected.wx, 0.001, `wx at t=${t}`);
        assertAlmostEqual(shadow.wy, expected.wy, 0.001, `wy at t=${t}`);
        assertEqual(shadow.state, expected.state, `state at t=${t}`);
      }
    }
  });

  // 3. Interpolation between adjacent samples
  test('Shadow linearly interpolates between adjacent history samples', () => {
    const shadow = new ShadowSystem({ delayMs: 3000 });
    shadow.reset(0);

    shadow.update(0, { wx: 0, wy: 0, state: 'MOVING', stationId: 'A' });
    shadow.update(1000, { wx: 2, wy: 4, state: 'MOVING', stationId: 'A' });
    const mid = shadow.update(3500, { wx: 2, wy: 4, state: 'IDLE', stationId: 'B' });

    assertEqual(mid.active, true, 'Active at 3500ms');
    assertAlmostEqual(mid.wx, 1.0, 0.001, 'Interpolated wx at 500ms');
    assertAlmostEqual(mid.wy, 2.0, 0.001, 'Interpolated wy at 500ms');
  });

  // 4. Reset clears history & shadow does not repeat player lever inputs
  test('Reset clears history on restart and shadow does not repeat player lever inputs', () => {
    const shadow = new ShadowSystem({ delayMs: 3000 });
    shadow.reset(0);
    shadow.update(0, { wx: 1, wy: 1, state: 'IDLE', stationId: 'A' });
    shadow.update(3000, { wx: 1, wy: 1, state: 'IDLE', stationId: 'A' });
    assertEqual(shadow.active, true, 'Active before reset');

    shadow.reset(0);
    assertEqual(shadow.active, false, 'Inactive after reset');
    assertEqual(shadow.history.getSampleCount(), 0, 'History cleared on reset');
    assertEqual(shadow.shouldRepeatPlayerLeverInput(), false, 'Lever inputs not repeated');
  });

  // 5. HazardManager does not penalize during warmup and detects contact once active
  test('HazardManager enforces warmup safety and detects shadow contact when active', () => {
    const sm = new StationManager();
    sm.loadStations([{ id: 'A', label: 'A', wx: 0, wy: 0 }]);
    const pm = new PathManager();
    pm.loadGraph(sm, []);
    const player = new PlayerController({ stationManager: sm, pathManager: pm });
    player.placeAtStation('A');

    const shadow = new ShadowSystem({ delayMs: 3000 });
    shadow.reset(0);
    const hm = new HazardManager();

    shadow.update(0, player.getSnapshot());
    shadow.update(1000, player.getSnapshot());
    const warmup = hm.updateShadowHazard({ shadowSystem: shadow, playerController: player });
    assertEqual(warmup.active, false, 'No shadow hazard during warmup');
    assertEqual(hm.getActiveHazardCount(), 0, '0 active hazards during warmup');

    shadow.update(3000, player.getSnapshot());
    const overlap = hm.updateShadowHazard({ shadowSystem: shadow, playerController: player });
    assertEqual(overlap.active, true, 'Shadow active at 3000ms');
    assertEqual(overlap.inContact, true, 'Contact detected at same station');
    assertEqual(hm.getActiveHazardCount(), 1, '1 active shadow hazard');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
