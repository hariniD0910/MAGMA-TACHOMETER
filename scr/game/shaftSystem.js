/**
 * Shaft Coupling System.
 * Transmits RPM and rotational direction (same direction) between two coupled flywheels
 * when connected === true. Disconnected or invalid shafts do not propagate.
 */
export class ShaftSystem {
  constructor() {
    this.shafts = new Map();
    this.orderedShafts = [];
  }

  clear() {
    this.shafts.clear();
    this.orderedShafts = [];
  }

  addShaft({ id, flywheelAId, flywheelBId, connected = true }) {
    if (!id || !flywheelAId || !flywheelBId || flywheelAId === flywheelBId) {
      return { ok: false, reason: 'INVALID_SHAFT_DEFINITION' };
    }

    const shaft = {
      id,
      flywheelAId,
      flywheelBId,
      connected: Boolean(connected),
      rpm: 0,
      direction: 1,
    };

    this.shafts.set(id, shaft);
    this.orderedShafts.push(shaft);
    return { ok: true, shaft };
  }

  setConnected(shaftId, connected) {
    const shaft = this.shafts.get(shaftId);
    if (!shaft) {
      return false;
    }
    shaft.connected = Boolean(connected);
    if (!shaft.connected) {
      shaft.rpm = 0;
    }
    return true;
  }

  getShaft(shaftId) {
    return this.shafts.get(shaftId) || null;
  }

  getAllShafts() {
    return this.orderedShafts;
  }

  getConnectedNeighbors(flywheelId) {
    const neighbors = [];
    for (const s of this.orderedShafts) {
      if (!s.connected) {
        continue;
      }
      if (s.flywheelAId === flywheelId) {
        neighbors.push({ shaft: s, targetFlywheelId: s.flywheelBId });
      } else if (s.flywheelBId === flywheelId) {
        neighbors.push({ shaft: s, targetFlywheelId: s.flywheelAId });
      }
    }
    return neighbors;
  }
}
