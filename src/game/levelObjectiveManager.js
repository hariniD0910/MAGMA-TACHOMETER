/**
 * Reusable Level Objective & Stabilization Manager.
 * Tracks multi-condition target states and required stabilization hold duration.
 */
export class LevelObjectiveManager {
  constructor({ holdDuration = 3.0 } = {}) {
    this.holdDuration = holdDuration;
    this.holdTimer = 0;
    this.completed = false;
    this.conditions = [];
  }

  reset(holdDuration = this.holdDuration) {
    this.holdDuration = holdDuration;
    this.holdTimer = 0;
    this.completed = false;
    this.conditions = [];
  }

  update(dt, conditions = []) {
    this.conditions = conditions;
    if (this.completed || dt <= 0) {
      return this.getSnapshot();
    }

    const allMet = conditions.length > 0 && conditions.every((c) => Boolean(c.met));
    if (allMet) {
      this.holdTimer = Math.min(this.holdDuration, this.holdTimer + dt);
      if (this.holdTimer >= this.holdDuration) {
        this.completed = true;
      }
    } else {
      this.holdTimer = Math.max(0, this.holdTimer - dt * 0.5);
    }

    return this.getSnapshot();
  }

  getSnapshot() {
    const metCount = this.conditions.filter((c) => c.met).length;
    return {
      holdTimer: this.holdTimer,
      holdDuration: this.holdDuration,
      completed: this.completed,
      metCount,
      totalCount: this.conditions.length,
      conditions: this.conditions,
    };
  }
}
