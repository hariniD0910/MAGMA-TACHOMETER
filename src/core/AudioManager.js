import { SOUND_EVENTS, SOUND_PROFILES } from '../audio/soundEvents.js';

/**
 * Web Audio Manager for MAGMA TACHOMETER.
 * Respects browser autoplay restrictions (unlocks only after user gesture),
 * enforces voice limits, and manages Master/Music/SFX volumes + Mute + Volcanic Ambience.
 */
export class AudioManager {
  constructor(initialSettings = { masterVolume: 0.7, musicVolume: 0.6, sfxVolume: 0.8, muted: false }) {
    this.masterVolume = initialSettings.masterVolume ?? 0.7;
    this.musicVolume = initialSettings.musicVolume ?? 0.6;
    this.sfxVolume = initialSettings.sfxVolume ?? 0.8;
    this.muted = Boolean(initialSettings.muted);

    this.ctx = null;
    this.unlocked = false;
    this.paused = false;
    this.activeVoices = 0;
    this.maxConcurrentVoices = 10;

    this.ambienceNode = null;
    this.ambienceGain = null;
    this.currentAmbienceLevel = null;
  }

  applySettings({ masterVolume, musicVolume, sfxVolume, muted }) {
    if (typeof masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    }
    if (typeof musicVolume === 'number') {
      this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    }
    if (typeof sfxVolume === 'number') {
      this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    }
    if (typeof muted === 'boolean') {
      this.muted = muted;
    }
    this._syncAmbienceGain();
  }

  unlock() {
    this.unlocked = true;
    return this._ensureContext();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    this._syncAmbienceGain();
  }

  _ensureContext() {
    if (!this.unlocked) {
      return null;
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    try {
      this.ctx = new AudioCtx();
      return this.ctx;
    } catch {
      return null;
    }
  }

  getEffectiveSfxGain() {
    if (this.muted) {
      return 0;
    }
    return this.masterVolume * this.sfxVolume;
  }

  getEffectiveMusicGain() {
    if (this.muted || this.paused) {
      return 0;
    }
    return this.masterVolume * this.musicVolume;
  }

  startAmbience(levelId = 1) {
    if (this.currentAmbienceLevel === levelId && this.ambienceNode) {
      this._syncAmbienceGain();
      return;
    }
    this.stopAmbience();
    this.currentAmbienceLevel = levelId;

    const ctx = this._ensureContext();
    if (!ctx) {
      return;
    }

    const baseFreqs = { 1: 58, 2: 52, 3: 64, 4: 48, 5: 44 };
    const freq = baseFreqs[levelId] || 55;

    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, ctx.currentTime);

      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      this.ambienceNode = osc;
      this.ambienceGain = gain;
      this._syncAmbienceGain();
    } catch {
      this.ambienceNode = null;
      this.ambienceGain = null;
    }
  }

  stopAmbience() {
    if (this.ambienceNode) {
      try {
        this.ambienceNode.stop();
        this.ambienceNode.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
    }
    this.ambienceNode = null;
    this.ambienceGain = null;
    this.currentAmbienceLevel = null;
  }

  _syncAmbienceGain() {
    if (!this.ambienceGain || !this.ctx) {
      return;
    }
    const target = Math.max(0.0001, this.getEffectiveMusicGain() * 0.04);
    this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  playEvent(eventName) {
    const profile = SOUND_PROFILES[eventName];
    if (!profile) {
      return false;
    }
    return this._playTone({
      freq: profile.freq,
      endFreq: profile.endFreq,
      duration: profile.duration,
      type: profile.type,
      gainPeak: profile.gain,
    });
  }

  _playTone({ freq, endFreq, duration, type = 'triangle', gainPeak = 0.08 }) {
    const sfxScale = this.getEffectiveSfxGain();
    if (sfxScale <= 0 || this.activeVoices >= this.maxConcurrentVoices) {
      return false;
    }

    const ctx = this._ensureContext();
    if (!ctx) {
      return false;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const peak = Math.max(0.0001, gainPeak * sfxScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };

    osc.start(now);
    osc.stop(now + duration + 0.02);
    return true;
  }

  playHover() {
    this.playEvent(SOUND_EVENTS.MENU_HOVER);
  }

  playSelect() {
    this.playEvent(SOUND_EVENTS.MENU_SELECT);
  }

  playBack() {
    this.playEvent(SOUND_EVENTS.MENU_BACK);
  }
}
