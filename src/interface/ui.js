import { createAudioSystem } from "./audio.js";

/**
 * Interface controller for MAGMA TACHOMETER.
 * Connects every main menu button to its dedicated screen with smooth transitions
 * and working navigation back to the main menu.
 */
export function initInterface(engine, worldRenderer) {
  const audio = createAudioSystem();
  const stateBadge = document.getElementById("game-state-badge");

  const screens = {
    title: { el: document.getElementById("screen-title"), badge: "MAIN MENU" },
    cockpit: { el: document.getElementById("screen-cockpit"), badge: "COCKPIT" },
    levels: { el: document.getElementById("screen-levels"), badge: "LEVELS" },
    settings: { el: document.getElementById("screen-settings"), badge: "SETTINGS" },
    howToPlay: { el: document.getElementById("screen-how-to-play"), badge: "HOW TO PLAY" },
    achievements: { el: document.getElementById("screen-achievements"), badge: "ACHIEVEMENTS" },
    quit: { el: document.getElementById("screen-quit"), badge: "EXIT" },
  };

  let currentScreen = "title";

  function showScreen(targetKey) {
    if (!screens[targetKey]) return;
    const prev = currentScreen;
    currentScreen = targetKey;

    Object.entries(screens).forEach(([key, screen]) => {
      screen.el.classList.toggle("screen-active", key === targetKey);
    });

    stateBadge.textContent = screens[targetKey].badge;

    if (targetKey === "cockpit") {
      worldRenderer?.setEnvironment(selectedLevelId);
      engine.onEnterCockpit(selectedLevelId);
    } else if (prev === "cockpit") {
      engine.onExitCockpit();
    }
  }

  // Main menu buttons
  document.getElementById("btn-start-game").addEventListener("click", () => showScreen("cockpit"));
  document.getElementById("btn-levels").addEventListener("click", () => showScreen("levels"));
  document.getElementById("btn-settings").addEventListener("click", () => showScreen("settings"));
  document.getElementById("btn-how-to-play").addEventListener("click", () => showScreen("howToPlay"));
  document.getElementById("btn-achievements").addEventListener("click", () => showScreen("achievements"));
  document.getElementById("btn-quit").addEventListener("click", () => showScreen("quit"));

  // Back to Main Menu buttons (on cockpit and all sub-screens)
  document.getElementById("btn-back-title").addEventListener("click", () => showScreen("title"));
  document.querySelectorAll(".btn-back-menu").forEach((btn) => {
    btn.addEventListener("click", () => showScreen("title"));
  });

  // Escape key returns to Main Menu from any sub-screen
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && currentScreen !== "title") {
      showScreen("title");
    }
  });

  // Interactive Volcanic Level Selection Map (Level 1 unlocked by default, saved in localStorage)
  const STORAGE_KEY = "magma_tachometer_progress";
  const levels = [
    { id: 1, tag: "SECTOR 01", name: "The Awakening Forge", desc: "Warm ember foundry with slow-turning gears and steady thermal pressure.", status: "unlocked", x: "9%", y: "70%" },
    { id: 2, tag: "SECTOR 02", name: "The Molten Chamber", desc: "Rising core surges and unstable vents.", status: "locked", x: "30%", y: "52%" },
    { id: 3, tag: "SECTOR 03", name: "The Pressure Vault", desc: "High-pressure steam and rapid cooling.", status: "locked", x: "51%", y: "43%" },
    { id: 4, tag: "SECTOR 04", name: "The Eruption Engine", desc: "Extreme RPM load. Zero margin for error.", status: "locked", x: "72%", y: "60%" },
    { id: 5, tag: "SECTOR 05", name: "The Final Core Drive", desc: "Heart of the volcano. Maximum thermal output.", status: "locked", x: "91%", y: "32%" },
  ];

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      levels.forEach((lvl) => {
        if (saved[lvl.id]) lvl.status = saved[lvl.id];
      });
    } catch (_) {
      // Ignore storage errors
    }
  }

  function saveProgress() {
    try {
      const data = {};
      levels.forEach((lvl) => {
        data[lvl.id] = lvl.status;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      // Ignore storage errors
    }
  }

  loadProgress();

  let selectedLevelId = 1;
  const mapNodesEl = document.getElementById("map-nodes");
  const selectedTagEl = document.getElementById("selected-level-tag");
  const selectedNameEl = document.getElementById("selected-level-name");
  const selectedDescEl = document.getElementById("selected-level-desc");
  const btnLaunchLevel = document.getElementById("btn-launch-level");

  function renderLevelMap() {
    mapNodesEl.innerHTML = "";
    levels.forEach((lvl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `map-node is-${lvl.status}${lvl.id === selectedLevelId ? " is-selected" : ""}`;
      btn.style.left = lvl.x;
      btn.style.top = lvl.y;
      btn.disabled = lvl.status === "locked";
      btn.setAttribute("aria-label", `${lvl.name} (${lvl.status})`);

      btn.innerHTML = `
        <span class="map-node-dot">${lvl.status === "completed" ? "✓" : lvl.id}</span>
        <span class="map-node-label">${lvl.name}</span>
        <span class="map-node-status">${lvl.status}</span>
      `;

      btn.addEventListener("click", () => {
        if (lvl.status === "locked") return;
        selectedLevelId = lvl.id;
        // Settings: Volume, Music, SFX, Fullscreen
  const settingVolume = document.getElementById("setting-volume");
  const settingMusic = document.getElementById("setting-music");
  const settingSfx = document.getElementById("setting-sfx");
  const btnFullscreen = document.getElementById("btn-fullscreen");

  if (settingVolume) {
    settingVolume.addEventListener("input", () => audio.setVolume(Number(settingVolume.value)));
  }
  if (settingMusic) {
    settingMusic.addEventListener("change", () => audio.setMusicEnabled(settingMusic.checked));
  }
  if (settingSfx) {
    settingSfx.addEventListener("change", () => audio.setSfxEnabled(settingSfx.checked));
  }
  if (btnFullscreen) {
    btnFullscreen.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  // Achievements System (saved in localStorage)
  const ACH_KEY = "magma_tachometer_achievements";
  const achievements = [
    { id: "first_ignition", title: "First Ignition", desc: "Complete Sector 1: The Awakening Forge.", unlocked: false },
    { id: "steady_hand", title: "Steady Hand", desc: "Complete a sector with Stability Bonus 400+.", unlocked: false },
    { id: "shadow_master", title: "Shadow Master", desc: "Achieve Rank S on any volcanic sector.", unlocked: false },
    { id: "forge_conqueror", title: "Forge Conqueror", desc: "Complete all 5 sectors and achieve Victory.", unlocked: false },
  ];

  function loadAchievements() {
    try {
      const saved = JSON.parse(localStorage.getItem(ACH_KEY) || "{}");
      achievements.forEach((a) => {
        if (saved[a.id]) a.unlocked = true;
      });
    } catch (_) {}
  }

  function saveAchievements() {
    try {
      const data = {};
      achievements.forEach((a) => { data[a.id] = a.unlocked; });
      localStorage.setItem(ACH_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function renderAchievements() {
    const listEl = document.querySelector(".achievements-list");
    if (!listEl) return;
    listEl.innerHTML = achievements
      .map(
        (a) => `
      <div class="achievement-item">
        <span class="ach-badge">${a.unlocked ? "UNLOCKED" : "LOCKED"}</span>
        <div>
          <h4>${a.title}</h4>
          <p>${a.desc}</p>
        </div>
      </div>`
      )
      .join("");
  }

  loadAchievements();
  renderAchievements();

  document.addEventListener("pointerdown", () => audio.unlock(), { once: true });

  renderLevelMap();
      });

      mapNodesEl.appendChild(btn);
    });

    const active = levels.find((l) => l.id === selectedLevelId) || levels[0];
    selectedTagEl.textContent = `${active.tag} • ${active.status.toUpperCase()}`;
    selectedNameEl.textContent = active.name;
    selectedDescEl.textContent = active.desc;
  }

  btnLaunchLevel.addEventListener("click", () => {
    const active = levels.find((l) => l.id === selectedLevelId) || levels[0];
    const gpLevelInfo = document.getElementById("gp-level-info");
    if (gpLevelInfo) {
      gpLevelInfo.textContent = `0${active.id} • ${active.name}`;
    }
    showScreen("cockpit");
  });

  // Gameplay Interface Controls (Mouse + Keyboard for Gears & Levers)
  const gearBtns = document.querySelectorAll(".gear-btn");
  function selectGear(gearNum) {
    const clamped = Math.max(1, Math.min(4, gearNum));
    gearBtns.forEach((b) => {
      const active = Number(b.dataset.gear) === clamped;
      b.classList.toggle("is-active", active);
      if (active) {
        b.classList.remove("is-clunk");
        void b.offsetWidth;
        b.classList.add("is-clunk");
      }
    });
    engine.setGear(clamped);
    audio.playGear();
  }

  gearBtns.forEach((btn) => {
    btn.addEventListener("click", () => selectGear(Number(btn.dataset.gear)));
  });

  const levers = [
    { input: "lever-throttle", output: "val-throttle", key: "throttle" },
    { input: "lever-coolant", output: "val-coolant", key: "coolant" },
    { input: "lever-vent", output: "val-vent", key: "vent" },
  ];

  function updateLever(key, value) {
    const cfg = levers.find((l) => l.key === key);
    if (!cfg) return;
    const el = document.getElementById(cfg.input);
    const out = document.getElementById(cfg.output);
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    if (el) {
      el.value = clamped;
      const row = el.closest(".lever-control");
      if (row) {
        row.classList.add("is-engaged");
        clearTimeout(row._engageTimer);
        row._engageTimer = setTimeout(() => row.classList.remove("is-engaged"), 220);
      }
    }
    if (out) out.textContent = `${clamped}%`;
    engine.setLever(key, clamped);
    audio.playLever();
  }

  levers.forEach(({ input, key }) => {
    const el = document.getElementById(input);
    if (!el) return;
    el.addEventListener("input", () => updateLever(key, el.value));
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 4 : -4;
      updateLever(key, Number(el.value) + delta);
    }, { passive: false });
  });

  document.addEventListener("keydown", (e) => {
    if (currentScreen !== "cockpit") return;
    const k = e.key.toLowerCase();
    if (["1", "2", "3", "4"].includes(k)) {
      selectGear(Number(k));
    } else if (k === "q") {
      selectGear(engine.state.gear - 1);
    } else if (k === "e") {
      selectGear(engine.state.gear + 1);
    } else if (k === "w" || e.key === "ArrowUp") {
      updateLever("throttle", engine.state.throttle + 5);
    } else if (k === "s" || e.key === "ArrowDown") {
      updateLever("throttle", engine.state.throttle - 5);
    } else if (k === "d") {
      updateLever("coolant", engine.state.coolant + 5);
    } else if (k === "a") {
      updateLever("coolant", engine.state.coolant - 5);
    } else if (k === "c") {
      updateLever("vent", engine.state.vent + 5);
    } else if (k === "z") {
      updateLever("vent", engine.state.vent - 5);
    }
  });

  const btnPause = document.getElementById("btn-pause");
  const pauseOverlay = document.getElementById("pause-overlay");
  const btnPauseResume = document.getElementById("btn-pause-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseSettings = document.getElementById("btn-pause-settings");
  const btnPauseMenu = document.getElementById("btn-pause-menu");

  let isPaused = false;
  function setPausedState(paused) {
    isPaused = paused;
    engine.setPaused(paused);
    if (btnPause) btnPause.textContent = paused ? "Resume" : "Pause";
    if (pauseOverlay) pauseOverlay.hidden = !paused;
    stateBadge.textContent = paused ? "PAUSED" : "COCKPIT";
  }

  if (btnPause) {
    btnPause.addEventListener("click", () => setPausedState(!isPaused));
  }
  if (btnPauseResume) {
    btnPauseResume.addEventListener("click", () => setPausedState(false));
  }
  if (btnPauseRestart) {
    btnPauseRestart.addEventListener("click", () => {
      setPausedState(false);
      engine.onEnterCockpit(selectedLevelId);
    });
  }
  if (btnPauseSettings) {
    btnPauseSettings.addEventListener("click", () => {
      setPausedState(true);
      showScreen("settings");
    });
  }
  if (btnPauseMenu) {
    btnPauseMenu.addEventListener("click", () => {
      setPausedState(false);
      showScreen("title");
    });
  }

  document.addEventListener("keydown", (e) => {
    if (currentScreen === "cockpit" && e.key.toLowerCase() === "p") {
      setPausedState(!isPaused);
    }
  });

  const tachNeedle = document.getElementById("tach-needle");
  const shadowNeedle = document.getElementById("shadow-needle");
  const shadowStatusEl = document.getElementById("shadow-status");
  const rpmValueEl = document.getElementById("rpm-value");
  const gaugeRingEl = document.querySelector(".gauge-ring");
  const gpTimerEl = document.getElementById("gp-timer");
  const gpScoreEl = document.getElementById("gp-score");
  const gpObjectiveEl = document.getElementById("gp-objective");
  const indCore = document.getElementById("ind-core");
  const indPressure = document.getElementById("ind-pressure");
  const indValve = document.getElementById("ind-valve");
  const indOverload = document.getElementById("ind-overload");
  const hazardBanner = document.getElementById("hazard-banner");
  const hazardText = document.getElementById("hazard-text");
  const resultOverlay = document.getElementById("level-result-overlay");
  const resultTitle = document.getElementById("result-title");
  const resultSubtitle = document.getElementById("result-subtitle");
  const btnRetryLevel = document.getElementById("btn-retry-level");
  const btnNextLevel = document.getElementById("btn-next-level");

  if (btnRetryLevel) {
    btnRetryLevel.addEventListener("click", () => {
      if (resultOverlay) resultOverlay.hidden = true;
      engine.onEnterCockpit(selectedLevelId);
    });
  }
  if (btnNextLevel) {
    btnNextLevel.addEventListener("click", () => {
      if (resultOverlay) resultOverlay.hidden = true;
      if (selectedLevelId < 5) selectedLevelId += 1;
      // Settings: Volume, Music, SFX, Fullscreen
  const settingVolume = document.getElementById("setting-volume");
  const settingMusic = document.getElementById("setting-music");
  const settingSfx = document.getElementById("setting-sfx");
  const btnFullscreen = document.getElementById("btn-fullscreen");

  if (settingVolume) {
    settingVolume.addEventListener("input", () => audio.setVolume(Number(settingVolume.value)));
  }
  if (settingMusic) {
    settingMusic.addEventListener("change", () => audio.setMusicEnabled(settingMusic.checked));
  }
  if (settingSfx) {
    settingSfx.addEventListener("change", () => audio.setSfxEnabled(settingSfx.checked));
  }
  if (btnFullscreen) {
    btnFullscreen.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  // Achievements System (saved in localStorage)
  const ACH_KEY = "magma_tachometer_achievements";
  const achievements = [
    { id: "first_ignition", title: "First Ignition", desc: "Complete Sector 1: The Awakening Forge.", unlocked: false },
    { id: "steady_hand", title: "Steady Hand", desc: "Complete a sector with Stability Bonus 400+.", unlocked: false },
    { id: "shadow_master", title: "Shadow Master", desc: "Achieve Rank S on any volcanic sector.", unlocked: false },
    { id: "forge_conqueror", title: "Forge Conqueror", desc: "Complete all 5 sectors and achieve Victory.", unlocked: false },
  ];

  function loadAchievements() {
    try {
      const saved = JSON.parse(localStorage.getItem(ACH_KEY) || "{}");
      achievements.forEach((a) => {
        if (saved[a.id]) a.unlocked = true;
      });
    } catch (_) {}
  }

  function saveAchievements() {
    try {
      const data = {};
      achievements.forEach((a) => { data[a.id] = a.unlocked; });
      localStorage.setItem(ACH_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function renderAchievements() {
    const listEl = document.querySelector(".achievements-list");
    if (!listEl) return;
    listEl.innerHTML = achievements
      .map(
        (a) => `
      <div class="achievement-item">
        <span class="ach-badge">${a.unlocked ? "UNLOCKED" : "LOCKED"}</span>
        <div>
          <h4>${a.title}</h4>
          <p>${a.desc}</p>
        </div>
      </div>`
      )
      .join("");
  }

  loadAchievements();
  renderAchievements();

  document.addEventListener("pointerdown", () => audio.unlock(), { once: true });

  renderLevelMap();
      const active = levels.find((l) => l.id === selectedLevelId) || levels[0];
      const gpLevelInfo = document.getElementById("gp-level-info");
      if (gpLevelInfo) gpLevelInfo.textContent = `0${active.id} • ${active.name}`;
      engine.onEnterCockpit(selectedLevelId);
    });
  }

  engine.onTick((st) => {
    const rpm = Math.round(st.rpm);
    const angle = -120 + (rpm / 8000) * 240;
    const zone = rpm >= 6500 ? "zone-critical" : rpm >= 4600 ? "zone-warning" : "zone-safe";

    if (tachNeedle) tachNeedle.style.setProperty("--needle-angle", `${angle}deg`);
    if (shadowNeedle) {
      const shadowAngle = -120 + (Math.round(st.shadowRpm) / 8000) * 240;
      shadowNeedle.style.setProperty("--needle-angle", `${shadowAngle}deg`);
    }
    if (shadowStatusEl) {
      shadowStatusEl.textContent = st.shadowSynced ? "SHADOW SYNCED" : `SHADOW ${Math.round(st.shadowRpm)}`;
    }
    if (rpmValueEl) {
      rpmValueEl.textContent = String(rpm).padStart(4, "0");
      rpmValueEl.className = `readout-value ${zone}`;
    }
    if (gaugeRingEl) {
      gaugeRingEl.className = `gauge-ring ${zone}`;
    }

    if (gpTimerEl) {
      const mins = Math.floor(st.timeLeft / 60);
      const secs = Math.floor(st.timeLeft % 60);
      gpTimerEl.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    if (gpScoreEl) gpScoreEl.textContent = String(st.score).padStart(5, "0");
    if (gpObjectiveEl) {
      const pct = Math.min(100, Math.round((st.holdProgress / st.holdRequired) * 100));
      gpObjectiveEl.textContent = st.completed
        ? "SECTOR COMPLETE!"
        : `${st.objectiveLabel}: ${st.targetMin.toLocaleString()}–${st.targetMax.toLocaleString()} RPM (${pct}%)`;
    }

    if (resultOverlay) {
      if (st.completed) {
        resultOverlay.hidden = false;
        const isFinal = st.levelId >= 5;
        resultTitle.textContent = isFinal ? "VICTORY" : "LEVEL COMPLETED";
        resultTitle.className = "result-title";
        resultSubtitle.innerHTML = `
          <div class="result-rating">RANK ${st.rating}</div>
          <div>${isFinal ? "All 5 volcanic sectors mastered! The Final Core Drive is stabilized." : ""}</div>
          <div>Total Score: <strong>${st.score}</strong> (Stability +${st.stabilityScore} • Time +${st.timeBonus})</div>
          <div>Reward Unlocked: <strong>${st.reward}</strong></div>
        `;
        if (btnNextLevel) {
          btnNextLevel.hidden = isFinal;
          btnNextLevel.textContent = "Next Level";
        }
      } else if (st.failed) {
        resultOverlay.hidden = false;
        resultTitle.textContent = "SECTOR FAILED";
        resultTitle.className = "result-title is-fail";
        resultSubtitle.textContent = `${st.failReason}. Adjust Coolant, Vent, and Gears to survive.`;
        if (btnNextLevel) btnNextLevel.hidden = true;
      } else {
        resultOverlay.hidden = true;
      }
    }

    if (indCore) indCore.className = `ind-light ${st.temp > 95 ? "is-danger" : st.temp > 75 ? "is-warn" : "is-ok"}`;
    if (indPressure) indPressure.className = `ind-light ${st.pressure > 95 ? "is-danger" : st.pressure > 75 ? "is-warn" : "is-ok"}`;
    if (indValve) indValve.className = `ind-light ${st.vent > 25 ? "is-ok" : "is-warn"}`;
    if (indOverload) indOverload.className = `ind-light ${st.temp > 95 || st.pressure > 95 ? "is-danger" : ""}`;

    if (hazardBanner && hazardText) {
      if (st.hazardPhase === "none") {
        hazardBanner.hidden = true;
      } else if (st.hazardPhase === "warning") {
        hazardBanner.hidden = false;
        hazardBanner.className = "hazard-banner is-warning";
        hazardText.textContent = `⚠ WARNING: ${st.hazardType} IN ${st.hazardTimer.toFixed(1)}s`;
      } else {
        hazardBanner.hidden = false;
        hazardBanner.className = "hazard-banner is-active";
        hazardText.textContent = `🔥 HAZARD ACTIVE: ${st.hazardType} (${st.hazardTimer.toFixed(1)}s)`;
      }
    }
  });

  engine.onComplete((st) => {
    const lvl = levels.find((l) => l.id === st.levelId);
    if (lvl) lvl.status = "completed";
    const next = levels.find((l) => l.id === st.levelId + 1);
    if (next && next.status === "locked") next.status = "unlocked";
    saveProgress();
    // Settings: Volume, Music, SFX, Fullscreen
  const settingVolume = document.getElementById("setting-volume");
  const settingMusic = document.getElementById("setting-music");
  const settingSfx = document.getElementById("setting-sfx");
  const btnFullscreen = document.getElementById("btn-fullscreen");

  if (settingVolume) {
    settingVolume.addEventListener("input", () => audio.setVolume(Number(settingVolume.value)));
  }
  if (settingMusic) {
    settingMusic.addEventListener("change", () => audio.setMusicEnabled(settingMusic.checked));
  }
  if (settingSfx) {
    settingSfx.addEventListener("change", () => audio.setSfxEnabled(settingSfx.checked));
  }
  if (btnFullscreen) {
    btnFullscreen.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  // Achievements System (saved in localStorage)
  const ACH_KEY = "magma_tachometer_achievements";
  const achievements = [
    { id: "first_ignition", title: "First Ignition", desc: "Complete Sector 1: The Awakening Forge.", unlocked: false },
    { id: "steady_hand", title: "Steady Hand", desc: "Complete a sector with Stability Bonus 400+.", unlocked: false },
    { id: "shadow_master", title: "Shadow Master", desc: "Achieve Rank S on any volcanic sector.", unlocked: false },
    { id: "forge_conqueror", title: "Forge Conqueror", desc: "Complete all 5 sectors and achieve Victory.", unlocked: false },
  ];

  function loadAchievements() {
    try {
      const saved = JSON.parse(localStorage.getItem(ACH_KEY) || "{}");
      achievements.forEach((a) => {
        if (saved[a.id]) a.unlocked = true;
      });
    } catch (_) {}
  }

  function saveAchievements() {
    try {
      const data = {};
      achievements.forEach((a) => { data[a.id] = a.unlocked; });
      localStorage.setItem(ACH_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function renderAchievements() {
    const listEl = document.querySelector(".achievements-list");
    if (!listEl) return;
    listEl.innerHTML = achievements
      .map(
        (a) => `
      <div class="achievement-item">
        <span class="ach-badge">${a.unlocked ? "UNLOCKED" : "LOCKED"}</span>
        <div>
          <h4>${a.title}</h4>
          <p>${a.desc}</p>
        </div>
      </div>`
      )
      .join("");
  }

  loadAchievements();
  renderAchievements();

  document.addEventListener("pointerdown", () => audio.unlock(), { once: true });

  renderLevelMap();
  });

  // Settings: Volume, Music, SFX, Fullscreen
  const settingVolume = document.getElementById("setting-volume");
  const settingMusic = document.getElementById("setting-music");
  const settingSfx = document.getElementById("setting-sfx");
  const btnFullscreen = document.getElementById("btn-fullscreen");

  if (settingVolume) {
    settingVolume.addEventListener("input", () => audio.setVolume(Number(settingVolume.value)));
  }
  if (settingMusic) {
    settingMusic.addEventListener("change", () => audio.setMusicEnabled(settingMusic.checked));
  }
  if (settingSfx) {
    settingSfx.addEventListener("change", () => audio.setSfxEnabled(settingSfx.checked));
  }
  if (btnFullscreen) {
    btnFullscreen.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  // Achievements System (saved in localStorage)
  const ACH_KEY = "magma_tachometer_achievements";
  const achievements = [
    { id: "first_ignition", title: "First Ignition", desc: "Complete Sector 1: The Awakening Forge.", unlocked: false },
    { id: "steady_hand", title: "Steady Hand", desc: "Complete a sector with Stability Bonus 400+.", unlocked: false },
    { id: "shadow_master", title: "Shadow Master", desc: "Achieve Rank S on any volcanic sector.", unlocked: false },
    { id: "forge_conqueror", title: "Forge Conqueror", desc: "Complete all 5 sectors and achieve Victory.", unlocked: false },
  ];

  function loadAchievements() {
    try {
      const saved = JSON.parse(localStorage.getItem(ACH_KEY) || "{}");
      achievements.forEach((a) => {
        if (saved[a.id]) a.unlocked = true;
      });
    } catch (_) {}
  }

  function saveAchievements() {
    try {
      const data = {};
      achievements.forEach((a) => { data[a.id] = a.unlocked; });
      localStorage.setItem(ACH_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function renderAchievements() {
    const listEl = document.querySelector(".achievements-list");
    if (!listEl) return;
    listEl.innerHTML = achievements
      .map(
        (a) => `
      <div class="achievement-item">
        <span class="ach-badge">${a.unlocked ? "UNLOCKED" : "LOCKED"}</span>
        <div>
          <h4>${a.title}</h4>
          <p>${a.desc}</p>
        </div>
      </div>`
      )
      .join("");
  }

  loadAchievements();
  renderAchievements();

  document.addEventListener("pointerdown", () => audio.unlock(), { once: true });

  renderLevelMap();
}
