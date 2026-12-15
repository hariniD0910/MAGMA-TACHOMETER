/**
 * Sequential Chain Reaction System.
 * Executes a deterministic multi-stage reaction across the configured clockwork network.
 * Faults cleanly if the network becomes invalid or overheated, allowing recovery up to maxFaults.
 */
export const REACTION_STATE = Object.freeze({
  IDLE: 'IDLE',
  RUNNING: 'RUNNING',
  FAULTED: 'FAULTED',
  COMPLETE: 'COMPLETE',
});

export class ChainReactionSystem {
  constructor({ stageCount = 3, stageDuration = 1.0, maxFaults = 3 } = {}) {
    this.stageCount = stageCount;
    this.stageDuration = stageDuration;
    this.maxFaults = maxFaults;

    this.state = REACTION_STATE.IDLE;
    this.currentStage = 0;
    this.stageTimer = 0;
    this.faultCount = 0;
    this.lastMessage = 'Ready to trigger chain reaction at CONSOLE.';
  }

  reset() {
    this.state = REACTION_STATE.IDLE;
    this.currentStage = 0;
    this.stageTimer = 0;
    this.faultCount = 0;
    this.lastMessage = 'Ready to trigger chain reaction at CONSOLE.';
  }

  trigger({ networkValid, sequenceReady }) {
    if (!sequenceReady) {
      this.lastMessage = 'Cannot trigger: complete flywheel activation sequence first.';
      return { ok: false, reason: 'SEQUENCE_INCOMPLETE' };
    }
    if (!networkValid) {
      this.faultCount += 1;
      this.state = REACTION_STATE.FAULTED;
      this.lastMessage = `Chain fault (${this.faultCount}/${this.maxFaults}): gear network invalid!`;
      return { ok: false, reason: 'NETWORK_INVALID' };
    }

    this.state = REACTION_STATE.RUNNING;
    this.currentStage = 1;
    this.stageTimer = 0;
    this.lastMessage = `Chain Reaction Stage 1/${this.stageCount} running...`;
    return { ok: true };
  }

  update(dt, { networkValid }) {
    if (this.state !== REACTION_STATE.RUNNING || dt <= 0) {
      return this.getSnapshot();
    }

    if (!networkValid) {
      this.faultCount += 1;
      this.state = REACTION_STATE.FAULTED;
      this.currentStage = 0;
      this.stageTimer = 0;
      this.lastMessage = `Chain Reaction stalled (${this.faultCount}/${this.maxFaults}): fix gear route & retry!`;
      return this.getSnapshot();
    }

    this.stageTimer += dt;
    while (this.stageTimer >= this.stageDuration && this.state === REACTION_STATE.RUNNING) {
      this.stageTimer -= this.stageDuration;
      if (this.currentStage < this.stageCount) {
        this.currentStage += 1;
        this.lastMessage = `Chain Reaction Stage ${this.currentStage}/${this.stageCount} running...`;
      } else {
        this.state = REACTION_STATE.COMPLETE;
        this.lastMessage = 'Clockwork Chain Reaction COMPLETE!';
      }
    }

    return this.getSnapshot();
  }

  isUnrecoverable() {
    return this.faultCount >= this.maxFaults;
  }

  getSnapshot() {
    return {
      state: this.state,
      currentStage: this.currentStage,
      stageCount: this.stageCount,
      stageTimer: this.stageTimer,
      faultCount: this.faultCount,
      maxFaults: this.maxFaults,
      lastMessage: this.lastMessage,
    };
  }
}
