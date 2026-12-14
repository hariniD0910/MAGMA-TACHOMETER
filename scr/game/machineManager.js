import { createMachineInstance, syncMachineDerivedState } from './machineComponents.js';
import { FlywheelSystem } from './flywheelSystem.js';
import { GearSystem } from './gearSystem.js';
import { ShaftSystem } from './shaftSystem.js';

/**
 * Manages all mechanical machines and their coupled flywheel/gear/shaft assemblies.
 */
export class MachineManager {
  constructor(rpmConfig = null) {
    this.machines = new Map();
    this.orderedMachines = [];
    this.flywheelSystem = new FlywheelSystem(rpmConfig);
    this.gearSystem = new GearSystem();
    this.shaftSystem = new ShaftSystem();
  }

  loadMachines(machineDefs = [], assemblyDef = null) {
    this.machines.clear();
    this.orderedMachines = [];
    this.flywheelSystem.clear();
    this.gearSystem.clear();
    this.shaftSystem.clear();

    for (const def of machineDefs) {
      const instance = createMachineInstance(def);
      instance.isDriver = def.isDriver !== undefined ? Boolean(def.isDriver) : true;
      instance.direction = 1;
      this.machines.set(instance.id, instance);
      this.orderedMachines.push(instance);

      this.flywheelSystem.addFlywheel({
        id: instance.id,
        machineId: instance.id,
        isDriver: instance.isDriver,
        active: instance.active && !instance.locked,
        driveRpm: this._computeMachineDriveRpm(instance),
        inertia: def.inertia || 1.15,
      });
    }

    if (assemblyDef) {
      for (const shaftDef of assemblyDef.shafts || []) {
        if (
          this.flywheelSystem.getFlywheel(shaftDef.flywheelAId) &&
          this.flywheelSystem.getFlywheel(shaftDef.flywheelBId)
        ) {
          const res = this.shaftSystem.addShaft(shaftDef);
          if (res.ok) {
            this.flywheelSystem.getFlywheel(shaftDef.flywheelAId).connectedShaftIds.push(shaftDef.id);
            this.flywheelSystem.getFlywheel(shaftDef.flywheelBId).connectedShaftIds.push(shaftDef.id);
          }
        }
      }

      for (const gearDef of assemblyDef.gearConnections || []) {
        if (
          this.flywheelSystem.getFlywheel(gearDef.driverGear) &&
          this.flywheelSystem.getFlywheel(gearDef.drivenGear)
        ) {
          this.gearSystem.addGearConnection(gearDef);
        }
      }
    }

    this.flywheelSystem.propagate(this.gearSystem, this.shaftSystem, 0, true);
  }

  _computeMachineDriveRpm(machine) {
    if (!machine.active || machine.locked) {
      return 0;
    }
    return machine.leverPosition * (160 + machine.gearRatio * 85);
  }

  _syncFlywheelFromMachine(machine) {
    const fw = this.flywheelSystem.getFlywheel(machine.id);
    if (!fw) {
      return;
    }
    fw.active = machine.active && !machine.locked;
    fw.driveRpm = this._computeMachineDriveRpm(machine);
  }

  getMachine(id) {
    return this.machines.get(id) || null;
  }

  getAllMachines() {
    return this.orderedMachines;
  }

  getMachinesForStation(stationId) {
    return this.orderedMachines.filter((m) => m.stationId === stationId);
  }

  setMachineActive(machineId, active) {
    const machine = this.getMachine(machineId);
    if (!machine) {
      return { ok: false, message: 'Machine not found.' };
    }
    if (machine.locked) {
      return { ok: false, message: `${machine.name} is LOCKED and cannot be operated.` };
    }
    machine.active = Boolean(active);
    syncMachineDerivedState(machine);
    this._syncFlywheelFromMachine(machine);
    return {
      ok: true,
      machine,
      message: `${machine.name} ${machine.active ? 'ACTIVATED' : 'DEACTIVATED'} (${machine.status}).`,
    };
  }

  toggleMachine(machineId) {
    const machine = this.getMachine(machineId);
    if (!machine) {
      return { ok: false, message: 'Machine not found.' };
    }
    return this.setMachineActive(machineId, !machine.active);
  }

  setLeverPosition(machineId, leverPos) {
    const machine = this.getMachine(machineId);
    if (!machine) {
      return { ok: false, message: 'Machine not found.' };
    }
    if (machine.locked) {
      return { ok: false, message: `${machine.name} is LOCKED.` };
    }
    machine.leverPosition = Math.max(1, Math.min(3, Math.round(leverPos)));
    syncMachineDerivedState(machine);
    this._syncFlywheelFromMachine(machine);
    return {
      ok: true,
      machine,
      message: `${machine.name} lever set to Notch ${machine.leverPosition}.`,
    };
  }

  setGearRatio(machineId, gearRatio) {
    const machine = this.getMachine(machineId);
    if (!machine) {
      return { ok: false, message: 'Machine not found.' };
    }
    if (machine.locked) {
      return { ok: false, message: `${machine.name} is LOCKED.` };
    }
    machine.gearRatio = Math.max(1, Math.min(3, Math.round(gearRatio)));
    syncMachineDerivedState(machine);
    this._syncFlywheelFromMachine(machine);
    return {
      ok: true,
      machine,
      message: `${machine.name} gear ratio set to ${machine.gearRatio}:1.`,
    };
  }

  update(dt, governedRpm = null) {
    this.flywheelSystem.propagate(this.gearSystem, this.shaftSystem, dt);

    for (const m of this.orderedMachines) {
      const fw = this.flywheelSystem.getFlywheel(m.id);
      if (fw && fw.currentRpm > 0) {
        m.flywheelAngle = fw.angle;
        m.direction = fw.direction;
        m.shaftAngle = (m.shaftAngle + (fw.currentRpm / 120) * fw.direction * dt) % (Math.PI * 2);
      } else if (m.active && !m.locked) {
        const angularSpeed =
          typeof governedRpm === 'number' && governedRpm > 0
            ? (governedRpm / 180) * (0.7 + m.gearRatio * 0.25)
            : (1.2 + m.leverPosition * 0.9) * m.gearRatio;
        m.flywheelAngle = (m.flywheelAngle + angularSpeed * dt) % (Math.PI * 2);
        m.shaftAngle = (m.shaftAngle + angularSpeed * 1.5 * dt) % (Math.PI * 2);
      }
    }
  }
}
