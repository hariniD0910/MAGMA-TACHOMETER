import { MovingBridgeSystem } from '../game/movingBridgeSystem.js';
import { ShaftNetworkSystem } from '../game/shaftNetworkSystem.js';
import { RouteAccessManager } from '../game/routeAccessManager.js';
import { LevelObjectiveManager } from '../game/levelObjectiveManager.js';
import { LEVEL_OUTCOME } from './level1.js';

/**
 * Level 4: Shattered Magma Highlands Controller.
 * Moving mechanical bridges, reconfigurable shaft junctions, route accessibility updates,
 * and coupled flywheel stabilization across separated volcanic platforms.
 */
export class Level4Controller {
  constructor(rpmConfig) {
    this.rpmConfig = rpmConfig;
    this.bridgeSystem = new MovingBridgeSystem({ moveDuration: 0.7 });
    this.shaftNetwork = new ShaftNetworkSystem();
    this.routeAccess = new RouteAccessManager();
    this.objectiveManager = new LevelObjectiveManager({ holdDuration: 3.0 });

    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;

    this.uiRects = {
      bridgeABtn: null,
      bridgeBBtn: null,
      shaft1Btn: null,
      shaft2Btn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };
  }

  init({
    bridgeDefs = [],
    pathManager = null,
    stationManager = null,
    machineManager = null,
  } = {}) {
    this.routeAccess.pathManager = pathManager;
    this.routeAccess.stationManager = stationManager;

    this.bridgeSystem.loadBridges(bridgeDefs, pathManager);
    this.shaftNetwork.loadJunctions(
      [
        { id: 'j1', shaftId: 'sh-l4-j1', label: 'Shaft J1 (RIM ↔ ANVIL)', connected: false, required: true },
        { id: 'j2', shaftId: 'sh-l4-j2', label: 'Shaft J2 (ANVIL ↔ KILN)', connected: false, required: true },
      ],
      machineManager
    );

    this.objectiveManager.reset(3.0);
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;
  }

  canControlBridges(playerController) {
    return (
      Boolean(playerController) &&
      playerController.state === 'IDLE' &&
      playerController.currentStationId === 'st-bridge-ctrl'
    );
  }

  canControlJunctions(playerController) {
    return (
      Boolean(playerController) &&
      playerController.state === 'IDLE' &&
      playerController.currentStationId === 'st-junction'
    );
  }

