/**
 * Machine Stability Evaluation System.
 * Computes Stable / Unstable / Critical from target RPM error, redline status,
 * heat state, valid connections, and active hazards.
 */
export const STABILITY_STATUS = Object.freeze({
  STABLE: 'Stable',
  UNSTABLE: 'Unstable',
  CRITICAL: 'Critical',
});

export class StabilitySystem {
  constructor(stabilityConfig) {
    this.config = stabilityConfig;
    this.score = 100;
    this.status = STABILITY_STATUS.STABLE;
    this.factors = {
      targetErrorRpm: 0,
      redlineActive: false,
      heatPenalty: 0,
      validConnections: true,
      activeHazards: 0,
    };
  }

  evaluate({
    rpmController,
    heatSystem,
    validConnections = true,
    activeHazards = 0,
  }) {
    const targetError = Math.abs(rpmController.currentRpm - rpmController.targetRpm);
    const tolerance = this.config.TARGET_TOLERANCE_RPM;

    let score = 100;

    // Target RPM error penalty (up to 35 pts)
    if (targetError > tolerance) {
      const excess = Math.min(1, (targetError - tolerance) / 450);
      score -= excess * 35;
    }

    // Redline / Critical RPM penalty
    const redlineActive = rpmController.isAboveRedline();
    if (rpmController.isCritical()) {
      score -= 35;
    } else if (redlineActive) {
      score -= 20;
    }

    // Heat penalty (up to 35 pts, or immediate Critical if overheated)
    const heatNorm = heatSystem.getNormalizedHeat();
    const heatPenalty = heatNorm * 35;
    score -= heatPenalty;

    if (heatSystem.overheated) {
      score = Math.min(score, 15);
    }

    // Connection integrity penalty
    if (!validConnections) {
      score -= 25;
    }

    // Active hazard penalty (20 pts per active hazard)
    if (activeHazards > 0) {
      score -= Math.min(60, activeHazards * 20);
    }

    this.score = Math.max(0, Math.min(100, Math.round(score)));

    if (
      heatSystem.overheated ||
      rpmController.isCritical() ||
      this.score < this.config.UNSTABLE_MIN_SCORE
    ) {
      this.status = STABILITY_STATUS.CRITICAL;
    } else if (this.score < this.config.STABLE_MIN_SCORE || redlineActive) {
      this.status = STABILITY_STATUS.UNSTABLE;
    } else {
      this.status = STABILITY_STATUS.STABLE;
    }

    this.factors = {
      targetErrorRpm: Math.round(targetError),
      redlineActive,
      heatPenalty: Math.round(heatPenalty),
      validConnections,
      activeHazards,
    };

    return {
      score: this.score,
      status: this.status,
      factors: this.factors,
    };
  }
}
