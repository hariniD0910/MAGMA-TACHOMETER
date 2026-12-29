import { initInterface } from "./interface/ui.js";
import { createGameEngine } from "./game/engine.js";
import { createWorldRenderer } from "./interface/worldRenderer.js";

document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("world-canvas");
  const worldRenderer = canvas ? createWorldRenderer(canvas) : null;
  const engine = createGameEngine();
  initInterface(engine, worldRenderer);
});
