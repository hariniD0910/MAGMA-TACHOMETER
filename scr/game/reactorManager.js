import { ReactorStageManager } from './reactorStageManager.js';
import { FinalSynchronization } from './finalSynchronization.js';

export const BETA_GEAR_PRESETS = Object.freeze([
  Object.freeze({ label: 'Disconnected', driverTeeth: 20, drivenTeeth: 20, connected: false }),
  Object.freeze({ label: '1:1 (20T:20T)', driverTeeth: 20, drivenTeeth: 20, connected: true }),
  Object.freeze({ label: '3:2 (24T:16T)', driverTeeth: 24, drivenTeeth: 16, connected: true }),
  Object.freeze({ label: '2:1 Overdrive (30T:15T)', driverTeeth: 30, drivenTeeth: 15, connected: true }),
]);

/**
 * Coordinates the 5-stage Primordial Caldera Reactor lifecycle.
 */
export class ReactorManager {
  constructor(rpmConfig) {
    this.rpmConfig = rpmConfig;
    this.stageManager = new ReactorStageManager();
    this.finalSync = new FinalSynchronization({ requiredDuration: 3.0 });

    this.betaGearIndex = 0;
    this.sawVentActivity = false;
    this.reachedTachSafely = false;
  }

  init(machineManager = null) {
    this.stageManager.init();
    this.finalSync.reset(3.0);
    this.betaGearIndex = 0;
    this.sawVentActivity = false;
    this.reachedTachSafely = false;
    if (machineManager) {
      this.applyBetaGear(machineManager);
    }
  }

  restartCurrentStage(heatSystem = null) {
    this.stageManager.restartCurrentStage();
    this.finalSync.reset(3.0);
    const cur = this.stageManager.getCurrentStage();
    if (cur && cur.number === 4) {
      this.sawVentActivity = false;
      this.reachedTachSafely = false;
    }
    if (heatSystem && heatSystem.overheated) {
      heatSystem.heat = Math.min(heatSystem.heat, 40);
      heatSystem.overheated = false;
    }
  }

  cycleBetaGear(machineManager) {
    this.betaGearIndex = (this.betaGearIndex + 1) % BETA_GEAR_PRESETS.length;
    this.applyBetaGear(machineManager);
    return BETA_GEAR_PRESETS[this.betaGearIndex];
  }

  setBetaGearPreset(index, machineManager) {
    this.betaGearIndex = ((index % BETA_GEAR_PRESETS.length) + BETA_GEAR_PRESETS.length) % BETA_GEAR_PRESETS.length;
    this.applyBetaGear(machineManager);
    return BETA_GEAR_PRESETS[this.betaGearIndex];
  }

  applyBetaGear(machineManager) {
    const preset = BETA_GEAR_PRESETS[this.betaGearIndex];
    const conn = machineManager.gearSystem.getConnection('gr-l5-beta');
    if (conn) {
      conn.driverTeeth = preset.driverTeeth;
      conn.drivenTeeth = preset.drivenTeeth;
      conn.gearRatio = preset.driverTeeth / preset.drivenTeeth;
      conn.connected = preset.connected;
      machineManager.flywheelSystem.propagate(
        machineManager.gearSystem,
        machineManager.shaftSystem,
        0,
        true
      );
    }
  }

  getBetaGearPreset() {
    return BETA_GEAR_PRESETS[this.betaGearIndex];
  }

  update(dt, {
    machineManager,
    heatSystem,
    stabilitySystem,
    ventSystem,
    shadowSystem,
    playerController,
    hazardManager,
  }) {
    if (dt <= 0) {
      return { synchronized: false };
    }

    const stage = this.stageManager.getCurrentStage();
    if (!stage) {
      return { synchronized: this.finalSync.synchronized };
    }

    const fwPrimary = machineManager.flywheelSystem.getFlywheel('l5-primary');
    const fwAlpha = machineManager.flywheelSystem.getFlywheel('l5-alpha');
    const fwBeta = machineManager.flywheelSystem.getFlywheel('l5-beta');
    const fwCore = machineManager.flywheelSystem.getFlywheel('l5-core');

    const inRange = (fw) =>
      fw &&
      fw.currentRpm >= this.rpmConfig.NORMAL_MIN &&
      fw.currentRpm <= this.rpmConfig.NORMAL_MAX;

    if (stage.number === 1) {
      if (inRange(fwPrimary)) {
        this.stageManager.stageHoldTimer += dt;
        if (this.stageManager.stageHoldTimer >= 0.8) {
          this.stageManager.completeCurrentStage();
        }
      } else {
        this.stageManager.stageHoldTimer = 0;
      }
    } else if (stage.number === 2) {
      if (inRange(fwPrimary) && inRange(fwAlpha)) {
        this.stageManager.stageHoldTimer += dt;
        if (this.stageManager.stageHoldTimer >= 0.8) {
          this.stageManager.completeCurrentStage();
        }
      } else {
        this.stageManager.stageHoldTimer = 0;
      }
    } else if (stage.number === 3) {
      const conn = machineManager.gearSystem.getConnection('gr-l5-beta');
      if (
        conn?.connected &&
        inRange(fwAlpha) &&
        inRange(fwBeta) &&
        fwBeta.direction === -fwAlpha.direction
      ) {
        this.stageManager.stageHoldTimer += dt;
        if (this.stageManager.stageHoldTimer >= 0.8) {
          this.stageManager.completeCurrentStage();
        }
      } else {
        this.stageManager.stageHoldTimer = 0;
      }
    } else if (stage.number === 4) {
      const vent = ventSystem.getVent('vent-l5-core');
      if (vent && vent.state !== 'DORMANT') {
        this.sawVentActivity = true;
      }
      const atTach =
        playerController.state === 'IDLE' &&
        playerController.currentStationId === 'st-tach';
      const noShadowContact =
        !hazardManager || !hazardManager.activeHazards.has('shadow-hazard');

      if (atTach && shadowSystem?.active && noShadowContact) {
        this.reachedTachSafely = true;
      }

      if (this.sawVentActivity && this.reachedTachSafely) {
        this.stageManager.completeCurrentStage();
      }
    } else if (stage.number === 5) {
      const sync = this.finalSync.evaluate(dt, {
        flywheels: [fwPrimary, fwAlpha, fwBeta, fwCore],
        shafts: machineManager.shaftSystem.getAllShafts(),
        gears: machineManager.gearSystem.getAllConnections(),
        rpmConfig: this.rpmConfig,
        heatSystem,
        stabilitySystem,
      });

      if (sync.synchronized) {
        this.stageManager.completeCurrentStage();
        return { synchronized: true };
      }
    }

    return { synchronized: this.finalSync.synchronized };
  }
}
