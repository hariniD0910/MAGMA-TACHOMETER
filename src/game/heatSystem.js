/**
 * Thermal Heat & Recovery System.
 * Heat rises above redline (faster in critical range), cools in safe range,
 * warns before critical failure, and supports recovery after cooling.
 */
export const HEAT_STATE = Object.freeze({
  COOL: 'COOL',
  WARMING: 'WARMING',
  WARNING: 'WARNING',
  OVERHEATED: 'OVERHEATED',
});

export class HeatSystem {
  constructor(heatConfig, rpmConfig) {
    this.config = heatConfig;
    this.rpmConfig = rpmConfig;

    this.heat = 0;
    this.maxHeat = heatConfig.MAX;
    this.warningThreshold = heatConfig.WARNING_THRESHOLD;
    this.recoveryThreshold = heatConfig.RECOVERY_THRESHOLD;
    this.overheated = false;
    this.state = HEAT_STATE.COOL;
  }

  reset() {
    this.heat = 0;
    this.overheated = false;
    this.state = HEAT_STATE.COOL;
  }

  update(dt, currentRpm) {
    if (dt <= 0) {
      return this.state;
    }

    if (currentRpm >= this.rpmConfig.CRITICAL) {
      this.heat += this.config.RISE_CRITICAL_PER_SEC * dt;
    } else if (currentRpm > this.rpmConfig.REDLINE) {
      this.heat += this.config.RISE_REDLINE_PER_SEC * dt;
    } else if (currentRpm <= this.rpmConfig.NORMAL_MAX) {
      this.heat -= this.config.COOL_SAFE_PER_SEC * dt;
    } else {
      // Warning zone (between NORMAL_MAX and REDLINE): cools slowly
      this.heat -= this.config.COOL_WARNING_PER_SEC * dt;
    }

    this.heat = Math.max(0, Math.min(this.maxHeat, this.heat));

    if (this.heat >= this.maxHeat) {
      this.overheated = true;
    } else if (this.overheated && this.heat <= this.recoveryThreshold) {
      this.overheated = false;
    }

    if (this.overheated) {
      this.state = HEAT_STATE.OVERHEATED;
    } else if (this.heat >= this.warningThreshold) {
      this.state = HEAT_STATE.WARNING;
    } else if (currentRpm > this.rpmConfig.REDLINE) {
      this.state = HEAT_STATE.WARMING;
    } else {
      this.state = HEAT_STATE.COOL;
    }

    return this.state;
  }

  getNormalizedHeat() {
    return this.heat / this.maxHeat;
  }
}
