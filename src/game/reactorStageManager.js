/**
 * Reactor Stage Manager for Level 5: Primordial Caldera.
 * Manages 5 connected gameplay stages where completed stages remain completed
 * across recoverable mistakes, and supports both stage restart and full reset.
 */
export const STAGE_STATUS = Object.freeze({
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
});

export const LEVEL_5_STAGES = Object.freeze([
  Object.freeze({
    id: 'stage-1',
    number: 1,
    title: 'Primary Flywheel Stabilization',
    objective: 'Activate Primary Caldera Drive at PRIMARY and stabilize at 400–800 RPM.',
  }),
  Object.freeze({
    id: 'stage-2',
    number: 2,
    title: 'Coupled Flywheel Balance',
    objective: 'Balance Primary & Alpha Coupled Ring within 400–800 RPM.',
  }),
  Object.freeze({
    id: 'stage-3',
    number: 3,
    title: 'Gear Relationship Configuration',
    objective: 'Connect & configure Beta Gear Ring (gr-l5-beta) within 400–800 RPM.',
  }),
  Object.freeze({
    id: 'stage-4',
    number: 4,
    title: 'Vent, Crust & 3s Shadow Management',
    objective: 'Observe Caldera Vent cycle/crust with 3s Shadow active & reach TACH safely.',
  }),
  Object.freeze({
    id: 'stage-5',
    number: 5,
    title: 'Final Reactor Synchronization',
    objective: 'Activate Reactor Core & hold all assemblies stable for 3.0s.',
  }),
]);

export class ReactorStageManager {
  constructor() {
    this.stages = [];
    this.currentStageIndex = 0;
    this.stageHoldTimer = 0;
  }

  init(stageDefs = LEVEL_5_STAGES) {
    this.stages = stageDefs.map((def, idx) => ({
      ...def,
      status: idx === 0 ? STAGE_STATUS.ACTIVE : STAGE_STATUS.PENDING,
    }));
    this.currentStageIndex = 0;
    this.stageHoldTimer = 0;
  }

  getCurrentStage() {
    return this.stages[this.currentStageIndex] || null;
  }

  getAllStages() {
    return this.stages;
  }

  getCompletedCount() {
    return this.stages.filter((s) => s.status === STAGE_STATUS.COMPLETED).length;
  }

  areAllStagesComplete() {
    return this.stages.length > 0 && this.stages.every((s) => s.status === STAGE_STATUS.COMPLETED);
  }

  completeCurrentStage() {
    const cur = this.getCurrentStage();
    if (!cur) {
      return false;
    }
    cur.status = STAGE_STATUS.COMPLETED;
    this.stageHoldTimer = 0;
    if (this.currentStageIndex + 1 < this.stages.length) {
      this.currentStageIndex += 1;
      const next = this.getCurrentStage();
      if (next && next.status === STAGE_STATUS.PENDING) {
        next.status = STAGE_STATUS.ACTIVE;
      }
    }
    return true;
  }

  /**
   * Restarts only the current active stage while preserving all previously completed stages.
   */
  restartCurrentStage() {
    this.stageHoldTimer = 0;
    const cur = this.getCurrentStage();
    if (cur && cur.status !== STAGE_STATUS.COMPLETED) {
      cur.status = STAGE_STATUS.ACTIVE;
    }
  }
}
