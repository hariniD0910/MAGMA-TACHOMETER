import { ReactorManager } from '../game/reactorManager.js';
import { STAGE_STATUS } from '../game/reactorStageManager.js';
import { LEVEL_OUTCOME } from './level1.js';

/**
 * Level 5: Primordial Caldera Controller.
 * Multi-stage reactor synchronization across 5 connected stages,
 * stage & full restarts, and final cinematic completion sequence.
 */
export class Level5Controller {
  constructor(rpmConfig) {
    this.rpmConfig = rpmConfig;
    this.reactor = new ReactorManager(rpmConfig);

    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;
    this.cinematicTime = 0;

    this.uiRects = {
      gearBtn: null,
      retryStageBtn: null,
      restartLevelBtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };
  }

  init({ machineManager = null } = {}) {
    this.reactor.init(machineManager);
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;
    this.cinematicTime = 0;
  }

  canConfigureBetaGear(playerController) {
    return (
      Boolean(playerController) &&
      playerController.state === 'IDLE' &&
      (playerController.currentStationId === 'st-beta' ||
        playerController.currentStationId === 'st-tach')
    );
  }

  update(dt, gameState) {
    if (dt <= 0) {
      return;
    }

    if (this.outcome === LEVEL_OUTCOME.WON) {
      this.cinematicTime += dt;
      return;
    }

    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      return;
    }

    const { machineManager, heatSystem, playerController, input } = gameState;

    if (input && this.canConfigureBetaGear(playerController) && input.wasKeyPressed('Comma')) {
      this.reactor.cycleBetaGear(machineManager);
    }

    if (heatSystem.overheated && heatSystem.heat >= heatSystem.maxHeat) {
      this.criticalOverheatTimer += dt;
      if (this.criticalOverheatTimer >= 0.6) {
        this.outcome = LEVEL_OUTCOME.LOST;
        this.outcomeReason = 'Primordial Reactor suffered critical overheat failure (100% heat).';
        return;
      }
    } else {
      this.criticalOverheatTimer = 0;
    }

