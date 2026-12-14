import { EnergyDistributor } from '../game/energyDistributor.js';
import { LavaSurgeSystem } from '../game/lavaSurgeSystem.js';
import { LevelObjectiveManager } from '../game/levelObjectiveManager.js';
import { RpmController } from '../game/rpmController.js';
import { HeatSystem } from '../game/heatSystem.js';
import { LEVEL_OUTCOME } from './level1.js';

/**
 * Level 2: Ashen Rift Valley Controller.
 * Manages two independent but energy-linked flywheel assemblies (A & B),
 * limited energy distribution at Station C, lava surges, and Shared Bridge activation at Station D.
 */
export class Level2Controller {
  constructor(rpmConfig, heatConfig) {
    this.rpmConfig = rpmConfig;
    this.heatConfig = heatConfig;

    this.energyDistributor = new EnergyDistributor({
      totalSupply: 100,
      minPerSystem: 20,
      maxPerSystem: 80,
      initialAllocationA: 65,
    });

    this.systemA = {
      rpm: new RpmController(rpmConfig),
      heat: new HeatSystem(heatConfig, rpmConfig),
      criticalTimer: 0,
    };
    this.systemB = {
      rpm: new RpmController(rpmConfig),
      heat: new HeatSystem(heatConfig, rpmConfig),
      criticalTimer: 0,
    };

    this.lavaSurgeSystem = null;
    this.objectiveManager = new LevelObjectiveManager({ holdDuration: 3.0 });

    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.bridgeActivated = false;

    this.uiRects = {
      shiftToBBtn: null,
      shiftToABtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };
  }

  init({ surgeDefs = [], hazardManager = null, pathManager = null, machineManager = null } = {}) {
    this.energyDistributor.reset(65);
    this.systemA.rpm.reset(0);
    this.systemA.heat.reset();
    this.systemA.criticalTimer = 0;
    this.systemB.rpm.reset(0);
    this.systemB.heat.reset();
    this.systemB.criticalTimer = 0;

    if (!this.lavaSurgeSystem) {
      this.lavaSurgeSystem = new LavaSurgeSystem({ hazardManager, pathManager });
    } else {
      this.lavaSurgeSystem.hazardManager = hazardManager;
      this.lavaSurgeSystem.pathManager = pathManager;
    }
    this.lavaSurgeSystem.loadSurges(surgeDefs);

    if (machineManager) {
      this._syncInitialDrive(machineManager);
    }

    this.objectiveManager.reset(3.0);
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.bridgeActivated = false;
  }

  _syncInitialDrive(machineManager) {
    const mA = machineManager.getMachine('l2-asm-a-driver');
    const mB = machineManager.getMachine('l2-asm-b-driver');
    if (mA) {
      const baseA = mA.active && !mA.locked ? mA.leverPosition * (160 + mA.gearRatio * 85) : 0;
      this.systemA.rpm.reset(baseA * this.energyDistributor.getPowerFactorA());
    }
    if (mB) {
      const baseB = mB.active && !mB.locked ? mB.leverPosition * (160 + mB.gearRatio * 85) : 0;
      this.systemB.rpm.reset(baseB * this.energyDistributor.getPowerFactorB());
    }
  }

  setPaused(paused) {
    if (this.lavaSurgeSystem) {
      this.lavaSurgeSystem.setPaused(paused);
    }
  }

  canRedistributeEnergy(playerController) {
    return (
      Boolean(playerController) &&
      playerController.state === 'IDLE' &&
      playerController.currentStationId === 'st-c'
    );
  }

