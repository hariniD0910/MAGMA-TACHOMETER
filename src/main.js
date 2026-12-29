import { initInterface } from "./interface/ui.js";
import { createGameEngine } from "./game/engine.js";

document.addEventListener("DOMContentLoaded", () => {
  const engine = createGameEngine();
  initInterface(engine);
});
