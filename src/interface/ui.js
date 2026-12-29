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
}
