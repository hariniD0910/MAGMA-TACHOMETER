import { PLAYER_STATE } from './playerController.js';

/**
 * Coordinates station accessibility checks, machine selection, and lever/power operations.
 * Inaccessible stations (where player is not stopped) cannot be operated.
 */
export class StationInteraction {
  constructor({ machineManager, playerController }) {
    this.machineManager = machineManager;
    this.playerController = playerController;
    this.selectedMachineId = null;
    this.lastFeedback = '';
    this.lastError = false;
  }

  canOperateStation(stationId) {
    return (
      Boolean(stationId) &&
      this.playerController.state === PLAYER_STATE.IDLE &&
      this.playerController.currentStationId === stationId
    );
  }

  syncSelectionWithPlayer() {
    if (this.playerController.state !== PLAYER_STATE.IDLE) {
      return null;
    }
    const stationId = this.playerController.currentStationId;
    const machines = this.machineManager.getMachinesForStation(stationId);
    if (machines.length === 0) {
      this.selectedMachineId = null;
      return null;
    }
    const stillValid = machines.some((m) => m.id === this.selectedMachineId);
    if (!stillValid) {
      this.selectedMachineId = machines[0].id;
    }
    return this.getSelectedMachine();
  }

  getAccessibleMachines() {
    if (this.playerController.state !== PLAYER_STATE.IDLE) {
      return [];
    }
    return this.machineManager.getMachinesForStation(this.playerController.currentStationId);
  }

  getSelectedMachine() {
    if (!this.selectedMachineId) {
      return null;
    }
    return this.machineManager.getMachine(this.selectedMachineId);
  }

  selectMachine(machineId) {
    const machine = this.machineManager.getMachine(machineId);
    if (!machine) {
      return this._fail('Machine not found.');
    }
    if (!this.canOperateStation(machine.stationId)) {
      return this._fail(`Inaccessible: move to ${machine.stationId} to operate ${machine.name}.`);
    }
    this.selectedMachineId = machine.id;
    return this._succeed(`Selected ${machine.name}.`, machine);
  }

  cycleSelectedMachine() {
    const machines = this.getAccessibleMachines();
    if (machines.length === 0) {
      return this._fail('No interactive machinery at current station.');
    }
    const idx = machines.findIndex((m) => m.id === this.selectedMachineId);
    const next = machines[(idx + 1) % machines.length];
    this.selectedMachineId = next.id;
    return this._succeed(`Selected ${next.name}.`, next);
  }

  toggleSelectedPower() {
    const machine = this.syncSelectionWithPlayer();
    if (!machine) {
      return this._fail('No accessible machine at current position.');
    }
    if (!this.canOperateStation(machine.stationId)) {
      return this._fail('Cannot operate while moving or away from station.');
    }
    const res = this.machineManager.toggleMachine(machine.id);
    return res.ok ? this._succeed(res.message, res.machine) : this._fail(res.message);
  }

  setSelectedLever(leverPos) {
    const machine = this.syncSelectionWithPlayer();
    if (!machine) {
      return this._fail('No accessible machine at current position.');
    }
    if (!this.canOperateStation(machine.stationId)) {
      return this._fail('Cannot operate lever: station inaccessible.');
    }
    const res = this.machineManager.setLeverPosition(machine.id, leverPos);
    return res.ok ? this._succeed(res.message, res.machine) : this._fail(res.message);
  }

  setSelectedGear(gearRatio) {
    const machine = this.syncSelectionWithPlayer();
    if (!machine) {
      return this._fail('No accessible machine at current position.');
    }
    if (!this.canOperateStation(machine.stationId)) {
      return this._fail('Cannot shift gears: station inaccessible.');
    }
    const res = this.machineManager.setGearRatio(machine.id, gearRatio);
    return res.ok ? this._succeed(res.message, res.machine) : this._fail(res.message);
  }

  _succeed(message, machine = null) {
    this.lastFeedback = message;
    this.lastError = false;
    return { ok: true, message, machine };
  }

  _fail(message) {
    this.lastFeedback = message;
    this.lastError = true;
    return { ok: false, message };
  }
}
