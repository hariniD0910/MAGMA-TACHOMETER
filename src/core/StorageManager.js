/**
 * Safe localStorage persistence for settings and game progress.
 */
const SETTINGS_KEY = 'magma_tachometer_settings_v1';
const SAVE_KEY = 'magma_tachometer_save_v1';

export const DEFAULT_SETTINGS = Object.freeze({
  masterVolume: 0.7,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
  atmosphere: 'full', // 'full' | 'reduced' | 'off'
  showTelemetry: false,
});

export class StorageManager {
  loadSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) {
        return { ...DEFAULT_SETTINGS };
      }
      const parsed = JSON.parse(raw);
      return {
        masterVolume:
          typeof parsed.masterVolume === 'number'
            ? Math.max(0, Math.min(1, parsed.masterVolume))
            : DEFAULT_SETTINGS.masterVolume,
        musicVolume:
          typeof parsed.musicVolume === 'number'
            ? Math.max(0, Math.min(1, parsed.musicVolume))
            : DEFAULT_SETTINGS.musicVolume,
        sfxVolume:
          typeof parsed.sfxVolume === 'number'
            ? Math.max(0, Math.min(1, parsed.sfxVolume))
            : DEFAULT_SETTINGS.sfxVolume,
        muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
        atmosphere: ['full', 'reduced', 'off'].includes(parsed.atmosphere)
          ? parsed.atmosphere
          : DEFAULT_SETTINGS.atmosphere,
        showTelemetry:
          typeof parsed.showTelemetry === 'boolean'
            ? parsed.showTelemetry
            : DEFAULT_SETTINGS.showTelemetry,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings(settings) {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return true;
    } catch {
      return false;
    }
  }

  loadProgress() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      if (!Number.isInteger(parsed.levelIndex) || parsed.levelIndex < 0) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  saveProgress(data) {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
}
