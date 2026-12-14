/**
 * Sound Event Definitions, Synthesis Profiles, and Deduplicating Dispatcher.
 */
export const SOUND_EVENTS = Object.freeze({
  MENU_HOVER: 'MENU_HOVER',
  MENU_SELECT: 'MENU_SELECT',
  MENU_BACK: 'MENU_BACK',
  STATION_SELECT: 'STATION_SELECT',
  PLAYER_MOVE: 'PLAYER_MOVE',
  LEVER_OPERATE: 'LEVER_OPERATE',
  FLYWHEEL_ROTATION: 'FLYWHEEL_ROTATION',
  GEAR_MOVEMENT: 'GEAR_MOVEMENT',
  MACHINE_ACTIVATE: 'MACHINE_ACTIVATE',
  MACHINE_DEACTIVATE: 'MACHINE_DEACTIVATE',
  RPM_WARNING: 'RPM_WARNING',
  REDLINE_WARNING: 'REDLINE_WARNING',
  OVERHEATING: 'OVERHEATING',
  COOLING_STABILIZED: 'COOLING_STABILIZED',
  VENT_PRESSURE: 'VENT_PRESSURE',
  VENT_WARNING: 'VENT_WARNING',
  VENT_ERUPTION: 'VENT_ERUPTION',
  BASALT_CRUSTING: 'BASALT_CRUSTING',
  CRUST_FRACTURE: 'CRUST_FRACTURE',
  SHADOW_WARNING: 'SHADOW_WARNING',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  FINAL_REACTOR_VICTORY: 'FINAL_REACTOR_VICTORY',
});

export const SOUND_PROFILES = Object.freeze({
  MENU_HOVER: { freq: 340, endFreq: 420, duration: 0.055, type: 'sine', gain: 0.05, cooldownMs: 40 },
  MENU_SELECT: { freq: 260, endFreq: 520, duration: 0.11, type: 'triangle', gain: 0.09, cooldownMs: 60 },
  MENU_BACK: { freq: 360, endFreq: 210, duration: 0.09, type: 'triangle', gain: 0.07, cooldownMs: 60 },
  STATION_SELECT: { freq: 300, endFreq: 440, duration: 0.08, type: 'triangle', gain: 0.08, cooldownMs: 100 },
  PLAYER_MOVE: { freq: 180, endFreq: 240, duration: 0.10, type: 'sine', gain: 0.07, cooldownMs: 180 },
  LEVER_OPERATE: { freq: 220, endFreq: 330, duration: 0.09, type: 'square', gain: 0.05, cooldownMs: 100 },
  FLYWHEEL_ROTATION: { freq: 110, endFreq: 135, duration: 0.18, type: 'sawtooth', gain: 0.03, cooldownMs: 450 },
  GEAR_MOVEMENT: { freq: 280, endFreq: 190, duration: 0.08, type: 'square', gain: 0.05, cooldownMs: 120 },
  MACHINE_ACTIVATE: { freq: 200, endFreq: 480, duration: 0.18, type: 'triangle', gain: 0.10, cooldownMs: 150 },
  MACHINE_DEACTIVATE: { freq: 420, endFreq: 160, duration: 0.16, type: 'triangle', gain: 0.08, cooldownMs: 150 },
  RPM_WARNING: { freq: 520, endFreq: 480, duration: 0.16, type: 'sine', gain: 0.08, cooldownMs: 1400 },
  REDLINE_WARNING: { freq: 720, endFreq: 620, duration: 0.20, type: 'sawtooth', gain: 0.08, cooldownMs: 1100 },
  OVERHEATING: { freq: 640, endFreq: 320, duration: 0.28, type: 'sawtooth', gain: 0.10, cooldownMs: 1500 },
  COOLING_STABILIZED: { freq: 380, endFreq: 580, duration: 0.22, type: 'sine', gain: 0.08, cooldownMs: 1200 },
  VENT_PRESSURE: { freq: 140, endFreq: 180, duration: 0.20, type: 'sine', gain: 0.06, cooldownMs: 1500 },
  VENT_WARNING: { freq: 480, endFreq: 560, duration: 0.20, type: 'triangle', gain: 0.09, cooldownMs: 1200 },
  VENT_ERUPTION: { freq: 160, endFreq: 65, duration: 0.42, type: 'sawtooth', gain: 0.12, cooldownMs: 1500 },
  BASALT_CRUSTING: { freq: 240, endFreq: 150, duration: 0.24, type: 'triangle', gain: 0.08, cooldownMs: 1200 },
  CRUST_FRACTURE: { freq: 390, endFreq: 120, duration: 0.25, type: 'square', gain: 0.09, cooldownMs: 1200 },
  SHADOW_WARNING: { freq: 290, endFreq: 210, duration: 0.24, type: 'sine', gain: 0.09, cooldownMs: 1400 },
  LEVEL_COMPLETE: { freq: 440, endFreq: 880, duration: 0.45, type: 'triangle', gain: 0.12, cooldownMs: 2000 },
  FINAL_REACTOR_VICTORY: { freq: 330, endFreq: 990, duration: 0.70, type: 'triangle', gain: 0.14, cooldownMs: 3000 },
});

export class SoundEventDispatcher {
  constructor(audioManager = null) {
    this.audio = audioManager;
    this.lastPlayedAt = new Map();
    this.emittedHistory = [];
  }

  reset() {
    this.lastPlayedAt.clear();
    this.emittedHistory = [];
  }

  emit(eventName, nowMs = performance.now()) {
    const profile = SOUND_PROFILES[eventName];
    if (!profile) {
      return false;
    }

    const prev = this.lastPlayedAt.get(eventName);
    if (prev !== undefined && nowMs - prev < profile.cooldownMs) {
      return false;
    }

    this.lastPlayedAt.set(eventName, nowMs);
    this.emittedHistory.push({ eventName, timestampMs: nowMs });
    if (this.emittedHistory.length > 50) {
      this.emittedHistory.shift();
    }

    if (this.audio) {
      this.audio.playEvent(eventName);
    }
    return true;
  }
}