  update(dt, gameState) {
    if (this.outcome !== LEVEL_OUTCOME.PLAYING || dt <= 0) {
      return;
    }

    const { machineManager, input } = gameState;

    if (this.lavaSurgeSystem) {
      this.lavaSurgeSystem.update(dt);
    }

    // Keyboard shortcuts at ST-C: Comma (<) shifts energy to A, Period (>) shifts to B
    if (input && this.canRedistributeEnergy(gameState.playerController)) {
      if (input.wasKeyPressed('Comma')) {
        this.energyDistributor.shiftToA(5);
      } else if (input.wasKeyPressed('Period')) {
        this.energyDistributor.shiftToB(5);
      }
    }

    // Independent RPM & Heat updates linked by EnergyDistributor
    const mA = machineManager.getMachine('l2-asm-a-driver');
    const mB = machineManager.getMachine('l2-asm-b-driver');
    const mBridge = machineManager.getMachine('l2-bridge-drive');

    const baseA = mA && mA.active && !mA.locked ? mA.leverPosition * (160 + mA.gearRatio * 85) : 0;
    const baseB = mB && mB.active && !mB.locked ? mB.leverPosition * (160 + mB.gearRatio * 85) : 0;

    this.systemA.rpm.setDriveRpm(baseA * this.energyDistributor.getPowerFactorA());
    this.systemB.rpm.setDriveRpm(baseB * this.energyDistributor.getPowerFactorB());

    this.systemA.rpm.update(dt);
    this.systemB.rpm.update(dt);
    this.systemA.heat.update(dt, this.systemA.rpm.currentRpm);
    this.systemB.heat.update(dt, this.systemB.rpm.currentRpm);

    // Lose condition: either system reaches unrecoverable overheat (100% for 0.6s)
    for (const [label, sys] of [
      ['Assembly A', this.systemA],
      ['Assembly B', this.systemB],
    ]) {
      if (sys.heat.overheated && sys.heat.heat >= sys.heat.maxHeat) {
        sys.criticalTimer += dt;
        if (sys.criticalTimer >= 0.6) {
          this.outcome = LEVEL_OUTCOME.LOST;
          this.outcomeReason = `${label} suffered critical overheat failure (100% heat).`;
          return;
        }
      } else {
        sys.criticalTimer = 0;
      }
    }

    // Check dual-system target conditions & Shared Bridge activation
    const aReady =
      Boolean(mA?.active) &&
      this.systemA.rpm.currentRpm >= this.rpmConfig.NORMAL_MIN &&
      this.systemA.rpm.currentRpm <= this.rpmConfig.NORMAL_MAX &&
      !this.systemA.heat.overheated;

    const bReady =
      Boolean(mB?.active) &&
      this.systemB.rpm.currentRpm >= this.rpmConfig.NORMAL_MIN &&
      this.systemB.rpm.currentRpm <= this.rpmConfig.NORMAL_MAX &&
      !this.systemB.heat.overheated;

    const bridgeReady = Boolean(mBridge?.active);

    const obj = this.objectiveManager.update(dt, [
      { id: 'sys-a', label: 'Assembly A (400–800 RPM)', met: aReady },
      { id: 'sys-b', label: 'Assembly B (400–800 RPM)', met: bReady },
      { id: 'bridge', label: 'Shared Bridge Drive Active', met: bridgeReady },
    ]);

    if (obj.completed) {
      this.bridgeActivated = true;
      this.outcome = LEVEL_OUTCOME.WON;
      this.outcomeReason = 'Both assemblies stabilized and Shared Bridge activated!';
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

    if (this._hit(px, py, this.uiRects.shiftToABtn)) {
      if (this.canRedistributeEnergy(gameState.playerController)) {
        this.energyDistributor.shiftToA(5);
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.shiftToBBtn)) {
      if (this.canRedistributeEnergy(gameState.playerController)) {
        this.energyDistributor.shiftToB(5);
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    return false;
  }

  render(ctx, pointer, logicalWidth, logicalHeight, playerController = null) {
    this.uiRects = {
      shiftToBBtn: null,
      shiftToABtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };

    this._renderDualSystemPanel(ctx, pointer, playerController);

    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      this._renderOutcomeModal(ctx, pointer, logicalWidth, logicalHeight);
    }
  }

  _renderDualSystemPanel(ctx, pointer, playerController) {
    const x = 24;
    const y = 116;
    const w = 414;
    const h = 210;

    const dist = this.energyDistributor.getSnapshot();
    const obj = this.objectiveManager.getSnapshot();
    const canDist = this.canRedistributeEnergy(playerController);

    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('ASHEN RIFT — DUAL ENERGY & LAVA SURGES', x + 16, y + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = canDist ? '#7ee787' : '#bfa188';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(canDist ? 'ST-C: ENERGY UNLOCKED' : 'GO TO ST-C TO SHIFT ENERGY', x + w - 16, y + 24);

    // Energy Bar
    const barX = x + 16;
    const barY = y + 36;
    const barW = w - 32;
    const barH = 14;
    const splitW = Math.round((dist.allocationA / dist.totalSupply) * barW);

    ctx.fillStyle = '#d97a36';
    ctx.fillRect(barX, barY, splitW, barH);
    ctx.fillStyle = '#4f8ec9';
    ctx.fillRect(barX + splitW, barY, barW - splitW, barH);
    ctx.strokeStyle = 'rgba(240, 182, 109, 0.5)';
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff2e2';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(
      `Energy Supply (${dist.totalSupply}): Sys A ${dist.allocationA}% (${dist.factorA.toFixed(2)}x) | Sys B ${dist.allocationB}% (${dist.factorB.toFixed(2)}x)`,
      x + 16,
      y + 66
    );

    // Energy Shift Buttons
    const btnA = { x: x + 16, y: y + 76, w: 184, h: 28 };
    const btnB = { x: x + 214, y: y + 76, w: 184, h: 28 };
    this.uiRects.shiftToABtn = btnA;
    this.uiRects.shiftToBBtn = btnB;
    this._drawBtn(ctx, btnA, '+5% Sys A / -5% Sys B (,)', pointer, canDist);
    this._drawBtn(ctx, btnB, '-5% Sys A / +5% Sys B (.)', pointer, canDist);

    // Assembly A & B Readouts
    const rpmA = Math.round(this.systemA.rpm.currentRpm);
    const rpmB = Math.round(this.systemB.rpm.currentRpm);
    const heatA = Math.round(this.systemA.heat.heat);
    const heatB = Math.round(this.systemB.heat.heat);

    ctx.textAlign = 'left';
    ctx.fillStyle = rpmA >= 400 && rpmA <= 800 ? '#7ee787' : '#ffd17a';
    ctx.fillText(`Assembly A: ${rpmA} RPM | Heat ${heatA}% [${this.systemA.rpm.getZone()}]`, x + 16, y + 124);

    ctx.fillStyle = rpmB >= 400 && rpmB <= 800 ? '#7ee787' : '#ffd17a';
    ctx.fillText(`Assembly B: ${rpmB} RPM | Heat ${heatB}% [${this.systemB.rpm.getZone()}]`, x + 16, y + 144);

    // Lava Surges summary
    const surges = this.lavaSurgeSystem ? this.lavaSurgeSystem.getAllSurges() : [];
    const surgeStr = surges.map((s) => `${s.label.split(' ')[0]}:${s.state}`).join(' | ');
    ctx.fillStyle = '#ff9f87';
    ctx.fillText(`Lava Surges: ${surgeStr || 'None'}`, x + 16, y + 166);

    // Bridge Stabilization Progress
    ctx.fillStyle = obj.holdTimer > 0 ? '#7ee787' : '#f0b66d';
    ctx.fillText(
      `Shared Bridge Stabilization: ${obj.holdTimer.toFixed(1)}s / ${obj.holdDuration.toFixed(1)}s (${obj.metCount}/${obj.totalCount})`,
      x + 16,
      y + 190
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
    ctx.fillText(won ? 'SHARED BRIDGE ACTIVATED' : 'DUAL-SYSTEM FAILURE', logicalWidth / 2, y + 52);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.outcomeReason, logicalWidth / 2, y + 92);

    const restartRect = { x: x + 48, y: y + 150, w: 180, h: 42 };
    const menuRect = { x: x + w - 228, y: y + 150, w: 180, h: 42 };
    this.uiRects.outcomeRestartBtn = restartRect;
    this.uiRects.outcomeMenuBtn = menuRect;

    this._drawBtn(ctx, restartRect, won ? 'Replay Level 2' : 'Retry Level 2', pointer, true);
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
