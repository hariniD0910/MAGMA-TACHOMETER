import { GearRoutingSystem } from '../game/gearRoutingSystem.js';
import { SequenceManager } from '../game/sequenceManager.js';
import { ChainReactionSystem, REACTION_STATE } from '../game/chainReactionSystem.js';
import { LEVEL_OUTCOME } from './level1.js';

/**
 * Level 3: Obsidian Clockwork Empire Controller.
 * Gear-routing puzzle + sequential activation order + deterministic chain reaction.
 */
export class Level3Controller {
  constructor(rpmConfig) {
    this.rpmConfig = rpmConfig;
    this.gearRouting = new GearRoutingSystem();
    this.sequence = new SequenceManager(['l3-fw-1', 'l3-fw-2', 'l3-fw-3']);
    this.chainReaction = new ChainReactionSystem({
      stageCount: 3,
      stageDuration: 1.0,
      maxFaults: 3,
    });

    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;
    this.lastNetworkValidation = { valid: false, reason: 'Configure gear routes.' };

    this.uiRects = {
      routeABtn: null,
      routeBBtn: null,
      engageBtn: null,
      triggerBtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };
  }

  init({ machineManager = null } = {}) {
    this.gearRouting.reset();
    if (machineManager) {
      this.gearRouting.applyToGearSystem(machineManager.gearSystem);
    }
    this.sequence.reset(['l3-fw-1', 'l3-fw-2', 'l3-fw-3']);
    this.chainReaction.reset();
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;
    this.lastNetworkValidation = { valid: false, reason: 'Configure gear routes.' };
  }

  canRouteGears(playerController) {
    return (
      Boolean(playerController) &&
      playerController.state === 'IDLE' &&
      playerController.currentStationId === 'st-router'
    );
  }

  engageCurrentStationInSequence(playerController, machineManager) {
    if (!playerController || playerController.state !== 'IDLE') {
      return { ok: false, message: 'Stop at a flywheel station first.' };
    }

    const stationToStep = {
      'st-west': 'l3-fw-1',
      'st-north': 'l3-fw-2',
      'st-east': 'l3-fw-3',
    };

    const stepId = stationToStep[playerController.currentStationId];
    if (!stepId) {
      return { ok: false, message: 'Move to FW-WEST, FW-NORTH, or FW-EAST to engage.' };
    }

    const res = this.sequence.recordActivation(stepId);
    if (res.ok && stepId === 'l3-fw-1' && machineManager) {
      machineManager.setMachineActive('l3-fw-1', true);
    }
    return res;
  }

  triggerConsoleReaction(playerController, machineManager) {
    if (!playerController || playerController.state !== 'IDLE' || playerController.currentStationId !== 'st-console') {
      return { ok: false, reason: 'NOT_AT_CONSOLE' };
    }

    const validation = this.gearRouting.validateNetwork(
      machineManager.flywheelSystem,
      machineManager.gearSystem,
      this.rpmConfig
    );
    this.lastNetworkValidation = validation;

    return this.chainReaction.trigger({
      networkValid: validation.valid,
      sequenceReady: this.sequence.isSequenceComplete(),
    });
  }

  update(dt, gameState) {
    if (this.outcome !== LEVEL_OUTCOME.PLAYING || dt <= 0) {
      return;
    }

    const { machineManager, heatSystem, playerController, input } = gameState;

    // Keyboard shortcuts at ROUTER
    if (input && this.canRouteGears(playerController)) {
      if (input.wasKeyPressed('Comma')) {
        this.gearRouting.cycleRouteA(machineManager.gearSystem);
      } else if (input.wasKeyPressed('Period')) {
        this.gearRouting.cycleRouteB(machineManager.gearSystem);
      }
    }

    // Validate gear network
    this.lastNetworkValidation = this.gearRouting.validateNetwork(
      machineManager.flywheelSystem,
      machineManager.gearSystem,
      this.rpmConfig
    );

    // Advance chain reaction
    this.chainReaction.update(dt, {
      networkValid: this.lastNetworkValidation.valid && !heatSystem.overheated,
    });

    // Win check
    if (this.chainReaction.state === REACTION_STATE.COMPLETE && this.lastNetworkValidation.valid) {
      this.outcome = LEVEL_OUTCOME.WON;
      this.outcomeReason = 'Clockwork gear network stabilized and chain reaction completed!';
      return;
    }

    // Lose check: unrecoverable chain faults or critical overheat
    if (this.chainReaction.isUnrecoverable()) {
      this.outcome = LEVEL_OUTCOME.LOST;
      this.outcomeReason = 'Unrecoverable chain reaction failure (max faults exceeded).';
      return;
    }

    if (heatSystem.overheated && heatSystem.heat >= heatSystem.maxHeat) {
      this.criticalOverheatTimer += dt;
      if (this.criticalOverheatTimer >= 0.6) {
        this.outcome = LEVEL_OUTCOME.LOST;
        this.outcomeReason = 'Critical clockwork overheat failure (100% heat).';
      }
    } else {
      this.criticalOverheatTimer = 0;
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

    if (this._hit(px, py, this.uiRects.routeABtn)) {
      if (this.canRouteGears(gameState.playerController)) {
        this.gearRouting.cycleRouteA(gameState.machineManager.gearSystem);
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.routeBBtn)) {
      if (this.canRouteGears(gameState.playerController)) {
        this.gearRouting.cycleRouteB(gameState.machineManager.gearSystem);
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.engageBtn)) {
      const res = this.engageCurrentStationInSequence(
        gameState.playerController,
        gameState.machineManager
      );
      audio?.[res.ok ? 'playSelect' : 'playBack']();
      return true;
    }

    if (this._hit(px, py, this.uiRects.triggerBtn)) {
      const res = this.triggerConsoleReaction(
        gameState.playerController,
        gameState.machineManager
      );
      audio?.[res.ok ? 'playSelect' : 'playBack']();
      return true;
    }

    return false;
  }

  render(ctx, pointer, logicalWidth, logicalHeight, playerController = null) {
    this.uiRects = {
      routeABtn: null,
      routeBBtn: null,
      engageBtn: null,
      triggerBtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };

    this._renderClockworkPanel(ctx, pointer, playerController);

    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      this._renderOutcomeModal(ctx, pointer, logicalWidth, logicalHeight);
    }
  }

