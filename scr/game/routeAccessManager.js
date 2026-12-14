/**
 * Route Accessibility Manager.
 * Evaluates live station accessibility from the player's current station
 * based on active paths and moving bridge alignments.
 */
export class RouteAccessManager {
  constructor({ pathManager = null, stationManager = null } = {}) {
    this.pathManager = pathManager;
    this.stationManager = stationManager;
  }

  isStationAccessible(fromStationId, targetStationId) {
    if (!this.pathManager || !fromStationId || !targetStationId) {
      return false;
    }
    return Boolean(this.pathManager.findPath(fromStationId, targetStationId));
  }

  getAccessibleStations(fromStationId) {
    if (!this.stationManager || !this.pathManager || !fromStationId) {
      return [];
    }
    return this.stationManager
      .getAllStations()
      .filter((st) => this.isStationAccessible(fromStationId, st.id));
  }
}
