/**
 * Station-based player controller.
 * Moves strictly along predefined station paths in 2D world coordinates (wx, wy).
 */
export const PLAYER_STATE = Object.freeze({
  IDLE: 'IDLE',
  MOVING: 'MOVING',
});

export class PlayerController {
  constructor({ stationManager, pathManager, moveSpeed = 2.6 }) {
    this.stationManager = stationManager;
    this.pathManager = pathManager;
    this.moveSpeed = moveSpeed;

    this.wx = 0;
    this.wy = 0;
    this.state = PLAYER_STATE.IDLE;
    this.currentStationId = null;
    this.targetStationId = null;
    this.nextHopId = null;
    this.pathQueue = [];
    this.lastStatus = 'Stopped at station';
  }

  placeAtStation(stationId) {
    const station = this.stationManager.getStation(stationId);
    if (!station) {
      return false;
    }

    this.wx = station.wx;
    this.wy = station.wy;
    this.state = PLAYER_STATE.IDLE;
    this.currentStationId = station.id;
    this.targetStationId = null;
    this.nextHopId = null;
    this.pathQueue = [];
    this.lastStatus = `Stopped at ${station.label}`;
    this.stationManager.setActiveStation(station.id);
    return true;
  }

  moveToStation(targetId) {
    const target = this.stationManager.getStation(targetId);
    if (!target) {
      this.lastStatus = 'Invalid station selected';
      return { ok: false, reason: 'UNKNOWN_STATION' };
    }

    const originId = this.state === PLAYER_STATE.MOVING && this.nextHopId
      ? this.nextHopId
      : this.currentStationId;

    if (targetId === originId && this.state === PLAYER_STATE.IDLE) {
      this.lastStatus = `Already at ${target.label}`;
      return { ok: false, reason: 'ALREADY_AT_STATION' };
    }

    const fullPath = this.pathManager.findPath(originId, targetId);
    if (!fullPath) {
      this.lastStatus = `Invalid path: ${target.label} is disconnected`;
      return { ok: false, reason: 'DISCONNECTED_STATION' };
    }

    // If currently moving toward nextHopId, keep nextHopId as first hop then follow remaining path
    if (this.state === PLAYER_STATE.MOVING && this.nextHopId) {
      this.pathQueue = fullPath.slice(1);
    } else {
      this.pathQueue = fullPath.slice(1);
      this.nextHopId = this.pathQueue.shift() || null;
      if (!this.nextHopId) {
        return { ok: false, reason: 'ALREADY_AT_STATION' };
      }
      this.state = PLAYER_STATE.MOVING;
      this.stationManager.setActiveStation(null);
    }

    this.targetStationId = targetId;
    this.lastStatus = `Moving to ${target.label}`;
    return { ok: true, path: fullPath };
  }

  moveInScreenDirection(screenDirX, screenDirY) {
    if (this.state === PLAYER_STATE.MOVING) {
      return { ok: false, reason: 'ALREADY_MOVING' };
    }
    const neighborId = this.pathManager.findBestNeighborInScreenDir(
      this.currentStationId,
      screenDirX,
      screenDirY
    );
    if (!neighborId) {
      this.lastStatus = 'No connected path in that direction';
      return { ok: false, reason: 'NO_PATH_IN_DIRECTION' };
    }
    return this.moveToStation(neighborId);
  }

  update(dt) {
    if (this.state !== PLAYER_STATE.MOVING || !this.nextHopId) {
      return;
    }

    let remainingStep = this.moveSpeed * dt;

    while (remainingStep > 0 && this.nextHopId) {
      const hopStation = this.stationManager.getStation(this.nextHopId);
      if (!hopStation) {
        this.state = PLAYER_STATE.IDLE;
        this.nextHopId = null;
        this.targetStationId = null;
        this.pathQueue = [];
        return;
      }

      const dx = hopStation.wx - this.wx;
      const dy = hopStation.wy - this.wy;
      const dist = Math.hypot(dx, dy);

      if (dist <= remainingStep) {
        // Exact arrival at hopStation
        this.wx = hopStation.wx;
        this.wy = hopStation.wy;
        this.currentStationId = hopStation.id;
        remainingStep -= dist;

        if (this.pathQueue.length > 0) {
          this.nextHopId = this.pathQueue.shift();
        } else {
          // Arrived at final destination
          this.state = PLAYER_STATE.IDLE;
          this.nextHopId = null;
          this.targetStationId = null;
          this.lastStatus = `Stopped at ${hopStation.label}`;
          this.stationManager.setActiveStation(hopStation.id);
          return;
        }
      } else {
        const invDist = 1 / dist;
        this.wx += dx * invDist * remainingStep;
        this.wy += dy * invDist * remainingStep;
        remainingStep = 0;
      }
    }
  }

  getWorldPosition() {
    return { wx: this.wx, wy: this.wy };
  }

  getSnapshot() {
    return {
      wx: this.wx,
      wy: this.wy,
      state: this.state,
      stationId: this.currentStationId,
      targetStationId: this.targetStationId,
      nextHopId: this.nextHopId,
    };
  }
}