  _renderClockworkPanel(ctx, pointer, playerController) {
    const x = 24;
    const y = 116;
    const w = 414;
    const h = 232;

    const canRoute = this.canRouteGears(playerController);
    const atFlywheel =
      playerController?.state === 'IDLE' &&
      ['st-west', 'st-north', 'st-east'].includes(playerController.currentStationId);
    const atConsole =
      playerController?.state === 'IDLE' &&
      playerController.currentStationId === 'st-console';

    const presetA = this.gearRouting.getRouteAPreset();
    const presetB = this.gearRouting.getRouteBPreset();
    const chain = this.chainReaction.getSnapshot();

    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('CLOCKWORK GEAR ROUTING & CHAIN REACTION', x + 16, y + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = canRoute ? '#7ee787' : '#bfa188';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(canRoute ? 'ROUTER UNLOCKED' : 'GO TO ROUTER TO EDIT GEARS', x + w - 16, y + 24);

    // Route A & B Buttons
    const rA = { x: x + 16, y: y + 38, w: 382, h: 28 };
    const rB = { x: x + 16, y: y + 72, w: 382, h: 28 };
    this.uiRects.routeABtn = rA;
    this.uiRects.routeBBtn = rB;
    this._drawBtn(ctx, rA, `Route A (West→North): ${presetA.label} (,)`, pointer, canRoute);
    this._drawBtn(ctx, rB, `Route B (North→East): ${presetB.label} (.)`, pointer, canRoute);

    // Network Validation Line
    ctx.textAlign = 'left';
    ctx.fillStyle = this.lastNetworkValidation.valid ? '#7ee787' : '#ffd17a';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(this.lastNetworkValidation.reason, x + 16, y + 120);

    // Activation Sequence Status
    ctx.fillStyle = this.sequence.lastError ? '#ff8c7a' : '#d8bfa6';
    ctx.fillText(
      `Seq (${this.sequence.completedSteps.length}/3): ${this.sequence.lastFeedback}`,
      x + 16,
      y + 140
    );

    // Engage & Trigger Console Buttons
    const engBtn = { x: x + 16, y: y + 154, w: 184, h: 32 };
    const trgBtn = { x: x + 214, y: y + 154, w: 184, h: 32 };
    this.uiRects.engageBtn = engBtn;
    this.uiRects.triggerBtn = trgBtn;
    this._drawBtn(ctx, engBtn, 'Engage Flywheel Step', pointer, atFlywheel);
    this._drawBtn(ctx, trgBtn, 'Trigger Chain Reaction', pointer, atConsole);

    // Chain Reaction Progress
    ctx.textAlign = 'left';
    ctx.fillStyle =
      chain.state === REACTION_STATE.COMPLETE
        ? '#7ee787'
        : chain.state === REACTION_STATE.FAULTED
          ? '#ff8c7a'
          : '#f0b66d';
    ctx.fillText(
      `Chain [${chain.state}] Stage ${chain.currentStage}/${chain.stageCount} | Faults ${chain.faultCount}/${chain.maxFaults}`,
      x + 16,
      y + 212
    );

    ctx.restore();
  }

  _renderOutcomeModal(ctx, pointer, logicalWidth, logicalHeight) {
    const won = this.outcome === LEVEL_OUTCOME.WON;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 3, 2, 0.72)';
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    const w = 480;
    const h = 240;
    const x = (logicalWidth - w) / 2;
    const y = (logicalHeight - h) / 2;

    ctx.fillStyle = 'rgba(18, 11, 9, 0.96)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = won ? '#7ee787' : '#ff5f56';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#7ee787' : '#ff8c7a';
    ctx.font = '800 25px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(won ? 'CLOCKWORK NETWORK COMPLETE' : 'CLOCKWORK NETWORK FAILURE', logicalWidth / 2, y + 52);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.outcomeReason, logicalWidth / 2, y + 92);

    const restartRect = { x: x + 48, y: y + 150, w: 180, h: 42 };
    const menuRect = { x: x + w - 228, y: y + 150, w: 180, h: 42 };
    this.uiRects.outcomeRestartBtn = restartRect;
    this.uiRects.outcomeMenuBtn = menuRect;

    this._drawBtn(ctx, restartRect, won ? 'Replay Level 3' : 'Retry Level 3', pointer, true);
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
