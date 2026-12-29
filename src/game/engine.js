/**
 * Gameplay & Simulation Engine for MAGMA TACHOMETER.
 * Calculates RPM, core temperature, pressure, gear ratios, and puzzle objectives.
 */
export function createGameEngine() {
  const GEAR_RATIOS = { 1: 0.55, 2: 0.85, 3: 1.15, 4: 1.45 };
  const MAX_RPM = 8000;
  const SHADOW_DELAY_MS = 3000;

  const state = {
    running: false,
    paused: false,
    levelId: 1,
    gear: 1,
    throttle: 35,
    coolant: 20,
    vent: 10,
    rpm: 0,
    shadowRpm: 0,
    shadowGear: 1,
    shadowSynced: false,
    temp: 45,
    pressure: 30,
    score: 0,
    timeLeft: 90,
    holdProgress: 0,
    holdRequired: 15, // seconds in target band to complete sector
    targetMin: 3500,
    targetMax: 5500,
    completed: false,
  };

  let history = [];
  let simTimeMs = 0;

  let rafId = null;
  let lastTs = 0;
  let onTickCallback = null;
  let onCompleteCallback = null;

  function configureLevel(levelId) {
    state.levelId = levelId;
    state.gear = 1;
    state.throttle = 35;
    state.coolant = 20;
    state.vent = 10;
    state.rpm = 1200;
    state.temp = 45;
    state.pressure = 30;
    state.score = 0;
    state.timeLeft = 90;
    state.holdProgress = 0;
    state.completed = false;
    state.shadowRpm = 1200;
    state.shadowGear = 1;
    state.shadowSynced = false;
    history = [];
    simTimeMs = 0;

    const bands = {
      1: [3500, 5500, 12],
      2: [4200, 5800, 15],
      3: [4800, 6200, 18],
      4: [5400, 6600, 20],
      5: [6000, 7100, 22],
    };
    const [min, max, hold] = bands[levelId] || bands[1];
    state.targetMin = min;
    state.targetMax = max;
    state.holdRequired = hold;
  }

  function step(dt) {
    if (!state.running || state.paused || state.completed) return;

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    simTimeMs += dt * 1000;

    const ratio = GEAR_RATIOS[state.gear] || 1;
    const targetRpm = (state.throttle / 100) * MAX_RPM * ratio * 0.88;
    state.rpm += (targetRpm - state.rpm) * Math.min(1, dt * 3.5);
    state.rpm = Math.max(0, Math.min(MAX_RPM, state.rpm));

    // Record snapshot for exact 3000 ms delayed shadow
    history.push({ t: simTimeMs, rpm: state.rpm, gear: state.gear });
    const targetTime = simTimeMs - SHADOW_DELAY_MS;
    while (history.length > 1 && history[1].t <= targetTime) {
      history.shift();
    }
    const shadowSnap = history[0];
    if (shadowSnap && simTimeMs >= SHADOW_DELAY_MS) {
      state.shadowRpm = shadowSnap.rpm;
      state.shadowGear = shadowSnap.gear;
    }

    const heatGen = (state.rpm / MAX_RPM) * 42 * dt;
    const cooling = (state.coolant / 100) * 32 * dt;
    state.temp = Math.max(20, Math.min(120, state.temp + heatGen - cooling));

    const pressureGen = (state.rpm / MAX_RPM) * 28 * dt + (state.temp > 85 ? 10 * dt : 0);
    const venting = (state.vent / 100) * 35 * dt;
    state.pressure = Math.max(10, Math.min(120, state.pressure + pressureGen - venting));

    const inRpmBand = state.rpm >= state.targetMin && state.rpm <= state.targetMax;
    const shadowInBand = state.shadowRpm >= state.targetMin && state.shadowRpm <= state.targetMax;
    const safeThermal = state.temp < 95 && state.pressure < 95;
    state.shadowSynced = inRpmBand && shadowInBand;

    if (state.shadowSynced && safeThermal) {
      state.holdProgress += dt;
      state.score += Math.round(120 * dt);
      if (state.holdProgress >= state.holdRequired) {
        state.completed = true;
        if (onCompleteCallback) onCompleteCallback(state);
      }
    }
  }

  function loop(ts) {
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    step(dt);
    if (onTickCallback) onTickCallback(state);
    if (state.running) {
      rafId = requestAnimationFrame(loop);
    }
  }

  return {
    state,
    onTick(cb) {
      onTickCallback = cb;
    },
    onComplete(cb) {
      onCompleteCallback = cb;
    },
    setGear(gear) {
      state.gear = gear;
    },
    setLever(name, value) {
      if (name in state) state[name] = Number(value);
    },
    setPaused(paused) {
      state.paused = paused;
    },
    onEnterCockpit(levelId = 1) {
      configureLevel(levelId);
      state.running = true;
      state.paused = false;
      lastTs = 0;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    onExitCockpit() {
      state.running = false;
      cancelAnimationFrame(rafId);
    },
  };
}
