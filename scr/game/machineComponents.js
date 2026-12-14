/**
 * Reusable mechanical machine components and state factory.
 * All controls mutate actual machine state; complete RPM physics is deferred to Phase 6.
 */

export const MACHINE_STATUS = Object.freeze({
  OFFLINE: 'OFFLINE',
  STANDBY: 'STANDBY',
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
});

export const COMPONENT_TYPES = Object.freeze({
  TACHOMETER: 'tachometer',
  FLYWHEEL: 'flywheel',
  SHAFT: 'shaft',
  GEARS: 'gears',
  LEVER: 'lever',
});

export function createMachineInstance(def) {
  const active = Boolean(def.initialActive);
  const leverPosition = typeof def.initialLever === 'number' ? def.initialLever : 1; // 1..3
  const gearRatio = typeof def.initialGear === 'number' ? def.initialGear : 1; // 1..3

  const machine = {
    id: def.id,
    stationId: def.stationId,
    name: def.name,
    kind: def.kind || 'flywheel',
    wx: def.wx,
    wy: def.wy,
    locked: Boolean(def.locked),
    active,
    leverPosition,
    gearRatio,
    components: def.components || [
      COMPONENT_TYPES.TACHOMETER,
      COMPONENT_TYPES.FLYWHEEL,
      COMPONENT_TYPES.SHAFT,
      COMPONENT_TYPES.GEARS,
      COMPONENT_TYPES.LEVER,
    ],
    shaftAngle: 0,
    flywheelAngle: 0,
    rpmPreview: 0,
    status: MACHINE_STATUS.OFFLINE,
  };

  syncMachineDerivedState(machine);
  return machine;
}

export function syncMachineDerivedState(machine) {
  if (machine.locked) {
    machine.active = false;
    machine.status = MACHINE_STATUS.LOCKED;
    machine.rpmPreview = 0;
    return;
  }

  if (machine.active) {
    machine.status = MACHINE_STATUS.ACTIVE;
    // Preview readout only; full coupled RPM physics is implemented in Phase 6.
    machine.rpmPreview = machine.leverPosition * machine.gearRatio * 400;
  } else {
    machine.status = machine.leverPosition > 1 ? MACHINE_STATUS.STANDBY : MACHINE_STATUS.OFFLINE;
    machine.rpmPreview = 0;
  }
}
