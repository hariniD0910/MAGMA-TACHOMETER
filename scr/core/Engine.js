/**
 * Core 2D Canvas Engine:
 * - 1280x720 logical resolution
 * - Responsive viewport scaling preserving 16:9 aspect ratio
 * - Main requestAnimationFrame loop with clamped delta-time
 */
export class Engine {
  constructor({ canvas, config, input, errorReporter, sceneManager }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.config = config;
    this.input = input;
    this.errorReporter = errorReporter;
    this.sceneManager = sceneManager;

    this.logicalWidth = config.DISPLAY.LOGICAL_WIDTH;
    this.logicalHeight = config.DISPLAY.LOGICAL_HEIGHT;
    this.maxDeltaTime = config.DISPLAY.MAX_DELTA_TIME;

    this.running = false;
    this.rafId = null;
    this.lastTimestamp = 0;

    this.metrics = {
      fps: 0,
      deltaTime: 0,
      elapsedTime: 0,
      frameCount: 0,
      viewportWidth: 0,
      viewportHeight: 0,
      displayScale: 1,
    };

    this._fpsAccum = 0;
    this._fpsFrames = 0;

    this._onResize = this.resize.bind(this);
    this._onTick = this._tick.bind(this);
  }

  init() {
    if (!this.ctx) {
      throw new Error('Unable to acquire 2D rendering context from canvas.');
    }

    this.canvas.width = this.logicalWidth;
    this.canvas.height = this.logicalHeight;

    this.resize();
    window.addEventListener('resize', this._onResize);
    this.input.attach();
  }

  resize() {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const scale = Math.min(
      viewportWidth / this.logicalWidth,
      viewportHeight / this.logicalHeight
    );

    const cssWidth = Math.max(1, Math.floor(this.logicalWidth * scale));
    const cssHeight = Math.max(1, Math.floor(this.logicalHeight * scale));

    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;

    this.metrics.viewportWidth = viewportWidth;
    this.metrics.viewportHeight = viewportHeight;
    this.metrics.displayScale = scale;
  }

  start() {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this._onTick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.input.detach();
  }

  _tick(timestamp) {
    if (!this.running) {
      return;
    }

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDelta, 0), this.maxDeltaTime);

    this.metrics.deltaTime = dt;
    this.metrics.elapsedTime += dt;
    this.metrics.frameCount += 1;

    this._fpsAccum += rawDelta;
    this._fpsFrames += 1;
    if (this._fpsAccum >= 0.5) {
      this.metrics.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsAccum = 0;
      this._fpsFrames = 0;
    }

    try {
      this.sceneManager.update(dt);
      this.ctx.fillStyle = this.config.DISPLAY.BACKGROUND_COLOR;
      this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
      this.sceneManager.render(this.ctx);
    } catch (err) {
      this.errorReporter.reportError(
        err instanceof Error ? err.message : String(err),
        'GameLoop'
      );
    } finally {
      this.input.endFrame();
    }

    this.rafId = requestAnimationFrame(this._onTick);
  }
}
