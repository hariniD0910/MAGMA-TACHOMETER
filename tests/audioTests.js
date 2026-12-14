import { AudioManager } from '../src/core/AudioManager.js';
import { SOUND_EVENTS, SOUND_PROFILES, SoundEventDispatcher } from '../src/audio/soundEvents.js';
import { SettingsManager } from '../src/core/settingsManager.js';
import { StorageManager } from '../src/core/StorageManager.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function assertAlmostEqual(actual, expected, tolerance = 0.001, label = '') {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runAudioTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  // 1. All required sound events have synthesis profiles
  test('All SOUND_EVENTS have valid SOUND_PROFILES', () => {
    for (const key of Object.keys(SOUND_EVENTS)) {
      const p = SOUND_PROFILES[SOUND_EVENTS[key]];
      if (!p || typeof p.freq !== 'number' || typeof p.cooldownMs !== 'number') {
        throw new Error(`Missing or invalid profile for ${key}`);
      }
    }
  });

  // 2. Deduplication prevents duplicate overlapping events within cooldown
  test('SoundEventDispatcher prevents duplicate audio events within cooldown', () => {
    const am = new AudioManager();
    const dispatcher = new SoundEventDispatcher(am);

    assertEqual(dispatcher.emit(SOUND_EVENTS.RPM_WARNING, 1000), true, 'First emit succeeds');
    assertEqual(dispatcher.emit(SOUND_EVENTS.RPM_WARNING, 1200), false, 'Duplicate within cooldown blocked');
    assertEqual(dispatcher.emit(SOUND_EVENTS.RPM_WARNING, 3000), true, 'Emit after cooldown succeeds');
  });

  // 3. Volume controls, Mute/Unmute, Pause/Resume, and Browser Autoplay lock
  test('AudioManager enforces autoplay lock, Master/Music/SFX volumes, Mute, and Pause', () => {
    const am = new AudioManager({ masterVolume: 0.8, musicVolume: 0.5, sfxVolume: 0.5, muted: false });

    assertEqual(am.unlocked, false, 'Locked before user interaction');
    assertAlmostEqual(am.getEffectiveSfxGain(), 0.4, 0.001, 'Effective SFX gain 0.8 * 0.5');
    assertAlmostEqual(am.getEffectiveMusicGain(), 0.4, 0.001, 'Effective Music gain 0.8 * 0.5');

    am.setPaused(true);
    assertEqual(am.getEffectiveMusicGain(), 0, 'Music gain 0 while paused');
    am.setPaused(false);
    assertAlmostEqual(am.getEffectiveMusicGain(), 0.4, 0.001, 'Music gain restored on resume');

    am.applySettings({ muted: true });
    assertEqual(am.getEffectiveSfxGain(), 0, 'SFX muted');
    assertEqual(am.getEffectiveMusicGain(), 0, 'Music muted');

    am.applySettings({ muted: false });
    assertAlmostEqual(am.getEffectiveSfxGain(), 0.4, 0.001, 'SFX unmuted');
  });

  // 4. SettingsManager persistence
  test('SettingsManager updates and persists audio settings via StorageManager', () => {
    const storage = new StorageManager();
    const am = new AudioManager();
    const sm = new SettingsManager(storage, am);

    sm.setMasterVolume(0.9);
    sm.setMusicVolume(0.4);
    sm.setSfxVolume(0.7);
    sm.setMuted(true);

    const reloaded = storage.loadSettings();
    assertAlmostEqual(reloaded.masterVolume, 0.9, 0.01, 'Persisted masterVolume');
    assertAlmostEqual(reloaded.musicVolume, 0.4, 0.01, 'Persisted musicVolume');
    assertAlmostEqual(reloaded.sfxVolume, 0.7, 0.01, 'Persisted sfxVolume');
    assertEqual(reloaded.muted, true, 'Persisted muted');

    // Restore unmuted default so user experience isn't left muted
    sm.setMuted(false);
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
