/**
 * Manages fixed mechanical stations, their IDs, 2D world coordinates, and active state.
 */
export class StationManager {
  constructor() {
    this.stations = new Map();
    this.orderedStations = [];
  }

  loadStations(stationDefs = []) {
    this.stations.clear();
    this.orderedStations = [];

    for (const def of stationDefs) {
      const station = {
        id: def.id,
        label: def.label || def.id,
        wx: def.wx,
        wy: def.wy,
        kind: def.kind || 'control',
        active: false,
      };
      this.stations.set(station.id, station);
      this.orderedStations.push(station);
    }
  }

  getStation(id) {
    return this.stations.get(id) || null;
  }

  getAllStations() {
    return this.orderedStations;
  }

  setActiveStation(activeId) {
    for (const st of this.orderedStations) {
      st.active = st.id === activeId;
    }
  }

  /**
   * Finds the closest station within a 2D world-space selection radius.
   * World-space hit testing stays accurate regardless of camera pan or zoom.
   */
  findStationAtWorld(wx, wy, radius = 0.52) {
    let best = null;
    let bestDistSq = radius * radius;

    for (const st of this.orderedStations) {
      const dx = st.wx - wx;
      const dy = st.wy - wy;
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        best = st;
      }
    }

    return best;
  }
}
