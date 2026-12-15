/**
 * Animation State Manager.
 * Smoothly interpolates visual indicators (tachometer needle, lever arms, crust formation,
 * lava/heat shimmer) strictly from actual gameplay state.
 */
export class AnimationManager {
  constructor() {
    this.time = 0;
    this.smoothedRpm = 0;
    this.leverAngles = new Map();
    this.crustFormProgress = new Map();
    this.heatIntensity = 0;
    this.lavaPhase = 0;
  }

  reset() {
    this.time = 0;
    this.smoothedRpm = 0;
    this.leverAngles.clear();
    this.crustFormProgress.clear();
    this.heatIntensity = 0;
    this.lavaPhase = 0;
  }

  update(dt, { rpmController = null, heatSystem = null, machineManager = null, vents = [] } = {}) {
    if (dt <= 0) {
      return;
    }

    this.time += dt;
    this.lavaPhase = (this.lavaPhase + dt * 1.4) % (Math.PI * 2);

    const alpha = 1 - Math.exp(-12 * dt);

    // Tachometer needle smoothing toward actual RPM
    if (rpmController) {
      this.smoothedRpm += (rpmController.currentRpm - this.smoothedRpm) * alpha;
    }

    // Heat distortion intensity from actual heat level
    if (heatSystem) {
      const targetHeat = Math.max(0, Math.min(1, heatSystem.heat / heatSystem.maxHeat));
      this.heatIntensity += (targetHeat - this.heatIntensity) * alpha;
    }

    // Lever arm interpolation from actual machine leverPosition (1..3 -> -0.6..+0.6 rad)
    if (machineManager) {
      for (const m of machineManager.getAllMachines()) {
        const targetAngle = ((m.leverPosition || 1) - 2) * 0.55;
        const prev = this.leverAngles.has(m.id) ? this.leverAngles.get(m.id) : targetAngle;
        this.leverAngles.set(m.id, prev + (targetAngle - prev) * alpha);
      }
    }

    // Basalt crust formation strictly synced to vent.state
    for (const v of vents) {
      if (v.state === 'BASALT_CRUSTING') {
        const cur = this.crustFormProgress.get(v.id) ?? 0;
        const target = Math.min(1, (v.stateTimer || 0) / Math.max(0.1, v.stateDuration * 0.45));
        this.crustFormProgress.set(v.id, Math.max(cur, target));
      } else if (v.state === 'FRACTURE') {
        this.crustFormProgress.set(v.id, 1);
      } else {
        this.crustFormProgress.set(v.id, 0);
      }
    }
  }

  getSmoothedRpm() {
    return this.smoothedRpm;
  }

  getLeverAngle(machineId) {
    return this.leverAngles.get(machineId) ?? 0;
  }

  getCrustProgress(ventId) {
    return this.crustFormProgress.get(ventId) ?? 0;
  }
}
