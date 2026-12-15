/**
 * Timestamped Player World-Position History.
 * Records deterministic snapshots in milliseconds so the 3-second delayed shadow
 * can interpolate exact historical positions without prediction or teleportation.
 */
export class MovementHistory {
  constructor({ maxRetentionMs = 15000 } = {}) {
    this.maxRetentionMs = maxRetentionMs;
    this.samples = [];
  }

  clear() {
    this.samples.length = 0;
  }

  getSampleCount() {
    return this.samples.length;
  }

  getEarliestTimestampMs() {
    return this.samples.length > 0 ? this.samples[0].timestampMs : null;
  }

  getLatestTimestampMs() {
    return this.samples.length > 0 ? this.samples[this.samples.length - 1].timestampMs : null;
  }

  recordSample({
    timestampMs,
    wx,
    wy,
    state,
    stationId = null,
    targetStationId = null,
    nextHopId = null,
  }) {
    if (typeof timestampMs !== 'number' || Number.isNaN(timestampMs)) {
      return false;
    }

    const entry = {
      timestampMs,
      wx,
      wy,
      state,
      stationId,
      targetStationId,
      nextHopId,
    };

    // Enforce monotonic timestamps; replace if exact same timestamp
    const last = this.samples[this.samples.length - 1];
    if (last && timestampMs === last.timestampMs) {
      this.samples[this.samples.length - 1] = entry;
    } else if (last && timestampMs < last.timestampMs) {
      return false;
    } else {
      this.samples.push(entry);
    }

    this.pruneOlderThan(timestampMs - this.maxRetentionMs);
    return true;
  }

  /**
   * Prunes old samples while preserving at least one sample <= cutoffMs
   * so interpolation at (t - delayMs) remains exact.
   */
  pruneOlderThan(cutoffMs) {
    while (this.samples.length > 2 && this.samples[1].timestampMs <= cutoffMs) {
      this.samples.shift();
    }
  }

  /**
   * Samples the player's historical state at exact targetTimestampMs.
   * Returns { ready: false } if targetTimestampMs precedes the first recorded sample.
   */
  sampleAt(targetTimestampMs) {
    if (this.samples.length === 0) {
      return { ready: false, remainingMs: null };
    }

    const first = this.samples[0];
    if (targetTimestampMs < first.timestampMs) {
      return {
        ready: false,
        remainingMs: Math.max(0, first.timestampMs - targetTimestampMs),
      };
    }

    const last = this.samples[this.samples.length - 1];
    if (targetTimestampMs >= last.timestampMs) {
      return {
        ready: true,
        timestampMs: targetTimestampMs,
        wx: last.wx,
        wy: last.wy,
        state: last.state,
        stationId: last.stationId,
        targetStationId: last.targetStationId,
        nextHopId: last.nextHopId,
      };
    }

    // Binary search for adjacent samples s0 <= targetTimestampMs <= s1
    let low = 0;
    let high = this.samples.length - 1;
    while (low + 1 < high) {
      const mid = (low + high) >> 1;
      if (this.samples[mid].timestampMs <= targetTimestampMs) {
        low = mid;
      } else {
        high = mid;
      }
    }

    const s0 = this.samples[low];
    const s1 = this.samples[high];
    const span = s1.timestampMs - s0.timestampMs;
    const alpha = span > 0 ? (targetTimestampMs - s0.timestampMs) / span : 0;

    return {
      ready: true,
      timestampMs: targetTimestampMs,
      wx: s0.wx + (s1.wx - s0.wx) * alpha,
      wy: s0.wy + (s1.wy - s0.wy) * alpha,
      state: alpha >= 0.5 ? s1.state : s0.state,
      stationId: alpha >= 0.5 ? s1.stationId : s0.stationId,
      targetStationId: alpha >= 0.5 ? s1.targetStationId : s0.targetStationId,
      nextHopId: alpha >= 0.5 ? s1.nextHopId : s0.nextHopId,
    };
  }
}
