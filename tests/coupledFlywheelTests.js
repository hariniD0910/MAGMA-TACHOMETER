import { FlywheelSystem } from '../src/game/flywheelSystem.js';
import { GearSystem } from '../src/game/gearSystem.js';
import { ShaftSystem } from '../src/game/shaftSystem.js';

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

export function runCoupledFlywheelTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  // 1. Equal gear ratio (20T : 20T) & opposite direction
  test('Equal gear ratio (20T:20T) transmits 1:1 RPM and inverts direction', () => {
    const fwSys = new FlywheelSystem();
    const gearSys = new GearSystem();
    const shaftSys = new ShaftSystem();

    fwSys.addFlywheel({ id: 'driver', isDriver: true, active: true, driveRpm: 600, direction: 1 });
    fwSys.addFlywheel({ id: 'driven', isDriver: false });

    gearSys.addGearConnection({
      id: 'g1',
      driverGear: 'driver',
      drivenGear: 'driven',
      driverTeeth: 20,
      drivenTeeth: 20,
      connected: true,
    });

    fwSys.propagate(gearSys, shaftSys, 0, true);

    assertAlmostEqual(fwSys.getFlywheel('driven').currentRpm, 600, 0.01, 'Driven RPM');
    assertEqual(fwSys.getFlywheel('driven').direction, -1, 'Driven direction');
  });

  // 2. Unequal gear ratios (step-up 30T:15T and step-down 15T:30T)
  test('Unequal gear ratios follow DriverRPM * DriverTeeth / DrivenTeeth', () => {
    const fwSys = new FlywheelSystem();
    const gearSys = new GearSystem();
    const shaftSys = new ShaftSystem();

    fwSys.addFlywheel({ id: 'd1', isDriver: true, active: true, driveRpm: 400, direction: 1 });
    fwSys.addFlywheel({ id: 'stepUp' });
    fwSys.addFlywheel({ id: 'stepDown' });

    gearSys.addGearConnection({
      id: 'gUp',
      driverGear: 'd1',
      drivenGear: 'stepUp',
      driverTeeth: 30,
      drivenTeeth: 15,
    });
    gearSys.addGearConnection({
      id: 'gDown',
      driverGear: 'stepUp',
      drivenGear: 'stepDown',
      driverTeeth: 15,
      drivenTeeth: 30,
    });

    fwSys.propagate(gearSys, shaftSys, 0, true);

    assertAlmostEqual(fwSys.getFlywheel('stepUp').currentRpm, 800, 0.01, 'Step-up RPM (400 * 30 / 15)');
    assertEqual(fwSys.getFlywheel('stepUp').direction, -1, 'Step-up direction');
    assertAlmostEqual(fwSys.getFlywheel('stepDown').currentRpm, 400, 0.01, 'Step-down RPM (800 * 15 / 30)');
    assertEqual(fwSys.getFlywheel('stepDown').direction, 1, 'Step-down direction');
  });

  // 3. Multi-flywheel propagation through mixed shafts & external gears
  test('Multi-flywheel assembly propagates RPM and direction across shafts and gears', () => {
    const fwSys = new FlywheelSystem();
    const gearSys = new GearSystem();
    const shaftSys = new ShaftSystem();

    fwSys.addFlywheel({ id: 'A', isDriver: true, active: true, driveRpm: 500, direction: 1 });
    fwSys.addFlywheel({ id: 'B' });
    fwSys.addFlywheel({ id: 'C' });
    fwSys.addFlywheel({ id: 'D' });

    shaftSys.addShaft({ id: 'sAB', flywheelAId: 'A', flywheelBId: 'B', connected: true });
    gearSys.addGearConnection({
      id: 'gBC',
      driverGear: 'B',
      drivenGear: 'C',
      driverTeeth: 24,
      drivenTeeth: 16,
    });
    shaftSys.addShaft({ id: 'sCD', flywheelAId: 'C', flywheelBId: 'D', connected: true });

    fwSys.propagate(gearSys, shaftSys, 0, true);

    assertAlmostEqual(fwSys.getFlywheel('B').currentRpm, 500, 0.01, 'B via shaft');
    assertEqual(fwSys.getFlywheel('B').direction, 1, 'B direction');
    assertAlmostEqual(fwSys.getFlywheel('C').currentRpm, 750, 0.01, 'C via 24:16 gear');
    assertEqual(fwSys.getFlywheel('C').direction, -1, 'C direction');
    assertAlmostEqual(fwSys.getFlywheel('D').currentRpm, 750, 0.01, 'D via shaft from C');
    assertEqual(fwSys.getFlywheel('D').direction, -1, 'D direction');
  });

  // 4. Disconnection and Reconnection
  test('Disconnection isolates downstream flywheels and reconnection restores propagation', () => {
    const fwSys = new FlywheelSystem();
    const gearSys = new GearSystem();
    const shaftSys = new ShaftSystem();

    fwSys.addFlywheel({ id: 'A', isDriver: true, active: true, driveRpm: 600, direction: 1 });
    fwSys.addFlywheel({ id: 'B' });

    gearSys.addGearConnection({
      id: 'gAB',
      driverGear: 'A',
      drivenGear: 'B',
      driverTeeth: 20,
      drivenTeeth: 20,
      connected: true,
    });

    fwSys.propagate(gearSys, shaftSys, 0, true);
    assertAlmostEqual(fwSys.getFlywheel('B').currentRpm, 600, 0.01, 'Connected B RPM');

    // Disconnect gear pair
    gearSys.setConnected('gAB', false);
    fwSys.propagate(gearSys, shaftSys, 0, true);
    assertAlmostEqual(fwSys.getFlywheel('A').currentRpm, 600, 0.01, 'Driver A unaffected');
    assertAlmostEqual(fwSys.getFlywheel('B').currentRpm, 0, 0.01, 'Disconnected B drops to 0');

    // Reconnect gear pair
    gearSys.setConnected('gAB', true);
    fwSys.propagate(gearSys, shaftSys, 0, true);
    assertAlmostEqual(fwSys.getFlywheel('B').currentRpm, 600, 0.01, 'Reconnected B RPM');
  });

  // 5. Invalid relationships are rejected without affecting other machines
  test('Invalid gear and shaft definitions are rejected cleanly', () => {
    const fwSys = new FlywheelSystem();
    const gearSys = new GearSystem();
    const shaftSys = new ShaftSystem();

    fwSys.addFlywheel({ id: 'A', isDriver: true, active: true, driveRpm: 650, direction: 1 });
    fwSys.addFlywheel({ id: 'B' });

    const badGear1 = gearSys.addGearConnection({
      id: 'bad1',
      driverGear: 'A',
      drivenGear: 'A',
      driverTeeth: 20,
      drivenTeeth: 20,
    });
    const badGear2 = gearSys.addGearConnection({
      id: 'bad2',
      driverGear: 'A',
      drivenGear: 'B',
      driverTeeth: 0,
      drivenTeeth: 20,
    });
    const badShaft = shaftSys.addShaft({ id: 'badS', flywheelAId: 'A', flywheelBId: 'A' });

    assertEqual(badGear1.ok, false, 'Self-loop gear rejected');
    assertEqual(badGear2.ok, false, 'Zero-tooth gear rejected');
    assertEqual(badShaft.ok, false, 'Self-loop shaft rejected');

    fwSys.propagate(gearSys, shaftSys, 0, true);
    assertAlmostEqual(fwSys.getFlywheel('B').currentRpm, 0, 0.01, 'Unconnected B stays 0');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
