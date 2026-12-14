/**
 * Centralized Settings Manager.
 * Coordinates Master, Music, and SFX volume, Mute/Unmute, and display settings
 * with StorageManager persistence and AudioManager synchronization.
 */
export class SettingsManager {
  constructor(storageManager, audioManager = null) {
    this.storage = storageManager;
    this.audio = audioManager;
    this.settings = this.storage.loadSettings();
    if (this.audio) {
      this.audio.applySettings(this.settings);
    }
  }

  getSettings() {
    return this.settings;
  }

  setMasterVolume(value) {
    this.settings.masterVolume = this._clamp01(value);
    this._commit();
  }

  setMusicVolume(value) {
    this.settings.musicVolume = this._clamp01(value);
    this._commit();
  }

  setSfxVolume(value) {
    this.settings.sfxVolume = this._clamp01(value);
    this._commit();
  }

  setMuted(muted) {
    this.settings.muted = Boolean(muted);
    this._commit();
  }

  toggleMute() {
    return this.setMuted(!this.settings.muted);
  }

  setAtmosphere(mode) {
    if (['full', 'reduced', 'off'].includes(mode)) {
      this.settings.atmosphere = mode;
      this._commit();
    }
  }

  toggleTelemetry() {
    this.settings.showTelemetry = !this.settings.showTelemetry;
    this._commit();
  }

  _commit() {
    if (this.audio) {
      this.audio.applySettings(this.settings);
    }
    this.storage.saveSettings(this.settings);
  }

  _clamp01(v) {
    return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
  }
}