    const res = this.reactor.update(dt, gameState);
    if (res.synchronized) {
      this.outcome = LEVEL_OUTCOME.WON;
      this.outcomeReason = 'All 5 stages complete — Primordial Caldera synchronized!';
      this.cinematicTime = 0;
    }
  }

  isPointInUi(px, py) {
    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      return true;
    }
    return Object.values(this.uiRects).some(
      (r) => r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h
    );
  }

  handleClick(px, py, gameState, { onRestart, onMenu, audio }) {
    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      if (this._hit(px, py, this.uiRects.outcomeRestartBtn)) {
        audio?.playSelect();
        onRestart?.();
        return true;
      }
      if (this._hit(px, py, this.uiRects.outcomeMenuBtn)) {
        audio?.playBack();
        onMenu?.();
        return true;
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.gearBtn)) {
      if (this.canConfigureBetaGear(gameState.playerController)) {
        this.reactor.cycleBetaGear(gameState.machineManager);
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.retryStageBtn)) {
      this.reactor.restartCurrentStage(gameState.heatSystem);
      audio?.playSelect();
      return true;
    }

    if (this._hit(px, py, this.uiRects.restartLevelBtn)) {
      audio?.playSelect();
      onRestart?.();
      return true;
    }

    return false;
  }

  render(ctx, pointer, logicalWidth, logicalHeight, playerController = null) {
    this.uiRects = {
      gearBtn: null,
      retryStageBtn: null,
      restartLevelBtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };

    this._renderReactorPanel(ctx, pointer, playerController);

    if (this.outcome === LEVEL_OUTCOME.WON) {
      this._renderFinalCinematic(ctx, pointer, logicalWidth, logicalHeight);
    } else if (this.outcome === LEVEL_OUTCOME.LOST) {
      this._renderFailureModal(ctx, pointer, logicalWidth, logicalHeight);
    }
  }

  _renderReactorPanel(ctx, pointer, playerController) {
    const x = 24;
    const y = 116;
    const w = 414;
    const h = 236;

    const sm = this.reactor.stageManager;
    const stage = sm.getCurrentStage();
    const stages = sm.getAllStages();
    const sync = this.reactor.finalSync.getSnapshot();
    const canGear = this.canConfigureBetaGear(playerController);
    const gearPreset = this.reactor.getBetaGearPreset();

    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `PRIMORDIAL CALDERA — STAGE ${stage ? stage.number : 5} / ${stages.length}`,
      x + 16,
      y + 24
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#7ee787';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(`Completed: ${sm.getCompletedCount()}/${stages.length}`, x + w - 16, y + 24);

    // 5 Stage Pills
    const pillW = 70;
    stages.forEach((st, idx) => {
      const px = x + 16 + idx * 78;
      const py = y + 36;
      const isDone = st.status === STAGE_STATUS.COMPLETED;
      const isActive = st.status === STAGE_STATUS.ACTIVE;
      ctx.fillStyle = isDone
        ? 'rgba(46, 110, 62, 0.85)'
        : isActive
          ? 'rgba(156, 88, 38, 0.9)'
          : 'rgba(30, 18, 14, 0.85)';
      ctx.fillRect(px, py, pillW, 22);
      ctx.strokeStyle = isDone ? '#7ee787' : isActive ? '#ffbe73' : '#6e492e';
      ctx.strokeRect(px, py, pillW, 22);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff6e8';
      ctx.font = '700 11px Consolas, "Courier New", monospace';
      ctx.fillText(isDone ? `S${st.number} OK` : `S${st.number}`, px + pillW / 2, py + 15);
    });

    if (stage) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff2e2';
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(stage.title, x + 16, y + 80);

      ctx.fillStyle = '#d8bfa6';
      ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(stage.objective, x + 16, y + 100);
    }

    // Beta Gear Config Button (active at BETA or TACH)
    const gRect = { x: x + 16, y: y + 114, w: 382, h: 28 };
    this.uiRects.gearBtn = gRect;
    this._drawBtn(
      ctx,
      gRect,
      `Beta Gear Ratio (at BETA/TACH): ${gearPreset.label} (,)`,
      pointer,
      canGear
    );

    // Final Sync Hold Readout
    ctx.textAlign = 'left';
    ctx.fillStyle = sync.holdTimer > 0 ? '#7ee787' : '#f0b66d';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(
      `Final Sync Hold: ${sync.holdTimer.toFixed(1)}s / ${sync.requiredDuration.toFixed(1)}s`,
      x + 16,
      y + 164
    );

    // Stage Restart & Full Level Restart buttons
    const rStage = { x: x + 16, y: y + 184, w: 184, h: 32 };
    const rLevel = { x: x + 214, y: y + 184, w: 184, h: 32 };
    this.uiRects.retryStageBtn = rStage;
    this.uiRects.restartLevelBtn = rLevel;
    this._drawBtn(ctx, rStage, 'Restart Current Stage', pointer, true);
    this._drawBtn(ctx, rLevel, 'Full Level Restart', pointer, true);

    ctx.restore();
  }

  _renderFinalCinematic(ctx, pointer, logicalWidth, logicalHeight) {
    const t = this.cinematicTime;
    const cx = logicalWidth / 2;
    const cy = logicalHeight / 2;

    ctx.save();
    ctx.fillStyle = `rgba(10, 5, 4, ${Math.min(0.82, 0.35 + t * 0.35).toFixed(2)})`;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    // Expanding primordial bronze-gold reactor rings
    for (let i = 0; i < 4; i += 1) {
      const r = ((t * 90 + i * 75) % 300) + 40;
      const alpha = Math.max(0, 1 - r / 340) * 0.55;
      ctx.strokeStyle = `rgba(255, 198, 108, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.4, r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const w = 540;
    const h = 260;
    const x = cx - w / 2;
    const y = cy - h / 2;

    ctx.fillStyle = 'rgba(18, 11, 9, 0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffbe73';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffbe73';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('GOVERN THE FIRE. MASTER THE MACHINE.', cx, y + 40);

    ctx.fillStyle = '#7ee787';
    ctx.font = '800 28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PRIMORDIAL CALDERA SYNCHRONIZED', cx, y + 80);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('All 5 Stages Complete • Final Reactor Synchronized!', cx, y + 118);

    const restartRect = { x: x + 64, y: y + 178, w: 190, h: 42 };
    const menuRect = { x: x + w - 254, y: y + 178, w: 190, h: 42 };
    this.uiRects.outcomeRestartBtn = restartRect;
    this.uiRects.outcomeMenuBtn = menuRect;

    this._drawBtn(ctx, restartRect, 'Replay Level 5', pointer, true);
    this._drawBtn(ctx, menuRect, 'Main Menu', pointer, true);

    ctx.restore();
  }

  _renderFailureModal(ctx, pointer, logicalWidth, logicalHeight) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 3, 2, 0.72)';
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    const w = 480;
    const h = 240;
    const x = (logicalWidth - w) / 2;
    const y = (logicalHeight - h) / 2;

    ctx.fillStyle = 'rgba(18, 11, 9, 0.96)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ff5f56';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8c7a';
    ctx.font = '800 25px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('REACTOR CRITICAL FAILURE', logicalWidth / 2, y + 52);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.outcomeReason, logicalWidth / 2, y + 92);

    const restartRect = { x: x + 48, y: y + 150, w: 180, h: 42 };
    const menuRect = { x: x + w - 228, y: y + 150, w: 180, h: 42 };
    this.uiRects.outcomeRestartBtn = restartRect;
    this.uiRects.outcomeMenuBtn = menuRect;

    this._drawBtn(ctx, restartRect, 'Restart Level 5', pointer, true);
    this._drawBtn(ctx, menuRect, 'Main Menu', pointer, true);

    ctx.restore();
  }

  _drawBtn(ctx, rect, label, pointer, enabled = true) {
    const hovered = enabled && this._hit(pointer.x, pointer.y, rect);
    ctx.fillStyle = !enabled
      ? 'rgba(28, 18, 14, 0.6)'
      : hovered
        ? 'rgba(156, 88, 38, 0.92)'
        : 'rgba(38, 22, 16, 0.9)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = !enabled ? 'rgba(140, 100, 70, 0.3)' : hovered ? '#ffbe73' : '#b8763e';
    ctx.lineWidth = hovered ? 2 : 1.5;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    ctx.textAlign = 'center';
    ctx.fillStyle = enabled ? '#fff6e8' : '#7a6252';
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 4);
  }

  _hit(px, py, rect) {
    return Boolean(rect && px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h);
  }
}
