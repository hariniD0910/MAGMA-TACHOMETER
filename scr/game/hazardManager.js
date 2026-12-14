/**
 * Hazard Manager.
 * Tracks warnings and active hazards; enforces that no hazard can damage
 * or penalize the player without a prior readable warning.
 */
export class HazardManager {
  constructor() {
    this.warnings = new Map();
    this.activeHazards = new Map();
  }

  clear() {
    this.warnings.clear();
    this.activeHazards.clear();
  }

  issueWarning({ id, stationId = null, edge = null, message = 'Hazard Imminent' }) {
    this.warnings.set(id, {
      id,
      stationId,
      edge,
      message,
      issuedAt: Date.now(),
    });
  }

  clearWarning(id) {
    this.warnings.delete(id);
  }

  /**
   * Activates a hazard ONLY if a warning was previously issued for this hazard ID.
   */
  activateHazard({ id, stationId = null, edge = null, message = 'Thermal Hazard Active' }) {
    if (!this.warnings.has(id)) {
      return { ok: false, reason: 'WARNING_REQUIRED_BEFORE_HAZARD' };
    }
    this.activeHazards.set(id, {
      id,
      stationId,
      edge,
      message,
      active: true,
    });
    return { ok: true };
  }

  deactivateHazard(id) {
    this.activeHazards.delete(id);
  }

  getActiveHazards() {
    return Array.from(this.activeHazards.values());
  }

  getWarnings() {
    return Array.from(this.warnings.values());
  }

  getActiveHazardCount() {
    return this.activeHazards.size;
  }

  isStationUnsafe(stationId) {
    for (const h of this.activeHazards.values()) {
      if (h.stationId === stationId) {
        return true;
      }
    }
    return false;
  }

  isPlayerInHazard(playerController) {
    if (!playerController) {
      return false;
    }
    return this.isStationUnsafe(playerController.currentStationId);
  }

  /**
   * Evaluates the 3-second delayed shadow hazard against the player's world position.
   * During warmup (!shadowSystem.active), no hazard damage or penalty is applied.
   */
  updateShadowHazard({ shadowSystem, playerController, collisionRadius = 0.35 }) {
    const hazardId = 'shadow-hazard';
    if (!shadowSystem || !shadowSystem.active || !playerController) {
      this.deactivateHazard(hazardId);
      this.clearWarning(hazardId);
      return {
        active: false,
        inContact: false,
        remainingMs: shadowSystem ? shadowSystem.remainingActivationMs : 3000,
      };
    }

    this.issueWarning({
      id: hazardId,
      stationId: shadowSystem.stationId,
      message: 'SHADOW ACTIVE: Avoid 3-second delayed echo!',
    });

    const dist = Math.hypot(
      playerController.wx - shadowSystem.wx,
      playerController.wy - shadowSystem.wy
    );
    const inContact = dist <= collisionRadius;

    if (inContact) {
      this.activateHazard({
        id: hazardId,
        stationId: playerController.currentStationId,
        message: 'SHADOW CONTACT: Move to break overlap with 3s echo!',
      });
    } else {
      this.deactivateHazard(hazardId);
    }

    return {
      active: true,
      inContact,
      distance: dist,
      remainingMs: 0,
    };
  }
}
