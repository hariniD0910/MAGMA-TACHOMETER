/**
 * Interface controller for MAGMA TACHOMETER.
 * Handles screen transitions and HUD/gauge bindings without gameplay logic.
 */
export function initInterface(engine) {
  const screenTitle = document.getElementById("screen-title");
  const screenCockpit = document.getElementById("screen-cockpit");
  const btnEnterCockpit = document.getElementById("btn-enter-cockpit");
  const btnBackTitle = document.getElementById("btn-back-title");
  const stateBadge = document.getElementById("game-state-badge");

  function showScreen(target) {
    screenTitle.classList.toggle("screen-active", target === "title");
    screenCockpit.classList.toggle("screen-active", target === "cockpit");
    stateBadge.textContent = target === "cockpit" ? "PREVIEW" : "STANDBY";
  }

  btnEnterCockpit.addEventListener("click", () => {
    showScreen("cockpit");
    engine.onEnterCockpit();
  });

  btnBackTitle.addEventListener("click", () => {
    showScreen("title");
    engine.onExitCockpit();
  });
}
