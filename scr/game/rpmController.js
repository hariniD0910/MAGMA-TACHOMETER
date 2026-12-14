/**
 * Coupled Flywheel RPM Governance Controller.
 * Simulates smooth acceleration, coasting deceleration, and flywheel inertia using delta time.
 */
export class RpmController {
  constructor(rpmConfig) {
    this.config = rpmConfig;

    this.currentRpm = 0;
    this.driveRpm = 0;
    this.targetRpm = rpmConfig.TARGET;
    this.normalMinRpm = rpmConfig.NORMAL_MIN;
    this.normalMaxRpm = rpmConfig.NORMAL_MAX;
    this.warningRpm = rpmConfig.WARNING;
    this.redlineRpm = rpmConfig.REDLINE;
    this.criticalRpm = rpmConfig.CRITICAL;
    this.maxRpm = rpmConfig.MAX;

    this.inertia = rpmConfig.INERTIA;
    this.accelRate = rpmConfig.ACCEL_RATE;
    this.decelRate = rpmConfig.DECEL_RATE;
  }

  reset(initialRpm = 0) {
    this.currentRpm = Math.max(0, Math.min(this.maxRpm, initialRpm));
    this.driveRpm = this.currentRpm;
  }

  setTargetRpm(rpm) {
    this.targetRpm = Math.max(0, Math.min(this.maxRpm, rpm));
  }

  setDriveRpm(rpm) {
    this.driveRpm = Math.max(0, Math.min(this.maxRpm, rpm));
  }

  /**
   * Computes coupled flywheel drive RPM from active, unlocked machines.
   */
  computeCoupledDriveRpm(machines = []) {
    const activeMachines = machines.filter((m) => m.active && !m.locked);
    if (activeMachines.length === 0) {
      this.driveRpm = 0;
      return this.driveRpm;
    }

    let totalDrive = 0;
    for (const m of activeMachines) {
      const unitDrive = m.leverPosition * (160 + m.gearRatio * 85);
      totalDrive += unitDrive;
    }

    // Coupled governance: additional active flywheels add diminishing coupled load
    const coupledFactor = activeMachines.length > 1
      ? 1 - (activeMachines.length - 1) * 0.14
      : 1;

    this.driveRpm = Math.max(
      0,
      Math.min(this.maxRpm, Math.round(totalDrive * Math.max(0.55, coupledFactor)))
    );
    return this.driveRpm;
  }

  update(dt) {
    if (dt <= 0) {
      return this.currentRpm;
    }

    const diff = this.driveRpm - this.currentRpm;
    if (Math.abs(diff) < 0.05) {
      this.currentRpm = this.driveRpm;
      return this.currentRpm;
    }

    const baseRate = diff > 0 ? this.accelRate : this.decelRate;
    const effectiveRate = baseRate / Math.max(0.25, this.inertia);
    const maxStep = effectiveRate * dt;

    // Proportional damping near the target drive RPM for smooth flywheel inertia
    const dampedStep = Math.min(Math.abs(diff), maxStep * (0.45 + 0.55 * Math.min(1, Math.abs(diff) / 220)));
    this.currentRpm += Math.sign(diff) * dampedStep;
    this.currentRpm = Math.max(0, Math.min(this.maxRpm, this.currentRpm));

    return this.currentRpm;
  }

  getZone() {
    if (this.currentRpm < 50) {
      return 'IDLE';
    }
    if (this.currentRpm < this.normalMinRpm) {
      return 'LOW';
    }
    if (this.currentRpm <= this.normalMaxRpm) {
      return 'NORMAL';
    }
    if (this.currentRpm < this.redlineRpm) {
      return 'WARNING';
    }
    if (this.currentRpm < this.criticalRpm) {
      return 'REDLINE';
    }
    return 'CRITICAL';
  }

  isAboveRedline() {
    return this.currentRpm > this.redlineRpm;
  }

  isCritical() {
    return this.currentRpm >= this.criticalRpm;
  }
}
