/**
 * Real-Time Gameplay Feedback & Warning Evaluator.
 * Computes readable warning states strictly from actual gameplay state.
 */
export class FeedbackManager {
  constructor() {
    this.activeWarnings = [];
  }

  evaluate({
    rpmController,
    heatSystem,
    stabilitySystem,
    ventSystem,
    shadowSystem,
    playerController,
  }) {
    const warnings = [];

    // 1. RPM Warning & 2. Redline
    if (rpmController) {
      const rpm = rpmController.currentRpm;
      if (rpm >= rpmController.redlineRpm) {
        warnings.push({
          id: 'redline',
          severity: 'critical',
          label: 'REDLINE',
          detail: `RPM ${Math.round(rpm)} >= Redline ${rpmController.redlineRpm}`,
        });
      } else if (rpm >= rpmController.warningRpm) {
        warnings.push({
          id: 'rpm_warning',
          severity: 'warning',
          label: 'RPM WARNING',
          detail: `RPM ${Math.round(rpm)} >= Warning ${rpmController.warningRpm}`,
        });
      }
    }

    // 3. Overheating
    if (heatSystem && (heatSystem.state === 'WARNING' || heatSystem.state === 'OVERHEATED')) {
      warnings.push({
        id: 'overheating',
        severity: heatSystem.overheated ? 'critical' : 'warning',
        label: 'OVERHEATING',
        detail: `Heat ${Math.round(heatSystem.heat)}% [${heatSystem.state}]`,
      });
    }

    // 4. Unstable Machinery
    if (
      stabilitySystem &&
      (stabilitySystem.status === 'Unstable' || stabilitySystem.status === 'Critical')
    ) {
      warnings.push({
        id: 'unstable',
        severity: stabilitySystem.status === 'Critical' ? 'critical' : 'warning',
        label: 'UNSTABLE MACHINERY',
        detail: `Stability ${stabilitySystem.status} (${stabilitySystem.score}%)`,
      });
    }

    // 5. Vent Warning & 6. Crust Fracture
    if (ventSystem) {
      for (const vent of ventSystem.getAllVents()) {
        const rem = Math.max(0, vent.stateDuration - vent.stateTimer).toFixed(1);
        if (vent.state === 'WARNING' || vent.state === 'ERUPTION') {
          warnings.push({
            id: `vent-${vent.id}`,
            severity: vent.state === 'ERUPTION' ? 'critical' : 'warning',
            label: 'VENT WARNING',
            detail: `${vent.label}: ${vent.state} (${rem}s)`,
          });
        } else if (vent.state === 'FRACTURE') {
          warnings.push({
            id: `fracture-${vent.id}`,
            severity: 'warning',
            label: 'CRUST FRACTURE',
            detail: `${vent.label}: Crust cracking (${rem}s)`,
          });
        }
      }
    }

    // 7. Shadow Approaching
    if (shadowSystem && playerController) {
      if (shadowSystem.active && shadowSystem.wx !== null) {
        const dist = Math.hypot(
          playerController.wx - shadowSystem.wx,
          playerController.wy - shadowSystem.wy
        );
        if (dist <= 1.6) {
          warnings.push({
            id: 'shadow_approaching',
            severity: dist <= 0.35 ? 'critical' : 'warning',
            label: dist <= 0.35 ? 'SHADOW CONTACT' : 'SHADOW APPROACHING',
            detail: `3s Echo Distance: ${dist.toFixed(2)}u`,
          });
        }
      } else if (!shadowSystem.active && shadowSystem.remainingActivationMs <= 1000) {
        warnings.push({
          id: 'shadow_approaching',
          severity: 'warning',
          label: 'SHADOW APPROACHING',
          detail: `Activating in ${(shadowSystem.remainingActivationMs / 1000).toFixed(1)}s`,
        });
      }
    }

    this.activeWarnings = warnings;
    return warnings;
  }

  getWarnings() {
    return this.activeWarnings;
  }
}
