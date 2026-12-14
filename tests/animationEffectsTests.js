import { AnimationManager } from '../src/render/animationManager.js';
import { ParticleSystem } from '../src/render/particleSystem.js';
import { FlywheelSystem } from '../src/game/flywheelSystem.js';
import { GearSystem } from '../src/game/gearSystem.js';
import { ShaftSystem } from '../src/game/shaftSystem.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function assertTrue(cond, label = '') {
  if (!cond) {
    throw new Error(`${label}: expected true`);
  }
}

export function runAnimationEffectsTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  // 1. Flywheel & gear rotation syncs to actual RPM and direction
  test('Flywheel and external gear angles rotate strictly by actual RPM and direction', () => {
    const fwSys = new FlywheelSystem();
    const gearSys = new GearSystem();
    const shaftSys = new ShaftSystem();

    fwSys.addFlywheel({ id: 'driver', isDriver: true, active: false, driveRpm: 600, direction: 1 });
    fwSys.addFlywheel({ id: 'driven', isDriver: false });
    gearSys.addGearConnection({
      id: 'g1',
      driverGear: 'driver',
      drivenGear: 'driven',
      driverTeeth: 24,
      drivenTeeth: 16,
      connected: true,
    });

    // At 0 RPM, angles stay stationary
    fwSys.propagate(gearSys, shaftSys, 0.5);
    assertEqual(fwSys.getFlywheel('driver').angle, 0, 'Inactive driver stays at angle 0');
    assertEqual(fwSys.getFlywheel('driven').angle, 0, 'Inactive driven stays at angle 0');

    // Activate driver: driven rotates in opposite direction (-1) and faster (1.5x)
    fwSys.getFlywheel('driver').active = true;
    fwSys.propagate(gearSys, shaftSys, 0.5, true);
    fwSys.propagate(gearSys, shaftSys, 0.25, false);

    const dAngle = fwSys.getFlywheel('driver').angle;
    const gAngle = fwSys.getFlywheel('driven').angle;
    assertTrue(dAngle > 0, 'Active driver rotates CW (+angle)');
    assertTrue(gAngle < 0, 'External driven gear rotates CCW (-angle)');
  });

  // 2. AnimationManager syncs needle, levers, and crust progress strictly to state
  test('AnimationManager syncs needle, lever angles, and crust state strictly to game state', () => {
    const anim = new AnimationManager();
    const vents = [{ id: 'v1', state: 'DORMANT', stateTimer: 0, stateDuration: 4 }];
    const machineManager = { getAllMachines: () => [{ id: 'm1', leverPosition: 3 }] };

    anim.update(0.2, {
      rpmController: { currentRpm: 650 },
      heatSystem: { heat: 50, maxHeat: 100 },
      machineManager,
      vents,
    });

    assertTrue(anim.getSmoothedRpm() > 0, 'Needle moves toward 650 RPM');
    assertTrue(anim.getLeverAngle('m1') > 0, 'Lever moves toward Notch 3');
    assertEqual(anim.getCrustProgress('v1'), 0, 'No crust progress while DORMANT');

    vents[0].state = 'BASALT_CRUSTING';
    vents[0].stateTimer = 2.5;
    anim.update(0.2, { vents });
    assertTrue(anim.getCrustProgress('v1') > 0, 'Crust progress > 0 in BASALT_CRUSTING');
  });

  // 3. ParticleSystem respects cap
  test('ParticleSystem enforces maxParticles cap for performance', () => {
    const ps = new ParticleSystem({ maxParticles: 25 });
    for (let i = 0; i < 60; i += 1) {
      ps.spawn({ x: i, y: 100 });
    }
    assertEqual(ps.getCount(), 25, 'Particle count capped at 25');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
