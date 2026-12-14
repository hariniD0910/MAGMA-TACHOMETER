/**
 * Gear Routing System for Level 3: Obsidian Clockwork Empire.
 * Manages selectable gear connections, tooth ratios, and network validation.
 */
export const ROUTE_A_PRESETS = Object.freeze([
  Object.freeze({ id: 'a-1to1', label: '1:1 (20T:20T)', driverTeeth: 20, drivenTeeth: 20, connected: true }),
  Object.freeze({ id: 'a-3to2', label: '3:2 (24T:16T)', driverTeeth: 24, drivenTeeth: 16, connected: true }),
  Object.freeze({ id: 'a-2to1', label: '2:1 Overdrive (30T:15T)', driverTeeth: 30, drivenTeeth: 15, connected: true }),
  Object.freeze({ id: 'a-off', label: 'Disconnected', driverTeeth: 20, drivenTeeth: 20, connected: false }),
]);

export const ROUTE_B_PRESETS = Object.freeze([
  Object.freeze({ id: 'b-2to3', label: '2:3 (16T:24T)', driverTeeth: 16, drivenTeeth: 24, connected: true }),
  Object.freeze({ id: 'b-1to1', label: '1:1 (20T:20T)', driverTeeth: 20, drivenTeeth: 20, connected: true }),
  Object.freeze({ id: 'b-3to2', label: '3:2 (24T:16T)', driverTeeth: 24, drivenTeeth: 16, connected: true }),
  Object.freeze({ id: 'b-off', label: 'Disconnected', driverTeeth: 20, drivenTeeth: 20, connected: false }),
]);

export class GearRoutingSystem {
  constructor() {
    this.routeAIndex = 0; // Default 1:1 (20T:20T)
    this.routeBIndex = 3; // Default Disconnected so player must route it!
  }

  reset() {
    this.routeAIndex = 0;
    this.routeBIndex = 3;
  }

  getRouteAPreset() {
    return ROUTE_A_PRESETS[this.routeAIndex];
  }

  getRouteBPreset() {
    return ROUTE_B_PRESETS[this.routeBIndex];
  }

  cycleRouteA(gearSystem) {
    this.routeAIndex = (this.routeAIndex + 1) % ROUTE_A_PRESETS.length;
    this.applyToGearSystem(gearSystem);
    return this.getRouteAPreset();
  }

  cycleRouteB(gearSystem) {
    this.routeBIndex = (this.routeBIndex + 1) % ROUTE_B_PRESETS.length;
    this.applyToGearSystem(gearSystem);
    return this.getRouteBPreset();
  }

  setRouteAPreset(index, gearSystem) {
    this.routeAIndex = ((index % ROUTE_A_PRESETS.length) + ROUTE_A_PRESETS.length) % ROUTE_A_PRESETS.length;
    this.applyToGearSystem(gearSystem);
  }

  setRouteBPreset(index, gearSystem) {
    this.routeBIndex = ((index % ROUTE_B_PRESETS.length) + ROUTE_B_PRESETS.length) % ROUTE_B_PRESETS.length;
    this.applyToGearSystem(gearSystem);
  }

  applyToGearSystem(gearSystem) {
    if (!gearSystem) {
      return;
    }
    const presetA = this.getRouteAPreset();
    const presetB = this.getRouteBPreset();

    const connA = gearSystem.getConnection('gr-l3-route-a');
    if (connA) {
      connA.driverTeeth = presetA.driverTeeth;
      connA.drivenTeeth = presetA.drivenTeeth;
      connA.gearRatio = presetA.driverTeeth / presetA.drivenTeeth;
      connA.connected = presetA.connected;
    }

    const connB = gearSystem.getConnection('gr-l3-route-b');
    if (connB) {
      connB.driverTeeth = presetB.driverTeeth;
      connB.drivenTeeth = presetB.drivenTeeth;
      connB.gearRatio = presetB.driverTeeth / presetB.drivenTeeth;
      connB.connected = presetB.connected;
    }
  }

  /**
   * Validates that all 3 flywheels are connected, within 400-800 RPM,
   * and follow proper alternating external gear rotational directions (+1, -1, +1).
   */
  validateNetwork(flywheelSystem, gearSystem, rpmConfig) {
    const connA = gearSystem.getConnection('gr-l3-route-a');
    const connB = gearSystem.getConnection('gr-l3-route-b');
    const fw1 = flywheelSystem.getFlywheel('l3-fw-1');
    const fw2 = flywheelSystem.getFlywheel('l3-fw-2');
    const fw3 = flywheelSystem.getFlywheel('l3-fw-3');

    if (!connA?.connected || !connB?.connected) {
      return { valid: false, reason: 'Gear route incomplete — connect Route A and Route B at ROUTER.' };
    }
    if (!fw1 || !fw2 || !fw3) {
      return { valid: false, reason: 'Missing flywheel nodes.' };
    }

    for (const [label, fw] of [
      ['West FW', fw1],
      ['North FW', fw2],
      ['East FW', fw3],
    ]) {
      if (fw.currentRpm < rpmConfig.NORMAL_MIN) {
        return { valid: false, reason: `${label} below target (${Math.round(fw.currentRpm)} < ${rpmConfig.NORMAL_MIN} RPM).` };
      }
      if (fw.currentRpm > rpmConfig.NORMAL_MAX) {
        return { valid: false, reason: `${label} overspeed (${Math.round(fw.currentRpm)} > ${rpmConfig.NORMAL_MAX} RPM) — adjust gear ratio.` };
      }
    }

    if (fw2.direction !== -fw1.direction || fw3.direction !== -fw2.direction) {
      return { valid: false, reason: 'Rotational direction mismatch across external gear train.' };
    }

    return { valid: true, reason: 'Clockwork gear network valid & balanced.' };
  }
}
