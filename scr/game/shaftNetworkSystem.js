/**
 * Reconfigurable Shaft Network System.
 * Manages shaft junction connections and triggers immediate RPM recalculation
 * across dependent flywheels whenever connections change.
 */
export class ShaftNetworkSystem {
  constructor({ machineManager = null } = {}) {
    this.machineManager = machineManager;
    this.junctions = [];
  }

  loadJunctions(junctionDefs = [], machineManager = this.machineManager) {
    if (machineManager) {
      this.machineManager = machineManager;
    }
    this.junctions = junctionDefs.map((j) => ({
      id: j.id,
      shaftId: j.shaftId,
      label: j.label || j.id,
      connected: Boolean(j.connected),
      required: j.required !== undefined ? Boolean(j.required) : true,
    }));
    this._syncAllShafts();
  }

  getAllJunctions() {
    return this.junctions;
  }

  toggleJunction(junctionId) {
    const j = this.junctions.find((item) => item.id === junctionId);
    if (!j) {
      return { ok: false, reason: 'JUNCTION_NOT_FOUND' };
    }
    j.connected = !j.connected;
    this._syncAllShafts();
    return { ok: true, junction: j };
  }

  setJunctionConnected(junctionId, connected) {
    const j = this.junctions.find((item) => item.id === junctionId);
    if (!j) {
      return { ok: false, reason: 'JUNCTION_NOT_FOUND' };
    }
    j.connected = Boolean(connected);
    this._syncAllShafts();
    return { ok: true, junction: j };
  }

  areAllRequiredConnected() {
    return this.junctions.filter((j) => j.required).every((j) => j.connected);
  }

  _syncAllShafts() {
    if (!this.machineManager) {
      return;
    }
    for (const j of this.junctions) {
      this.machineManager.shaftSystem.setConnected(j.shaftId, j.connected);
    }
    // Recalculate dependent flywheel RPMs immediately after network change
    this.machineManager.flywheelSystem.propagate(
      this.machineManager.gearSystem,
      this.machineManager.shaftSystem,
      0,
      true
    );
  }
}
