/**
 * Basalt Crusting System.
 * Manages temporary basalt crusts created after vent eruptions:
 * - block_route: blocks a station path edge while crusted
 * - expose_passage: exposes a temporary basalt bridge edge while crusted
 * - toggle_connection: alters a shaft/gear connection state while crusted
 */
export class CrustSystem {
  constructor() {
    this.crusts = new Map();
  }

  clear() {
    this.crusts.clear();
  }

  applyCrust(vent, { pathManager = null, machineManager = null } = {}) {
    if (!vent || !vent.crustEffect) {
      return null;
    }

    const effect = vent.crustEffect;
    const record = {
      ventId: vent.id,
      effect,
      cracked: false,
      active: true,
    };

    if (effect.type === 'block_route' && pathManager && Array.isArray(effect.edge)) {
      pathManager.setEdgeBlocked(effect.edge[0], effect.edge[1], true);
    } else if (effect.type === 'expose_passage' && pathManager && Array.isArray(effect.edge)) {
      pathManager.setTemporaryEdge(effect.edge[0], effect.edge[1], true);
    } else if (effect.type === 'toggle_connection' && machineManager) {
      if (effect.shaftId) {
        machineManager.shaftSystem.setConnected(effect.shaftId, Boolean(effect.connected));
      }
      if (effect.gearId) {
        machineManager.gearSystem.setConnected(effect.gearId, Boolean(effect.connected));
      }
    }

    this.crusts.set(vent.id, record);
    return record;
  }

  setCracked(ventId, cracked) {
    const record = this.crusts.get(ventId);
    if (!record) {
      return false;
    }
    record.cracked = Boolean(cracked);
    return true;
  }

  removeCrust(vent, { pathManager = null, machineManager = null } = {}) {
    if (!vent) {
      return;
    }
    const record = this.crusts.get(vent.id);
    if (!record) {
      return;
    }

    const effect = record.effect;
    if (effect.type === 'block_route' && pathManager && Array.isArray(effect.edge)) {
      pathManager.setEdgeBlocked(effect.edge[0], effect.edge[1], false);
    } else if (effect.type === 'expose_passage' && pathManager && Array.isArray(effect.edge)) {
      pathManager.setTemporaryEdge(effect.edge[0], effect.edge[1], false);
    } else if (effect.type === 'toggle_connection' && machineManager) {
      if (effect.shaftId) {
        machineManager.shaftSystem.setConnected(effect.shaftId, !effect.connected);
      }
      if (effect.gearId) {
        machineManager.gearSystem.setConnected(effect.gearId, !effect.connected);
      }
    }

    this.crusts.delete(vent.id);
  }

  getCrust(ventId) {
    return this.crusts.get(ventId) || null;
  }

  getAllCrusts() {
    return Array.from(this.crusts.values());
  }
}
