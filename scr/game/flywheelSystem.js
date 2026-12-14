/**
 * Coupled Flywheel Assembly System.
 * Stores per-flywheel RPM, target RPM, redline, rotational direction, inertia, heat,
 * stability, and connected shaft IDs, and propagates changes through connected assemblies.
 */
export class FlywheelSystem {
  constructor(rpmConfig = null) {
    this.rpmConfig = rpmConfig || {
      TARGET: 650,
      REDLINE: 1000,
      CRITICAL: 1100,
      MAX: 1300,
      ACCEL_RATE: 340,
      DECEL_RATE: 220,
    };
    this.flywheels = new Map();
    this.orderedFlywheels = [];
  }

  clear() {
    this.flywheels.clear();
    this.orderedFlywheels = [];
  }

  addFlywheel({
    id,
    machineId = null,
    currentRpm = 0,
    targetRpm = this.rpmConfig.TARGET,
    redline = this.rpmConfig.REDLINE,
    direction = 1,
    inertia = 1.15,
    heat = 0,
    stability = 'Stable',
    connectedShaftIds = [],
    isDriver = false,
    active = false,
    driveRpm = 0,
  }) {
    if (!id) {
      return { ok: false, reason: 'INVALID_FLYWHEEL_ID' };
    }

    const flywheel = {
      id,
      machineId: machineId || id,
      currentRpm: Math.max(0, currentRpm),
      targetRpm,
      redline,
      direction: direction >= 0 ? 1 : -1,
      inertia: Math.max(0.25, inertia),
      heat: Math.max(0, Math.min(100, heat)),
      stability,
      connectedShaftIds: [...connectedShaftIds],
      isDriver: Boolean(isDriver),
      active: Boolean(active),
      driveRpm: Math.max(0, driveRpm),
      targetDriveRpm: isDriver && active ? Math.max(0, driveRpm) : 0,
      angle: 0,
    };

    this.flywheels.set(id, flywheel);
    this.orderedFlywheels.push(flywheel);
    return { ok: true, flywheel };
  }

  getFlywheel(id) {
    return this.flywheels.get(id) || null;
  }

  getAllFlywheels() {
    return this.orderedFlywheels;
  }

  /**
   * Propagates RPM and rotational direction from active driver flywheels through
   * connected shafts and external gear pairs, then advances RPM/heat/stability by dt.
   */
  propagate(gearSystem, shaftSystem, dt = 0, immediate = false) {
    // 1. Reset non-driver targets
    const visited = new Set();
    const queue = [];

    for (const fw of this.orderedFlywheels) {
      if (fw.isDriver && fw.active) {
        fw.targetDriveRpm = Math.min(this.rpmConfig.MAX, Math.max(0, fw.driveRpm));
        visited.add(fw.id);
        queue.push(fw);
      } else {
        fw.targetDriveRpm = 0;
      }
    }

    // 2. BFS propagation across connected shafts and external gear pairs
    while (queue.length > 0) {
      const current = queue.shift();

      // Propagate via connected shafts (1:1 RPM, same direction)
      if (shaftSystem) {
        for (const { shaft, targetFlywheelId } of shaftSystem.getConnectedNeighbors(current.id)) {
          const target = this.flywheels.get(targetFlywheelId);
          if (!target || visited.has(target.id)) {
            continue;
          }
          target.targetDriveRpm = current.targetDriveRpm;
          target.direction = current.direction;
          shaft.rpm = current.targetDriveRpm;
          shaft.direction = current.direction;
          visited.add(target.id);
          queue.push(target);
        }
      }

      // Propagate via connected external gear pairs (ratio & opposite direction)
      if (gearSystem) {
        for (const conn of gearSystem.getOutgoingConnections(current.id)) {
          const target = this.flywheels.get(conn.drivenGear);
          if (!target || visited.has(target.id)) {
            continue;
          }
          const out = gearSystem.computeExternalPairOutput(
            current.targetDriveRpm,
            current.direction,
            conn
          );
          if (!out) {
            continue;
          }
          target.targetDriveRpm = Math.min(this.rpmConfig.MAX, Math.max(0, out.rpm));
          target.direction = out.direction;
          visited.add(target.id);
          queue.push(target);
        }
      }
    }

    // 3. Advance each flywheel's currentRpm, angle, heat, and stability
    for (const fw of this.orderedFlywheels) {
      if (immediate) {
        fw.currentRpm = fw.targetDriveRpm;
      } else if (dt > 0) {
        const diff = fw.targetDriveRpm - fw.currentRpm;
        if (Math.abs(diff) < 0.05) {
          fw.currentRpm = fw.targetDriveRpm;
        } else {
          const baseRate = diff > 0 ? this.rpmConfig.ACCEL_RATE : this.rpmConfig.DECEL_RATE;
          const step = (baseRate / fw.inertia) * dt;
          fw.currentRpm += Math.sign(diff) * Math.min(Math.abs(diff), step);
        }
      }

      if (dt > 0 && fw.currentRpm > 0) {
        const radPerSec = (fw.currentRpm / 180) * fw.direction;
        fw.angle = (fw.angle + radPerSec * dt) % (Math.PI * 2);
      }

      // Update per-flywheel heat & stability
      if (dt > 0) {
        if (fw.currentRpm >= this.rpmConfig.CRITICAL) {
          fw.heat = Math.min(100, fw.heat + 24 * dt);
        } else if (fw.currentRpm > fw.redline) {
          fw.heat = Math.min(100, fw.heat + 10 * dt);
        } else {
          fw.heat = Math.max(0, fw.heat - 14 * dt);
        }
      }

      if (fw.heat >= 85 || fw.currentRpm >= this.rpmConfig.CRITICAL) {
        fw.stability = 'Critical';
      } else if (fw.currentRpm > fw.redline || fw.heat >= 60) {
        fw.stability = 'Unstable';
      } else {
        fw.stability = 'Stable';
      }
    }
  }
}
