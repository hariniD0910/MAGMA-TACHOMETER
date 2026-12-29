/**
 * Lightweight Web Audio synthesizer for MAGMA TACHOMETER.
 * Provides ambient volcanic forge music and mechanical SFX without external audio files.
 */
export function createAudioSystem() {
  let ctx = null;
  let masterGain = null;
  let musicOsc = null;
  let musicGain = null;
  let musicEnabled = true;
  let sfxEnabled = true;
  let volume = 0.8;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = volume;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }

  function startMusic() {
    if (!musicEnabled || !ensureContext() || musicOsc) return;
    musicOsc = ctx.createOscillator();
    musicGain = ctx.createGain();
    musicOsc.type = "sawtooth";
    musicOsc.frequency.value = 55; // Deep volcanic hum
    musicGain.gain.value = 0.05;
    musicOsc.connect(musicGain);
    musicGain.connect(masterGain);
    musicOsc.start();
  }

  function stopMusic() {
    if (musicOsc) {
      try {
        musicOsc.stop();
        musicOsc.disconnect();
      } catch (_) {}
      musicOsc = null;
      musicGain = null;
    }
  }

  function playTone(freq, duration = 0.08, type = "triangle", gainVal = 0.14) {
    if (!sfxEnabled || !ensureContext()) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gainVal, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  return {
    setVolume(val) {
      volume = Math.max(0, Math.min(1, val / 100));
      if (masterGain) masterGain.gain.value = volume;
    },
    setMusicEnabled(enabled) {
      musicEnabled = enabled;
      if (enabled) startMusic();
      else stopMusic();
    },
    setSfxEnabled(enabled) {
      sfxEnabled = enabled;
    },
    unlock() {
      if (musicEnabled) startMusic();
    },
    playGear() {
      playTone(140, 0.09, "square", 0.12);
    },
    playLever() {
      playTone(320, 0.04, "sine", 0.06);
    },
    playWarning() {
      playTone(520, 0.18, "sawtooth", 0.1);
    },
    playComplete() {
      playTone(440, 0.15, "triangle", 0.15);
      setTimeout(() => playTone(660, 0.25, "triangle", 0.15), 120);
    },
    playVictory() {
      playTone(440, 0.16, "triangle", 0.16);
      setTimeout(() => playTone(554, 0.16, "triangle", 0.16), 130);
      setTimeout(() => playTone(659, 0.18, "triangle", 0.18), 260);
      setTimeout(() => playTone(880, 0.35, "triangle", 0.2), 400);
    },
  };
}