  update(dt, gameState) {
    if (this.outcome !== LEVEL_OUTCOME.PLAYING || dt <= 0) {
      return;
    }

    const { machineManager, heatSystem, playerController, input } = gameState;

    this.bridgeSystem.update(dt);

    if (input) {
      if (this.canControlBridges(playerController)) {
        if (input.wasKeyPressed('Comma')) {
          this.bridgeSystem.cycleBridge('br-l4-a');
        } else if (input.wasKeyPressed('Period')) {
          this.bridgeSystem.cycleBridge('br-l4-b');
        }
      } else if (this.canControlJunctions(playerController)) {
        if (input.wasKeyPressed('Comma')) {
          this.shaftNetwork.toggleJunction('j1');
        } else if (input.wasKeyPressed('Period')) {
          this.shaftNetwork.toggleJunction('j2');
        }
      }
    }

    if (heatSystem.overheated && heatSystem.heat >= heatSystem.maxHeat) {
      this.criticalOverheatTimer += dt;
      if (this.criticalOverheatTimer >= 0.6) {
        this.outcome = LEVEL_OUTCOME.LOST;
        this.outcomeReason = 'Critical highland machinery overheat (100% heat).';
        return;
      }
    } else {
      this.criticalOverheatTimer = 0;
    }

    const fw1 = machineManager.flywheelSystem.getFlywheel('l4-fw-1');
    const fw2 = machineManager.flywheelSystem.getFlywheel('l4-fw-2');
    const fw3 = machineManager.flywheelSystem.getFlywheel('l4-fw-3');

    const shaftsReady = this.shaftNetwork.areAllRequiredConnected();
    const sealAccessible = this.routeAccess.isStationAccessible(
      playerController.currentStationId,
      'st-seal'
    );
    const flywheelsReady = [fw1, fw2, fw3].every(
      (fw) =>
        fw &&
        fw.currentRpm >= this.rpmConfig.NORMAL_MIN &&
        fw.currentRpm <= this.rpmConfig.NORMAL_MAX
    );

    const obj = this.objectiveManager.update(dt, [
      { id: 'shafts', label: 'Shaft J1 & J2 Connected', met: shaftsReady },
      { id: 'bridges', label: 'Seal Bridge Aligned', met: sealAccessible },
      { id: 'flywheels', label: 'FW1/FW2/FW3 (400–800 RPM)', met: flywheelsReady },
    ]);

    if (obj.completed) {
      this.outcome = LEVEL_OUTCOME.WON;
      this.outcomeReason = 'Highland bridges aligned, shaft network restored, and flywheels stabilized!';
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

    if (this._hit(px, py, this.uiRects.bridgeABtn)) {
      if (this.canControlBridges(gameState.playerController)) {
        this.bridgeSystem.cycleBridge('br-l4-a');
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.bridgeBBtn)) {
      if (this.canControlBridges(gameState.playerController)) {
        this.bridgeSystem.cycleBridge('br-l4-b');
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.shaft1Btn)) {
      if (this.canControlJunctions(gameState.playerController)) {
        this.shaftNetwork.toggleJunction('j1');
        audio?.playSelect();
      } else {
        audio?.playBack();
      }
      return true;
    }

    if (this._hit(px, py, this.uiRects.shaft2Btn)) {
      if (this.canControlJunctions(gameState.playerController)) {
        this.shaftNetwork.toggleJunction('j2');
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
      bridgeABtn: null,
      bridgeBBtn: null,
      shaft1Btn: null,
      shaft2Btn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };

    this._renderHighlandsPanel(ctx, pointer, playerController);

    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      this._renderOutcomeModal(ctx, pointer, logicalWidth, logicalHeight);
    }
  }

  _renderHighlandsPanel(ctx, pointer, playerController) {
    const x = 24;
    const y = 116;
    const w = 414;
    const h = 232;

    const canBridge = this.canControlBridges(playerController);
    const canShaft = this.canControlJunctions(playerController);
    const brA = this.bridgeSystem.getBridge('br-l4-a');
    const brB = this.bridgeSystem.getBridge('br-l4-b');
    const junctions = this.shaftNetwork.getAllJunctions();
    const obj = this.objectiveManager.getSnapshot();
    const sealAccessible = this.routeAccess.isStationAccessible(
      playerController?.currentStationId,
      'st-seal'
    );

    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('HIGHLANDS — BRIDGES & SHAFT JUNCTIONS', x + 16, y + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = sealAccessible ? '#7ee787' : '#ff9f87';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(sealAccessible ? 'SEAL: ACCESSIBLE' : 'SEAL: UNREACHABLE', x + w - 16, y + 24);

    // Bridge buttons (at ST-BRIDGE)
    const bARect = { x: x + 16, y: y + 36, w: 382, h: 28 };
    const bBRect = { x: x + 16, y: y + 70, w: 382, h: 28 };
    this.uiRects.bridgeABtn = bARect;
    this.uiRects.bridgeBBtn = bBRect;

    const brALabel = brA
      ? brA.moving
        ? 'North Span: MOVING...'
        : `North Span: ${brA.positions[brA.activePositionIndex]?.label} (,)`
      : 'Bridge A';
    const brBLabel = brB
      ? brB.moving
        ? 'Highland Span: MOVING...'
        : `Highland Span: ${brB.positions[brB.activePositionIndex]?.label} (.)`
      : 'Bridge B';

    this._drawBtn(ctx, bARect, brALabel, pointer, canBridge);
    this._drawBtn(ctx, bBRect, brBLabel, pointer, canBridge);

    // Shaft Junction buttons (at ST-JUNCTION)
    const j1 = junctions[0];
    const j2 = junctions[1];
    const s1Rect = { x: x + 16, y: y + 110, w: 382, h: 28 };
    const s2Rect = { x: x + 16, y: y + 144, w: 382, h: 28 };
    this.uiRects.shaft1Btn = s1Rect;
    this.uiRects.shaft2Btn = s2Rect;

    this._drawBtn(
      ctx,
      s1Rect,
      `${j1?.label || 'J1'}: ${j1?.connected ? 'CONNECTED' : 'DISCONNECTED'} (,)`,
      pointer,
      canShaft
    );
    this._drawBtn(
      ctx,
      s2Rect,
      `${j2?.label || 'J2'}: ${j2?.connected ? 'CONNECTED' : 'DISCONNECTED'} (.)`,
      pointer,
      canShaft
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = '#bfa188';
    ctx.font = '400 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Move to BRIDGE to align spans | Move to JUNCTION to couple shafts.', x + 16, y + 190);

    ctx.fillStyle = obj.holdTimer > 0 ? '#7ee787' : '#f0b66d';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(
      `Stabilization: ${obj.holdTimer.toFixed(1)}s / ${obj.holdDuration.toFixed(1)}s (${obj.metCount}/${obj.totalCount})`,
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
    ctx.fillText(won ? 'HIGHLAND NETWORK RESTORED' : 'HIGHLAND FAILURE', logicalWidth / 2, y + 52);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.outcomeReason, logicalWidth / 2, y + 92);

    const restartRect = { x: x + 48, y: y + 150, w: 180, h: 42 };
    const menuRect = { x: x + w - 228, y: y + 150, w: 180, h: 42 };
    this.uiRects.outcomeRestartBtn = restartRect;
    this.uiRects.outcomeMenuBtn = menuRect;

    this._drawBtn(ctx, restartRect, won ? 'Replay Level 4' : 'Retry Level 4', pointer, true);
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
