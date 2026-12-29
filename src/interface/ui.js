/**
 * Interface controller for MAGMA TACHOMETER.
 * Handles main menu navigation, modal panels, and screen transitions.
 */
export function initInterface(engine) {
  const screenTitle = document.getElementById("screen-title");
  const screenCockpit = document.getElementById("screen-cockpit");
  const stateBadge = document.getElementById("game-state-badge");

  const btnStartGame = document.getElementById("btn-start-game");
  const btnLevels = document.getElementById("btn-levels");
  const btnSettings = document.getElementById("btn-settings");
  const btnHowToPlay = document.getElementById("btn-how-to-play");
  const btnAchievements = document.getElementById("btn-achievements");
  const btnQuit = document.getElementById("btn-quit");
  const btnBackTitle = document.getElementById("btn-back-title");

  const modal = document.getElementById("menu-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const btnCloseModal = document.getElementById("btn-close-modal");

  function showScreen(target) {
    screenTitle.classList.toggle("screen-active", target === "title");
    screenCockpit.classList.toggle("screen-active", target === "cockpit");
    stateBadge.textContent = target === "cockpit" ? "PREVIEW" : "STANDBY";
  }

  function openModal(title, htmlContent) {
    modalTitle.textContent = title;
    modalBody.innerHTML = htmlContent;
    modal.hidden = false;
  }

  function closeModal() {
    modal.hidden = true;
  }

  btnStartGame.addEventListener("click", () => {
    showScreen("cockpit");
    engine.onEnterCockpit();
  });

  btnLevels.addEventListener("click", () => {
    openModal(
      "Levels Select",
      "<p>Sector selection will appear here once gameplay levels are implemented.</p>"
    );
  });

  btnSettings.addEventListener("click", () => {
    openModal(
      "Settings",
      "<p>Audio, visual effects, and control bindings will be configured here.</p>"
    );
  });

  btnHowToPlay.addEventListener("click", () => {
    openModal(
      "How to Play",
      "<p>Monitor the Magma Tachometer, regulate thermal pressure, and prevent core overload.</p>"
    );
  });

  btnAchievements.addEventListener("click", () => {
    openModal(
      "Achievements",
      "<p>Forge milestones and survival badges will be tracked here.</p>"
    );
  });

  btnQuit.addEventListener("click", () => {
    openModal(
      "Quit",
      "<p>Session ended. You may close this browser tab to exit.</p>"
    );
  });

  btnCloseModal.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  btnBackTitle.addEventListener("click", () => {
    showScreen("title");
    engine.onExitCockpit();
  });
}
