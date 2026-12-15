/**
 * External Gear Pair System.
 * Driven RPM = Driver RPM * Driver teeth / Driven teeth.
 * External gear pairs invert rotational direction (-driverDirection).
 * Disconnected or invalid gear pairs do not affect other machines.
 */
export class GearSystem {
  constructor() {
    this.connections = new Map();
    this.orderedConnections = [];
  }

  clear() {
    this.connections.clear();
    this.orderedConnections = [];
  }

  addGearConnection({
    id,
    driverGear,
    drivenGear,
    driverTeeth,
    drivenTeeth,
    connected = true,
  }) {
    if (
      !id ||
      !driverGear ||
      !drivenGear ||
      driverGear === drivenGear ||
      typeof driverTeeth !== 'number' ||
      typeof drivenTeeth !== 'number' ||
      driverTeeth <= 0 ||
      drivenTeeth <= 0
    ) {
      return { ok: false, reason: 'INVALID_GEAR_CONNECTION' };
    }

    const gearRatio = driverTeeth / drivenTeeth;
    const connection = {
      id,
      driverGear,
      drivenGear,
      driverTeeth,
      drivenTeeth,
      gearRatio,
      connected: Boolean(connected),
    };

    this.connections.set(id, connection);
    this.orderedConnections.push(connection);
    return { ok: true, connection };
  }

  setConnected(connectionId, connected) {
    const conn = this.connections.get(connectionId);
    if (!conn) {
      return false;
    }
    conn.connected = Boolean(connected);
    return true;
  }

  getConnection(connectionId) {
    return this.connections.get(connectionId) || null;
  }

  getAllConnections() {
    return this.orderedConnections;
  }

  /**
   * Computes driven RPM and inverted direction for an external gear pair.
   */
  computeExternalPairOutput(driverRpm, driverDirection, connection) {
    if (!connection || !connection.connected || connection.drivenTeeth <= 0) {
      return null;
    }
    return {
      rpm: driverRpm * (connection.driverTeeth / connection.drivenTeeth),
      direction: driverDirection >= 0 ? -1 : 1,
    };
  }

  getOutgoingConnections(flywheelId) {
    return this.orderedConnections.filter(
      (c) => c.connected && c.driverGear === flywheelId
    );
  }
}
