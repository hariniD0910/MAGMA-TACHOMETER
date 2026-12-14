/**
 * Moving Mechanical Bridge System.
 * Moves bridges between predefined station-pair alignments over moveDuration,
 * updating PathManager temporary edges so stations become accessible only when aligned.
 */
export class MovingBridgeSystem {
  constructor({ pathManager = null, moveDuration = 0.8 } = {}) {
    this.pathManager = pathManager;
    this.moveDuration = moveDuration;
    this.bridges = [];
  }

  clear() {
    if (this.pathManager) {
      for (const b of this.bridges) {
        for (const pos of b.positions) {
          this.pathManager.setTemporaryEdge(pos.edge[0], pos.edge[1], false);
        }
      }
    }
    this.bridges = [];
  }

  loadBridges(bridgeDefs = [], pathManager = this.pathManager) {
    if (pathManager) {
      this.pathManager = pathManager;
    }
    this.clear();

    for (const def of bridgeDefs) {
      const idx = Number.isInteger(def.initialPositionIndex) ? def.initialPositionIndex : 0;
      const bridge = {
        id: def.id,
        label: def.label || def.id,
        controlStationId: def.controlStationId,
        positions: def.positions || [],
        activePositionIndex: idx,
        targetPositionIndex: idx,
        moving: false,
        moveTimer: 0,
        moveDuration: def.moveDuration || this.moveDuration,
      };
      this.bridges.push(bridge);
      this._syncBridgeEdges(bridge);
    }
  }

  getBridge(id) {
    return this.bridges.find((b) => b.id === id) || null;
  }

  getAllBridges() {
    return this.bridges;
  }

  cycleBridge(bridgeId, immediate = false) {
    const bridge = this.getBridge(bridgeId);
    if (!bridge || bridge.positions.length === 0) {
      return { ok: false, reason: 'BRIDGE_NOT_FOUND' };
    }
    const nextIdx = (bridge.targetPositionIndex + 1) % bridge.positions.length;
    return this.setBridgePosition(bridgeId, nextIdx, immediate);
  }

  setBridgePosition(bridgeId, positionIndex, immediate = false) {
    const bridge = this.getBridge(bridgeId);
    if (!bridge || positionIndex < 0 || positionIndex >= bridge.positions.length) {
      return { ok: false, reason: 'INVALID_BRIDGE_POSITION' };
    }

    bridge.targetPositionIndex = positionIndex;
    if (immediate) {
      bridge.activePositionIndex = positionIndex;
      bridge.moving = false;
      bridge.moveTimer = 0;
      this._syncBridgeEdges(bridge);
    } else {
      bridge.moving = true;
      bridge.moveTimer = 0;
      this._clearBridgeEdges(bridge);
    }

    return { ok: true, bridge };
  }

  update(dt) {
    if (dt <= 0) {
      return;
    }
    for (const bridge of this.bridges) {
      if (!bridge.moving) {
        continue;
      }
      bridge.moveTimer += dt;
      if (bridge.moveTimer >= bridge.moveDuration) {
        bridge.moving = false;
        bridge.moveTimer = 0;
        bridge.activePositionIndex = bridge.targetPositionIndex;
        this._syncBridgeEdges(bridge);
      }
    }
  }

  _clearBridgeEdges(bridge) {
    if (!this.pathManager) {
      return;
    }
    for (const pos of bridge.positions) {
      this.pathManager.setTemporaryEdge(pos.edge[0], pos.edge[1], false);
    }
  }

  _syncBridgeEdges(bridge) {
    if (!this.pathManager) {
      return;
    }
    this._clearBridgeEdges(bridge);
    if (!bridge.moving) {
      const activePos = bridge.positions[bridge.activePositionIndex];
      if (activePos) {
        this.pathManager.setTemporaryEdge(activePos.edge[0], activePos.edge[1], true);
      }
    }
  }
}
