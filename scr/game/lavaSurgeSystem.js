/**
 * Deterministic Lava Surge System for Ashen Rift Valley.
 * Cycle: DORMANT -> WARNING -> SURGE (passage unsafe) -> COOLING -> DORMANT (passage reopens).
 */
export const SURGE_STATES = Object.freeze({
  DORMANT: 'DORMANT',
  WARNING: 'WARNING',
  SURGE: 'SURGE',
  COOLING: 'COOLING',
});

export const SURGE_STATE_ORDER = Object.freeze([
  SURGE_STATES.DORMANT,
  SURGE_STATES.WARNING,
  SURGE_STATES.SURGE,
  SURGE_STATES.COOLING,
]);

export const DEFAULT_SURGE_DURATIONS = Object.freeze({
  DORMANT: 3.5,
  WARNING: 2.5,
  SURGE: 3.0,
  COOLING: 2.5,
});

export class LavaSurgeSystem {
  constructor({
    durations = DEFAULT_SURGE_DURATIONS,
    hazardManager = null,
    pathManager = null,
  } = {}) {
    this.durations = { ...DEFAULT_SURGE_DURATIONS, ...durations };
    this.hazardManager = hazardManager;
    this.pathManager = pathManager;
    this.surges = [];
    this.paused = false;
  }

  clear() {
    this.surges = [];
    this.paused = false;
  }

  loadSurges(surgeDefs = []) {
    this.clear();
    for (let i = 0; i < surgeDefs.length; i += 1) {
      const def = surgeDefs[i];
      const initialState = SURGE_STATE_ORDER.includes(def.initialState)
        ? def.initialState
        : SURGE_STATES.DORMANT;

      const surge = {
        id: def.id,
        label: def.label || def.id,
        wx: def.wx,
        wy: def.wy,
        affectedEdges: def.affectedEdges || [],
        affectedStationId: def.affectedStationId || null,
        state: initialState,
        stateTimer: i * 1.5, // Staggered deterministic offset
        stateDuration: this.durations[initialState] ?? 3.0,
        passageBlocked: false,
      };
      this.surges.push(surge);
      this._applyStateEffects(surge);
    }
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
  }

  getAllSurges() {
    return this.surges;
  }

  update(dt) {
    if (this.paused || dt <= 0) {
      return;
    }

    for (const surge of this.surges) {
      let remaining = dt;
      while (remaining > 0) {
        const left = Math.max(0, surge.stateDuration - surge.stateTimer);
        if (remaining < left) {
          surge.stateTimer += remaining;
          remaining = 0;
        } else {
          remaining -= left;
          const idx = SURGE_STATE_ORDER.indexOf(surge.state);
          const nextState = SURGE_STATE_ORDER[(idx + 1) % SURGE_STATE_ORDER.length];
          this._enterState(surge, nextState);
        }
      }
    }
  }

  _enterState(surge, nextState) {
    surge.state = nextState;
    surge.stateTimer = 0;
    surge.stateDuration = this.durations[nextState] ?? 2.5;
    this._applyStateEffects(surge);
  }

  _applyStateEffects(surge) {
    if (surge.state === SURGE_STATES.DORMANT) {
      surge.passageBlocked = false;
      this._setEdgesBlocked(surge.affectedEdges, false);
      if (this.hazardManager) {
        this.hazardManager.deactivateHazard(surge.id);
        this.hazardManager.clearWarning(surge.id);
      }
    } else if (surge.state === SURGE_STATES.WARNING) {
      surge.passageBlocked = false;
      if (this.hazardManager) {
        this.hazardManager.issueWarning({
          id: surge.id,
          stationId: surge.affectedStationId,
          message: `LAVA SURGE WARNING: ${surge.label} imminent!`,
        });
      }
    } else if (surge.state === SURGE_STATES.SURGE) {
      surge.passageBlocked = true;
      this._setEdgesBlocked(surge.affectedEdges, true);
      if (this.hazardManager) {
        this.hazardManager.activateHazard({
          id: surge.id,
          stationId: surge.affectedStationId,
          message: `LAVA SURGE: ${surge.label} passage temporarily unsafe!`,
        });
      }
    } else if (surge.state === SURGE_STATES.COOLING) {
      surge.passageBlocked = true;
      this._setEdgesBlocked(surge.affectedEdges, true);
      if (this.hazardManager) {
        this.hazardManager.deactivateHazard(surge.id);
        this.hazardManager.issueWarning({
          id: surge.id,
          stationId: surge.affectedStationId,
          message: `LAVA COOLING: ${surge.label} reopening soon...`,
        });
      }
    }
  }

  _setEdgesBlocked(edges, blocked) {
    if (!this.pathManager) {
      return;
    }
    for (const [a, b] of edges) {
      this.pathManager.setEdgeBlocked(a, b, blocked);
    }
  }
}
