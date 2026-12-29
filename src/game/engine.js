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
    failed: false,
    failReason: "",
    objectiveLabel: "",
    rating: "C",
    reward: "",
    stabilityScore: 0,
    timeBonus: 0,
    hazardType: null,
    hazardPhase: "none", // "none" | "warning" | "active"
    hazardTimer: 0,
    nextHazardIn: 10,
  };

  let history = [];
  let simTimeMs = 0;
  let stabilitySum = 0;
  let stabilitySamples = 0;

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
    state.failed = false;
    state.failReason = "";
    state.shadowRpm = 1200;
    state.shadowGear = 1;
    state.shadowSynced = false;
    state.hazardType = null;
    state.hazardPhase = "none";
    state.hazardTimer = 0;
    state.nextHazardIn = Math.max(6, 14 - levelId * 1.5);
    history = [];
    simTimeMs = 0;
    stabilitySum = 0;
    stabilitySamples = 0;
    state.rating = "C";
    state.reward = "";
    state.stabilityScore = 0;
    state.timeBonus = 0;

    const bands = {
      1: [3500, 5500, 12, 90, "Stabilize Forge"],
      2: [4200, 5800, 15, 85, "Sync Molten Conduit"],
      3: [4800, 6200, 18, 80, "Hold Vault Pressure"],
      4: [5400, 6600, 20, 75, "Tame Eruption Engine"],
      5: [6000, 7100, 22, 70, "Master Final Core Drive"],
    };
    const [min, max, hold, timeLimit, label] = bands[levelId] || bands[1];
    state.targetMin = min;
    state.targetMax = max;
    state.holdRequired = hold;
    state.timeLeft = timeLimit;
    state.objectiveLabel = label;
  }

  function step(dt) {
    if (!state.running || state.paused || state.completed || state.failed) return;

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      state.failed = true;
      state.failReason = "TIME EXPIRED";
      return;
    }
    simTimeMs += dt * 1000;

    // Progressive Hazard Scheduler (fair 2.5s warning before activation)
    const HAZARDS = ["PRESSURE SURGE", "OVERHEAT SPIKE", "UNSTABLE MACHINERY", "MAGMA ERUPTION", "CORE FRACTURE"];
    if (state.hazardPhase === "none") {
      state.nextHazardIn -= dt;
      if (state.nextHazardIn <= 0) {
        const poolSize = Math.min(HAZARDS.length, state.levelId + 1);
        state.hazardType = HAZARDS[Math.floor(Math.random() * poolSize)];
        state.hazardPhase = "warning";
        state.hazardTimer = 2.5;
      }
    } else if (state.hazardPhase === "warning") {
      state.hazardTimer -= dt;
      if (state.hazardTimer <= 0) {
        state.hazardPhase = "active";
        state.hazardTimer = 4.0 + state.levelId * 0.5;
      }
    } else if (state.hazardPhase === "active") {
      state.hazardTimer -= dt;
      if (state.hazardTimer <= 0) {
        state.hazardPhase = "none";
        state.hazardType = null;
        state.nextHazardIn = Math.max(5.5, 13 - state.levelId * 1.4);
      }
    }

    const ratio = GEAR_RATIOS[state.gear] || 1;
    let targetRpm = (state.throttle / 100) * MAX_RPM * ratio * 0.88;
    if (state.hazardPhase === "active" && state.hazardType === "UNSTABLE MACHINERY") {
      targetRpm += Math.sin(simTimeMs * 0.008) * 650;
    } else if (state.hazardPhase === "active" && state.hazardType === "CORE FRACTURE") {
      targetRpm += 500;
    }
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

    const hazardHeat = state.hazardPhase === "active" && (state.hazardType === "OVERHEAT SPIKE" || state.hazardType === "MAGMA ERUPTION") ? 14 * dt : 0;
    const hazardPressure = state.hazardPhase === "active" && (state.hazardType === "PRESSURE SURGE" || state.hazardType === "MAGMA ERUPTION" || state.hazardType === "CORE FRACTURE") ? 15 * dt : 0;

    const heatGen = (state.rpm / MAX_RPM) * 42 * dt + hazardHeat;
    const cooling = (state.coolant / 100) * 32 * dt;
    state.temp = Math.max(20, Math.min(120, state.temp + heatGen - cooling));

    const pressureGen = (state.rpm / MAX_RPM) * 28 * dt + (state.temp > 85 ? 10 * dt : 0) + hazardPressure;
    const venting = (state.vent / 100) * 35 * dt;
    state.pressure = Math.max(10, Math.min(120, state.pressure + pressureGen - venting));

    if (state.temp >= 120 || state.pressure >= 120) {
      state.failed = true;
      state.failReason = state.temp >= 120 ? "CORE MELTDOWN" : "CHAMBER RUPTURE";
      return;
    }

    const inRpmBand = state.rpm >= state.targetMin && state.rpm <= state.targetMax;
    const shadowInBand = state.shadowRpm >= state.targetMin && state.shadowRpm <= state.targetMax;
    const safeThermal = state.temp < 95 && state.pressure < 95;
    state.shadowSynced = inRpmBand && shadowInBand;

    // Track machine stability
    const thermalHealth = Math.max(0, 1 - Math.max(state.temp, state.pressure) / 120);
    stabilitySum += thermalHealth;
    stabilitySamples += 1;

    if (state.shadowSynced && safeThermal) {
      state.holdProgress += dt;
      state.score += Math.round(120 * dt);
      if (state.holdProgress >= state.holdRequired) {
        const avgStability = stabilitySamples > 0 ? stabilitySum / stabilitySamples : 0.5;
        state.stabilityScore = Math.round(avgStability * 500);
        state.timeBonus = Math.round(state.timeLeft * 25);
        state.score += state.stabilityScore + state.timeBonus;

        if (state.score >= 3000) {
          state.rating = "S";
          state.reward = "Obsidian Core Emblem";
        } else if (state.score >= 2200) {
          state.rating = "A";
          state.reward = "Magma Forge Crest";
        } else if (state.score >= 1500) {
          state.rating = "B";
          state.reward = "Ember Pressure Seal";
        } else {
          state.rating = "C";
          state.reward = "Spark Calibration Token";
        }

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
