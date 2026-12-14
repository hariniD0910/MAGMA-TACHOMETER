import { VentSystem, VENT_STATES, VENT_STATE_ORDER } from '../src/game/ventSystem.js';
import { HazardManager } from '../src/game/hazardManager.js';
import { CrustSystem } from '../src/game/crustSystem.js';
import { StationManager } from '../src/game/stationManager.js';
import { PathManager } from '../src/game/pathManager.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runBasaltVentTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  const durations = {
    DORMANT: 1.0,
    PRESSURE_BUILDING: 1.0,
    WARNING: 1.0,
    ERUPTION: 1.0,
    BASALT_CRUSTING: 1.0,
    FRACTURE: 1.0,
    REACTIVATION: 1.0,
  };

  function setupSystem(crustEffect = { type: 'block_route', edge: ['A', 'B'] }) {
    const stationManager = new StationManager();
    stationManager.loadStations([
      { id: 'A', label: 'A', wx: 0, wy: 0 },
      { id: 'B', label: 'B', wx: 2, wy: 0 },
      { id: 'C', label: 'C', wx: 4, wy: 0 },
    ]);
    const pathManager = new PathManager();
    pathManager.loadGraph(stationManager, [
      ['A', 'B'],
      ['B', 'C'],
    ]);

    const hazardManager = new HazardManager();
    const crustSystem = new CrustSystem();
    const ventSystem = new VentSystem({
      durations,
      hazardManager,
      crustSystem,
      pathManager,
    });

    ventSystem.loadVents([
      {
        id: 'v1',
        label: 'Test Vent',
        wx: 1,
        wy: 0,
        affectedStationId: 'B',
        affectedEdge: ['A', 'B'],
        crustEffect,
        initialState: VENT_STATES.DORMANT,
      },
    ]);

    return { ventSystem, hazardManager, crustSystem, pathManager };
  }

  // 1. All 7 states & deterministic transitions
  test('Vent cycles deterministically through all 7 states and reactivates', () => {
    const { ventSystem } = setupSystem();
    const vent = ventSystem.getVent('v1');

    for (let i = 0; i < VENT_STATE_ORDER.length; i += 1) {
      assertEqual(vent.state, VENT_STATE_ORDER[i], `State index ${i}`);
      ventSystem.update(1.0);
    }

    assertEqual(vent.state, VENT_STATES.DORMANT, 'Returned to DORMANT after full cycle');
    assertEqual(vent.cycleCount, 1, 'Cycle count incremented');
  });

  // 2. Warning before Eruption & Hazard Activation
  test('Hazard cannot activate without warning; Warning precedes Eruption', () => {
    const hm = new HazardManager();
    const unwarned = hm.activateHazard({ id: 'h-unwarned', stationId: 'B' });
    assertEqual(unwarned.ok, false, 'Unwarned hazard blocked');

    const { ventSystem, hazardManager } = setupSystem();
    const vent = ventSystem.getVent('v1');

    ventSystem.update(2.0); // DORMANT -> PRESSURE_BUILDING -> WARNING
    assertEqual(vent.state, VENT_STATES.WARNING, 'In WARNING state');
    assertEqual(hazardManager.getWarnings().length, 1, 'Warning issued');
    assertEqual(hazardManager.getActiveHazardCount(), 0, 'No active hazard during warning');

    ventSystem.update(1.0); // -> ERUPTION
    assertEqual(vent.state, VENT_STATES.ERUPTION, 'In ERUPTION state');
    assertEqual(hazardManager.getActiveHazardCount(), 1, 'Active hazard during eruption');
    assertEqual(hazardManager.isStationUnsafe('B'), true, 'Station B marked unsafe');
  });

  // 3. Basalt Crusting route blocking & Fracture warning & cleanup
  test('Basalt Crusting blocks route, Fracture marks cracked + warns, Reactivation restores', () => {
    const { ventSystem, crustSystem, pathManager, hazardManager } = setupSystem({
      type: 'block_route',
      edge: ['A', 'B'],
    });
    const vent = ventSystem.getVent('v1');

    ventSystem.update(4.0); // DORMANT(1) + PRESSURE(1) + WARNING(1) + ERUPTION(1) -> BASALT_CRUSTING
    assertEqual(vent.state, VENT_STATES.BASALT_CRUSTING, 'In BASALT_CRUSTING');
    assertEqual(pathManager.isEdgeBlocked('A', 'B'), true, 'Edge A-B blocked by crust');
    assertEqual(crustSystem.getCrust('v1').cracked, false, 'Crust not cracked yet');

    ventSystem.update(1.0); // -> FRACTURE
    assertEqual(vent.state, VENT_STATES.FRACTURE, 'In FRACTURE');
    assertEqual(crustSystem.getCrust('v1').cracked, true, 'Crust visibly cracked');
    assertEqual(hazardManager.getWarnings().length, 1, 'Fracture warning issued');

    ventSystem.update(1.0); // -> REACTIVATION
    assertEqual(vent.state, VENT_STATES.REACTIVATION, 'In REACTIVATION');
    assertEqual(pathManager.isEdgeBlocked('A', 'B'), false, 'Edge A-B unblocked after fracture');
  });

  // 4. Temporary passage exposure
  test('Basalt Crusting can expose a temporary passage and remove it on fracture', () => {
    const { ventSystem, pathManager } = setupSystem({
      type: 'expose_passage',
      edge: ['A', 'C'],
    });
    assertEqual(pathManager.findPath('A', 'C').join(','), 'A,B,C', 'Normal path via B');

    ventSystem.update(4.0); // -> BASALT_CRUSTING
    assertEqual(pathManager.findPath('A', 'C').join(','), 'A,C', 'Temporary direct passage A->C exposed');

    ventSystem.update(2.0); // -> FRACTURE -> REACTIVATION
    assertEqual(pathManager.findPath('A', 'C').join(','), 'A,B,C', 'Temporary passage removed');
  });

  // 5. Pause and Resume
  test('Pause freezes timers and state; Resume continues deterministically', () => {
    const { ventSystem } = setupSystem();
    const vent = ventSystem.getVent('v1');

    ventSystem.update(0.5);
    assertEqual(vent.stateTimer, 0.5, 'Timer at 0.5s before pause');

    ventSystem.setPaused(true);
    ventSystem.update(5.0);
    assertEqual(vent.state, VENT_STATES.DORMANT, 'State frozen while paused');
    assertEqual(vent.stateTimer, 0.5, 'Timer frozen while paused');

    ventSystem.setPaused(false);
    ventSystem.update(0.5);
    assertEqual(vent.state, VENT_STATES.PRESSURE_BUILDING, 'Resumed and transitioned at 1.0s');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
