import { LEVEL_OUTCOME } from './level1.js';

/**
 * Shared objective controller for the advanced Crystal Furnace through Eternal Core stages.
 * The player must activate every local machine and keep the network in its safe RPM band.
 */
export class AdvancedLevelController {
  constructor({ levelId, title, objective, holdSeconds = 3.5 }) {
    this.levelId = levelId;
    this.title = title;
    this.objective = objective;
    this.holdSeconds = holdSeconds;
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.stableSeconds = 0;
    this.overheatSeconds = 0;
    this.uiRects = { restart: null, menu: null };
  }

  init() {
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.stableSeconds = 0;
    this.overheatSeconds = 0;
    this.uiRects = { restart: null, menu: null };
  }

  update(dt, gameState) {
    if (this.outcome !== LEVEL_OUTCOME.PLAYING || dt <= 0) return;

    const { machineManager, rpmConfig } = gameState;
    const machines = machineManager.getAllMachines();
    const allActive = machines.length > 1 && machines.every((machine) => machine.active && !machine.locked);
    const wheelStates = machines.map((machine) => machineManager.flywheelSystem.getFlywheel(machine.id));
    const anyWheelCritical = wheelStates.some((wheel) =>
      !wheel || wheel.heat >= 100 || wheel.currentRpm >= rpmConfig.CRITICAL
    );
    const allInBand = machines.length > 1 && wheelStates.every((wheel) =>
      wheel &&
      wheel.currentRpm >= rpmConfig.NORMAL_MIN &&
      wheel.currentRpm <= rpmConfig.NORMAL_MAX &&
      wheel.heat < 85
    );

    // Advanced objectives use each connected flywheel's own thermal state.
    // The scene-wide RPM combines all active machines and is not a valid local
    // overheating signal for these multi-branch networks.
    if (anyWheelCritical) {
      this.overheatSeconds += dt;
      if (this.overheatSeconds >= 0.8) {
        this.outcome = LEVEL_OUTCOME.LOST;
        this.outcomeReason = 'A flywheel overheated. Reduce its load and try again.';
        return;
      }
    } else {
      this.overheatSeconds = 0;
    }

    if (allActive && allInBand) {
      this.stableSeconds += dt;
      if (this.stableSeconds >= this.holdSeconds) {
        this.outcome = LEVEL_OUTCOME.WON;
        this.outcomeReason = `${this.title} stabilized. The objective is complete!`;
      }
    } else {
      this.stableSeconds = 0;
    }
  }

  isPointInUi(px, py) {
    if (this.outcome === LEVEL_OUTCOME.PLAYING) return false;
    return Object.values(this.uiRects).some((r) => r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
  }

  handleClick(px, py, _gameState, { onRestart, onMenu, audio } = {}) {
    if (this.outcome === LEVEL_OUTCOME.PLAYING) return false;
    if (this._hit(px, py, this.uiRects.restart)) {
      audio?.playSelect();
      onRestart?.();
      return true;
    }
    if (this._hit(px, py, this.uiRects.menu)) {
      audio?.playBack();
      onMenu?.();
      return true;
    }
    return true;
  }

  render(ctx, pointer, width, height) {
    this.uiRects = { restart: null, menu: null };
    ctx.save();
    ctx.fillStyle = 'rgba(15, 9, 7, 0.91)';
    ctx.fillRect(24, 116, 414, 116);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 116, 414, 116);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`LEVEL ${this.levelId} — ${this.title.toUpperCase()}`, 40, 140);
    ctx.fillStyle = '#fff2e2';
    ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.objective, 40, 164);
    ctx.fillStyle = '#d8bfa6';
    ctx.fillText(`Stability window: ${this.stableSeconds.toFixed(1)} / ${this.holdSeconds.toFixed(1)} sec`, 40, 188);
    ctx.fillStyle = '#bfa188';
    ctx.fillText('Activate each station machine; keep every flywheel in the safe RPM band.', 40, 212);
    ctx.restore();

    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      const won = this.outcome === LEVEL_OUTCOME.WON;
      ctx.save();
      ctx.fillStyle = 'rgba(6, 3, 2, 0.76)';
      ctx.fillRect(0, 0, width, height);
      const w = 500, h = 238, x = (width - w) / 2, y = (height - h) / 2;
      ctx.fillStyle = 'rgba(18, 11, 9, 0.97)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = won ? '#7ee787' : '#ff5f56';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = won ? '#7ee787' : '#ff8c7a';
      ctx.font = '800 23px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(won ? 'NETWORK STABILIZED' : 'NETWORK OVERHEATED', width / 2, y + 52);
      ctx.fillStyle = '#fff2e2';
      ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(this.outcomeReason, width / 2, y + 88);
      const restart = { x: x + 48, y: y + 150, w: 180, h: 42 };
      const menu = { x: x + w - 228, y: y + 150, w: 180, h: 42 };
      this.uiRects.restart = restart;
      this.uiRects.menu = menu;
      this._drawButton(ctx, restart, won ? 'Replay Level' : 'Retry Level', pointer);
      this._drawButton(ctx, menu, 'Main Menu', pointer);
      ctx.restore();
    }
  }

  _drawButton(ctx, rect, label, pointer) {
    const hover = this._hit(pointer.x, pointer.y, rect);
    ctx.fillStyle = hover ? 'rgba(156, 88, 38, 0.94)' : 'rgba(38, 22, 16, 0.92)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = hover ? '#ffbe73' : '#b8763e';
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e8';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 4);
  }

  _hit(px, py, rect) {
    return Boolean(rect && px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h);
  }
}
