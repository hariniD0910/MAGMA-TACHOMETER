import { initInterface } from "./interface/ui.js";
import { createGameEngine } from "./game/engine.js";
import { createWorldRenderer } from "./interface/worldRenderer.js";

document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("world-canvas");
  if (canvas) {
    createWorldRenderer(canvas);
  }
  const engine = createGameEngine();
  initInterface(engine);
});
