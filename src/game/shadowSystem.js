import { MovementHistory } from './movementHistory.js';

/**
 * Exact Three-Second Delayed Shadow System.
 * Reproduces the player's actual recorded world coordinates at (t - delayMs)
 * using a deterministic millisecond clock and sample interpolation.
 */
export class ShadowSystem {
  constructor({ delayMs = 3000, autoRepeatInputs = false } = {}) {
    this.delayMs = delayMs;
    this.autoRepeatInputs = Boolean(autoRepeatInputs);
    this.history = new MovementHistory({ maxRetentionMs: delayMs + 10000 });

    this.startTimeMs = null;
    this.currentTimeMs = 0;
    this.active = false;
    this.activationProgress = 0;
    this.remainingActivationMs = delayMs;

    this.wx = null;
    this.wy = null;
    this.state = 'IDLE';
    this.stationId = null;
    this.targetStationId = null;
    this.nextHopId = null;
  }

  reset(startTimeMs = 0) {
    this.history.clear();
    this.startTimeMs = startTimeMs;
    this.currentTimeMs = startTimeMs;
    this.active = false;
    this.activationProgress = 0;
    this.remainingActivationMs = this.delayMs;

    this.wx = null;
    this.wy = null;
    this.state = 'IDLE';
    this.stationId = null;
    this.targetStationId = null;
    this.nextHopId = null;
  }

  /**
   * Advances the shadow simulation using a deterministic timestamp in milliseconds.
   */
  update(timestampMs, playerSnapshot) {
    if (this.startTimeMs === null) {
      this.startTimeMs = timestampMs;
    }

    this.currentTimeMs = timestampMs;

    if (playerSnapshot) {
      this.history.recordSample({
        timestampMs,
        wx: playerSnapshot.wx,
        wy: playerSnapshot.wy,
        state: playerSnapshot.state,
        stationId: playerSnapshot.stationId ?? playerSnapshot.currentStationId ?? null,
        targetStationId: playerSnapshot.targetStationId ?? null,
        nextHopId: playerSnapshot.nextHopId ?? null,
      });
    }

    const elapsedMs = Math.max(0, timestampMs - this.startTimeMs);
    this.activationProgress = Math.min(1, elapsedMs / this.delayMs);
    this.remainingActivationMs = Math.max(0, this.delayMs - elapsedMs);

    const targetTimeMs = timestampMs - this.delayMs;
    const sample = this.history.sampleAt(targetTimeMs);

    if (!sample.ready || elapsedMs < this.delayMs) {
      this.active = false;
      this.wx = null;
      this.wy = null;
      return this.getSnapshot();
    }

    this.active = true;
    this.wx = sample.wx;
    this.wy = sample.wy;
    this.state = sample.state;
    this.stationId = sample.stationId;
    this.targetStationId = sample.targetStationId;
    this.nextHopId = sample.nextHopId;

    return this.getSnapshot();
  }

  /**
   * Shadow interaction with stations/machinery is decoupled from player lever control.
   */
  shouldRepeatPlayerLeverInput() {
    return this.autoRepeatInputs;
  }

  getSnapshot() {
    return {
      active: this.active,
      activationProgress: this.activationProgress,
      remainingActivationMs: this.remainingActivationMs,
      wx: this.wx,
      wy: this.wy,
      state: this.state,
      stationId: this.stationId,
      targetStationId: this.targetStationId,
      nextHopId: this.nextHopId,
    };
  }
}
