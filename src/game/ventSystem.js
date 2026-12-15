/**
 * Deterministic 7-State Basalt Vent Lifecycle System.
 * States:
 * 1. DORMANT
 * 2. PRESSURE_BUILDING
 * 3. WARNING
 * 4. ERUPTION
 * 5. BASALT_CRUSTING
 * 6. FRACTURE
 * 7. REACTIVATION
 */

export const VENT_STATES = Object.freeze({
  DORMANT: 'DORMANT',
  PRESSURE_BUILDING: 'PRESSURE_BUILDING',
  WARNING: 'WARNING',
  ERUPTION: 'ERUPTION',
  BASALT_CRUSTING: 'BASALT_CRUSTING',
  FRACTURE: 'FRACTURE',
  REACTIVATION: 'REACTIVATION',
});

export const VENT_STATE_ORDER = Object.freeze([
  VENT_STATES.DORMANT,
  VENT_STATES.PRESSURE_BUILDING,
  VENT_STATES.WARNING,
  VENT_STATES.ERUPTION,
  VENT_STATES.BASALT_CRUSTING,
  VENT_STATES.FRACTURE,
  VENT_STATES.REACTIVATION,
]);

export const DEFAULT_VENT_DURATIONS = Object.freeze({
  DORMANT: 4.0,
  PRESSURE_BUILDING: 3.5,
  WARNING: 2.5,
  ERUPTION: 3.0,
  BASALT_CRUSTING: 5.0,
  FRACTURE: 2.5,
  REACTIVATION: 1.0,
});

export class VentSystem {
  constructor({
    durations = DEFAULT_VENT_DURATIONS,
    hazardManager = null,
    crustSystem = null,
    pathManager = null,
    machineManager = null,
  } = {}) {
    this.durations = { ...DEFAULT_VENT_DURATIONS, ...durations };
    this.hazardManager = hazardManager;
    this.crustSystem = crustSystem;
    this.pathManager = pathManager;
    this.machineManager = machineManager;

    this.vents = new Map();
    this.orderedVents = [];
    this.paused = false;
  }

  clear() {
    this.vents.clear();
    this.orderedVents = [];
    this.paused = false;
  }

  loadVents(ventDefs = []) {
    this.clear();
    if (this.hazardManager) {
      this.hazardManager.clear();
    }
    if (this.crustSystem) {
      this.crustSystem.clear();
    }

    for (const def of ventDefs) {
      const initialState = VENT_STATE_ORDER.includes(def.initialState)
        ? def.initialState
        : VENT_STATES.DORMANT;

      const vent = {
        id: def.id,
        label: def.label || def.id,
        wx: def.wx,
        wy: def.wy,
        affectedStationId: def.affectedStationId || null,
        affectedEdge: def.affectedEdge || null,
        crustEffect: def.crustEffect || null,
        state: initialState,
        stateTimer: 0,
        stateDuration: this.durations[initialState] ?? 1.0,
        pressure: 0,
        cycleCount: 0,
      };

      this.vents.set(vent.id, vent);
      this.orderedVents.push(vent);
      this._enterState(vent, initialState);
    }
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
  }

  isPaused() {
    return this.paused;
  }

  getVent(id) {
    return this.vents.get(id) || null;
  }

  getAllVents() {
    return this.orderedVents;
  }

  update(dt) {
    if (this.paused || dt <= 0) {
      return;
    }

    for (const vent of this.orderedVents) {
      let remaining = dt;

      while (remaining > 0) {
        const timeLeft = Math.max(0, vent.stateDuration - vent.stateTimer);
        if (remaining < timeLeft) {
          vent.stateTimer += remaining;
          remaining = 0;
        } else {
          remaining -= timeLeft;
          const nextState = this._getNextState(vent.state);
          this._enterState(vent, nextState);
        }
      }

      this._updateContinuousState(vent);
    }
  }

  _getNextState(currentState) {
    const idx = VENT_STATE_ORDER.indexOf(currentState);
    if (idx === -1) {
      return VENT_STATES.DORMANT;
    }
    return VENT_STATE_ORDER[(idx + 1) % VENT_STATE_ORDER.length];
  }

  _enterState(vent, nextState) {
    // Exit cleanup for previous state
    if (vent.state === VENT_STATES.ERUPTION) {
      if (this.hazardManager) {
        this.hazardManager.deactivateHazard(vent.id);
        this.hazardManager.clearWarning(vent.id);
      }
      if (this.pathManager && Array.isArray(vent.affectedEdge)) {
        this.pathManager.setEdgeBlocked(vent.affectedEdge[0], vent.affectedEdge[1], false);
      }
    } else if (vent.state === VENT_STATES.FRACTURE) {
      if (this.crustSystem) {
        this.crustSystem.removeCrust(vent, {
          pathManager: this.pathManager,
          machineManager: this.machineManager,
        });
      }
      if (this.hazardManager) {
        this.hazardManager.clearWarning(`${vent.id}-fracture`);
      }
    }

    vent.state = nextState;
    vent.stateTimer = 0;
    vent.stateDuration = this.durations[nextState] ?? 1.0;

    switch (nextState) {
      case VENT_STATES.DORMANT:
        vent.pressure = 0;
        break;

      case VENT_STATES.PRESSURE_BUILDING:
        vent.pressure = 0;
        break;

      case VENT_STATES.WARNING:
        vent.pressure = 1;
        if (this.hazardManager) {
          this.hazardManager.issueWarning({
            id: vent.id,
            stationId: vent.affectedStationId,
            edge: vent.affectedEdge,
            message: `WARNING: ${vent.label} eruption in ${vent.stateDuration.toFixed(1)}s`,
          });
        }
        break;

      case VENT_STATES.ERUPTION:
        vent.pressure = 1;
        if (this.hazardManager) {
          this.hazardManager.activateHazard({
            id: vent.id,
            stationId: vent.affectedStationId,
            edge: vent.affectedEdge,
            message: `ERUPTION: ${vent.label} active — route/station unsafe!`,
          });
        }
        if (this.pathManager && Array.isArray(vent.affectedEdge)) {
          this.pathManager.setEdgeBlocked(vent.affectedEdge[0], vent.affectedEdge[1], true);
        }
        break;

      case VENT_STATES.BASALT_CRUSTING:
        vent.pressure = 0.25;
        if (this.crustSystem) {
          this.crustSystem.applyCrust(vent, {
            pathManager: this.pathManager,
            machineManager: this.machineManager,
          });
        }
        break;

      case VENT_STATES.FRACTURE:
        vent.pressure = 0.4;
        if (this.crustSystem) {
          this.crustSystem.setCracked(vent.id, true);
        }
        if (this.hazardManager) {
          this.hazardManager.issueWarning({
            id: `${vent.id}-fracture`,
            stationId: vent.affectedStationId,
            edge: vent.affectedEdge,
            message: `FRACTURE WARNING: ${vent.label} crust cracking!`,
          });
        }
        break;

      case VENT_STATES.REACTIVATION:
        vent.pressure = 0.1;
        vent.cycleCount += 1;
        break;

      default:
        break;
    }
  }

  _updateContinuousState(vent) {
    const progress =
      vent.stateDuration > 0 ? Math.min(1, vent.stateTimer / vent.stateDuration) : 1;

    if (vent.state === VENT_STATES.PRESSURE_BUILDING) {
      vent.pressure = progress;
    } else if (vent.state === VENT_STATES.REACTIVATION) {
      vent.pressure = Math.max(0, 0.1 * (1 - progress));
    }
  }
}
