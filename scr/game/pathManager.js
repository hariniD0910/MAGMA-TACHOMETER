/**
 * Manages the connected path graph between stations, pathfinding, and validation.
 */
export class PathManager {
  constructor() {
    this.adjacency = new Map();
    this.edges = [];
    this.blockedEdges = new Set();
    this.tempEdges = new Map();
    this.stationManager = null;
  }

  loadGraph(stationManager, edgeList = []) {
    this.stationManager = stationManager;
    this.adjacency.clear();
    this.edges = [];
    this.blockedEdges.clear();
    this.tempEdges.clear();

    for (const st of stationManager.getAllStations()) {
      this.adjacency.set(st.id, new Set());
    }

    for (const [a, b] of edgeList) {
      if (!this.adjacency.has(a) || !this.adjacency.has(b)) {
        continue;
      }
      this.adjacency.get(a).add(b);
      this.adjacency.get(b).add(a);
      this.edges.push([a, b]);
    }
  }

  _edgeKey(a, b) {
    return a < b ? `${a}<->${b}` : `${b}<->${a}`;
  }

  setEdgeBlocked(a, b, blocked) {
    const key = this._edgeKey(a, b);
    if (blocked) {
      this.blockedEdges.add(key);
    } else {
      this.blockedEdges.delete(key);
    }
  }

  isEdgeBlocked(a, b) {
    return this.blockedEdges.has(this._edgeKey(a, b));
  }

  setTemporaryEdge(a, b, enabled) {
    const key = this._edgeKey(a, b);
    if (enabled) {
      if (!this.adjacency.has(a) || !this.adjacency.has(b)) {
        return false;
      }
      this.tempEdges.set(key, [a, b]);
    } else {
      this.tempEdges.delete(key);
    }
    return true;
  }

  getNeighbors(stationId) {
    const set = this.adjacency.get(stationId);
    const result = [];
    if (set) {
      for (const n of set) {
        if (!this.isEdgeBlocked(stationId, n)) {
          result.push(n);
        }
      }
    }
    for (const [a, b] of this.tempEdges.values()) {
      if (a === stationId && !this.isEdgeBlocked(a, b) && !result.includes(b)) {
        result.push(b);
      } else if (b === stationId && !this.isEdgeBlocked(a, b) && !result.includes(a)) {
        result.push(a);
      }
    }
    return result;
  }

  hasDirectPath(fromId, toId) {
    const set = this.adjacency.get(fromId);
    return Boolean(set && set.has(toId));
  }

  /**
   * Finds the shortest connected path of station IDs from startId to targetId.
   * Returns null if targetId is disconnected or unreachable.
   */
  findPath(startId, targetId) {
    if (!this.adjacency.has(startId) || !this.adjacency.has(targetId)) {
      return null;
    }
    if (startId === targetId) {
      return [startId];
    }

    const queue = [[startId]];
    const visited = new Set([startId]);

    while (queue.length > 0) {
      const path = queue.shift();
      const current = path[path.length - 1];

      for (const nextId of this.getNeighbors(current)) {
        if (visited.has(nextId)) {
          continue;
        }
        const nextPath = [...path, nextId];
        if (nextId === targetId) {
          return nextPath;
        }
        visited.add(nextId);
        queue.push(nextPath);
      }
    }

    return null;
  }

  /**
   * Picks the connected neighbor whose visual isometric direction best matches
   * the requested screen-space direction vector (screenDirX, screenDirY).
   */
  findBestNeighborInScreenDir(fromId, screenDirX, screenDirY) {
    if (!this.stationManager) {
      return null;
    }
    const origin = this.stationManager.getStation(fromId);
    if (!origin) {
      return null;
    }

    let bestId = null;
    let bestDot = 0.25; // Require reasonable directional alignment

    for (const neighborId of this.getNeighbors(fromId)) {
      const n = this.stationManager.getStation(neighborId);
      if (!n) {
        continue;
      }
      const dwx = n.wx - origin.wx;
      const dwy = n.wy - origin.wy;

      // Project world delta into isometric screen-space direction
      const sx = dwx - dwy;
      const sy = (dwx + dwy) * 0.5;
      const len = Math.hypot(sx, sy);
      if (len === 0) {
        continue;
      }

      const dot = (sx / len) * screenDirX + (sy / len) * screenDirY;
      if (dot > bestDot) {
        bestDot = dot;
        bestId = neighborId;
      }
    }

    return bestId;
  }

  getRenderSegments() {
    if (!this.stationManager) {
      return [];
    }
    const segments = [];
    for (const [aId, bId] of this.edges) {
      const a = this.stationManager.getStation(aId);
      const b = this.stationManager.getStation(bId);
      if (a && b) {
        segments.push({
          from: { id: a.id, wx: a.wx, wy: a.wy },
          to: { id: b.id, wx: b.wx, wy: b.wy },
          blocked: this.isEdgeBlocked(aId, bId),
          temporary: false,
        });
      }
    }
    for (const [aId, bId] of this.tempEdges.values()) {
      const a = this.stationManager.getStation(aId);
      const b = this.stationManager.getStation(bId);
      if (a && b) {
        segments.push({
          from: { id: a.id, wx: a.wx, wy: a.wy },
          to: { id: b.id, wx: b.wx, wy: b.wy },
          blocked: this.isEdgeBlocked(aId, bId),
          temporary: true,
        });
      }
    }
    return segments;
  }
}
