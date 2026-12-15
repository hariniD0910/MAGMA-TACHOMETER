/**
 * Final Primordial Reactor Synchronization Evaluator.
 * Requires all designated flywheels within RPM range, below redline,
 * valid shaft & gear connections, permitted heat & stability, held for duration.
 */
export class FinalSynchronization {
  constructor({ requiredDuration = 3.0 } = {}) {
    this.requiredDuration = requiredDuration;
    this.holdTimer = 0;
    this.synchronized = false;
    this.checks = {
      rpmInRange: false,
      belowRedline: false,
      connectionsValid: false,
      heatPermitted: false,
      stabilityPermitted: false,
    };
  }

  reset(requiredDuration = this.requiredDuration) {
    this.requiredDuration = requiredDuration;
    this.holdTimer = 0;
    this.synchronized = false;
  }

  evaluate(dt, {
    flywheels = [],
    shafts = [],
    gears = [],
    rpmConfig,
    heatSystem,
    stabilitySystem,
  }) {
    const rpmInRange =
      flywheels.length > 0 &&
      flywheels.every(
        (fw) =>
          fw &&
          fw.currentRpm >= rpmConfig.NORMAL_MIN &&
          fw.currentRpm <= rpmConfig.NORMAL_MAX
      );

    const belowRedline =
      flywheels.length > 0 &&
      flywheels.every((fw) => fw && fw.currentRpm < fw.redline);

    const connectionsValid =
      shafts.every((s) => s.connected) &&
      gears.every((g) => g.connected);

    const heatPermitted =
      Boolean(heatSystem) &&
      !heatSystem.overheated &&
      heatSystem.heat < heatSystem.warningThreshold;

    const stabilityPermitted =
      Boolean(stabilitySystem) &&
      stabilitySystem.status === 'Stable';

    this.checks = {
      rpmInRange,
      belowRedline,
      connectionsValid,
      heatPermitted,
      stabilityPermitted,
    };

    const allValid =
      rpmInRange &&
      belowRedline &&
      connectionsValid &&
      heatPermitted &&
      stabilityPermitted;

    if (!this.synchronized && dt > 0) {
      if (allValid) {
        this.holdTimer = Math.min(this.requiredDuration, this.holdTimer + dt);
        if (this.holdTimer >= this.requiredDuration) {
          this.synchronized = true;
        }
      } else {
        this.holdTimer = Math.max(0, this.holdTimer - dt * 0.4);
      }
    }

    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      holdTimer: this.holdTimer,
      requiredDuration: this.requiredDuration,
      synchronized: this.synchronized,
      checks: { ...this.checks },
    };
  }
}
