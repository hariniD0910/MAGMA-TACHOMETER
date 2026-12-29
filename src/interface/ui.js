/**
 * Interface controller for MAGMA TACHOMETER.
 * Connects every main menu button to its dedicated screen with smooth transitions
 * and working navigation back to the main menu.
 */
export function initInterface(engine) {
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
      engine.onEnterCockpit();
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

  // Interactive Volcanic Level Selection Map (Level 1 unlocked by default)
  const levels = [
    { id: 1, tag: "SECTOR 01", name: "Basalt Foundry", desc: "Baseline thermal pressure. Ideal for calibration.", status: "unlocked", x: "9%", y: "70%" },
    { id: 2, tag: "SECTOR 02", name: "Magma Conduit", desc: "Rising core surges and unstable vents.", status: "locked", x: "30%", y: "52%" },
    { id: 3, tag: "SECTOR 03", name: "Ash Spire", desc: "High-altitude ash storms and rapid cooling.", status: "locked", x: "51%", y: "43%" },
    { id: 4, tag: "SECTOR 04", name: "Obsidian Crucible", desc: "Extreme RPM load. Zero margin for error.", status: "locked", x: "72%", y: "60%" },
    { id: 5, tag: "SECTOR 05", name: "Caldera Core", desc: "Heart of the volcano. Maximum thermal output.", status: "locked", x: "91%", y: "32%" },
  ];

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

  // Gameplay Interface Controls (Gears, Levers, Pause)
  const gearBtns = document.querySelectorAll(".gear-btn");
  gearBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      gearBtns.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
    });
  });

  const levers = [
    { input: "lever-throttle", output: "val-throttle" },
    { input: "lever-coolant", output: "val-coolant" },
    { input: "lever-vent", output: "val-vent" },
  ];
  levers.forEach(({ input, output }) => {
    const el = document.getElementById(input);
    const out = document.getElementById(output);
    if (el && out) {
      el.addEventListener("input", () => {
        out.textContent = `${el.value}%`;
      });
    }
  });

  const btnPause = document.getElementById("btn-pause");
  let isPaused = false;
  if (btnPause) {
    btnPause.addEventListener("click", () => {
      isPaused = !isPaused;
      btnPause.textContent = isPaused ? "Resume" : "Pause";
      stateBadge.textContent = isPaused ? "PAUSED" : "COCKPIT";
    });
  }

  renderLevelMap();
}
