/**
 * Complete In-Game HUD & Pause Overlay.
 * All displayed values are read directly from live gameplay systems.
 */
export class Hud {
  constructor() {
    this.pauseButtonRect = { x: 1138, y: 14, w: 116, h: 40 };
    this.pauseOptionRects = [];
  }

  isPointInHudControls(px, py, isPaused) {
    if (this._pointInRect(px, py, this.pauseButtonRect)) {
      return true;
    }
    if (isPaused) {
      return true;
    }
    return false;
  }

  handleClick(px, py, { pauseManager, onResume, onRestart, onMenu }) {
    if (this._pointInRect(px, py, this.pauseButtonRect)) {
      pauseManager.toggle();
      return true;
    }

    if (pauseManager.isPaused()) {
      for (const item of this.pauseOptionRects) {
        if (this._pointInRect(px, py, item.rect)) {
          if (item.id === 'resume') {
            onResume?.();
          } else if (item.id === 'restart') {
            onRestart?.();
          } else if (item.id === 'menu') {
            onMenu?.();
          }
          return true;
        }
      }
      return true;
    }

    return false;
  }

  computeObjectiveProgress({ rpmController, stabilitySystem, playerController, stationManager }) {
    const exitStation = stationManager
      .getAllStations()
      .find((s) => s.kind === 'exit');
    const rpmInRange =
      rpmController &&
      rpmController.currentRpm >= rpmController.normalMinRpm &&
      rpmController.currentRpm <= rpmController.normalMaxRpm;
    const isStable = stabilitySystem && stabilitySystem.status === 'Stable';
    const atExit = Boolean(
      exitStation &&
        playerController &&
        playerController.state === 'IDLE' &&
        playerController.currentStationId === exitStation.id
    );

    const completed = [rpmInRange, isStable, atExit].filter(Boolean).length;
    const pct = Math.round((completed / 3) * 100);
    return {
      label: `Stabilize RPM (${rpmController.targetRpm}) & Reach ${exitStation ? exitStation.label : 'EXIT'}`,
      completed,
      total: 3,
      pct,
      rpmInRange,
      isStable,
      atExit,
    };
  }

  render(ctx, state, context) {
    const { LOGICAL_WIDTH, LOGICAL_HEIGHT } = context.config.DISPLAY;
    const {
      level,
      player,
      stationManager,
      machineManager,
      governance,
      vents,
      shadow,
      feedbackManager,
      pauseManager,
      navStatus,
      navError,
    } = state;

    const objective = this.computeObjectiveProgress({
      rpmController: governance.rpmController,
      stabilitySystem: governance.stabilitySystem,
      playerController: player,
      stationManager,
    });

    ctx.save();

    // 1. Top HUD Bar
    ctx.fillStyle = 'rgba(16, 10, 8, 0.88)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, 68);
    ctx.strokeStyle = 'rgba(224, 155, 88, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, 68);
    ctx.lineTo(LOGICAL_WIDTH, 68);
    ctx.stroke();

    const currentStation = stationManager.getStation(player.currentStationId);
    const stationText =
      player.state === 'MOVING'
        ? `IN TRANSIT → ${player.targetStationId || ''}`
        : currentStation
          ? `${currentStation.label} (${currentStation.id})`
          : 'NONE';

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `LEVEL ${level.id}/${context.config.LEVELS.length}: ${level.name.toUpperCase()}  •  STATION: ${stationText}`,
      24,
      25
    );

    ctx.fillStyle = '#fff2e2';
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `Objective: ${objective.label}  [${objective.completed}/${objective.total} • ${objective.pct}%]`,
      24,
      50
    );

    // Pause Button
    const pb = this.pauseButtonRect;
    const pbHover = this._pointInRect(context.input.pointer.x, context.input.pointer.y, pb);
    ctx.fillStyle = pauseManager.isPaused()
      ? 'rgba(156, 88, 38, 0.92)'
      : pbHover
        ? 'rgba(92, 50, 24, 0.88)'
        : 'rgba(34, 20, 14, 0.88)';
    ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e8';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(pauseManager.isPaused() ? 'PAUSED (P)' : 'PAUSE (P)', pb.x + pb.w / 2, pb.y + 25);

    // 2. Navigation Feedback Toast (left under top bar)
    if (navStatus) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(18, 10, 8, 0.86)';
      ctx.fillRect(24, 78, 420, 30);
      ctx.strokeStyle = navError ? 'rgba(255, 123, 114, 0.7)' : 'rgba(240, 182, 109, 0.45)';
      ctx.strokeRect(24, 78, 420, 30);
      ctx.fillStyle = navError ? '#ff9f87' : '#ffe5c4';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(navStatus, 36, 97);
    }

    // 3. Prominent Warning Strip (never hidden behind decorative UI)
    const warnings = feedbackManager ? feedbackManager.getWarnings() : [];
    if (warnings.length > 0) {
      this._renderWarningStrip(ctx, warnings);
    }

    // 4. Bottom-Left Governance Panel (RPM, Target, Redline, Heat, Stability)
    this._renderGovernancePanel(ctx, governance);

    // 5. Bottom-Center System Status Panel (Vent, Shadow, Machine Connections)
    this._renderSystemsPanel(ctx, { vents, shadow, machineManager, pauseManager });

    // 6. Missing Approved Image Notice (if asset unavailable)
    if (!state.bgImage) {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 159, 135, 0.85)';
      ctx.font = '600 11px Consolas, "Courier New", monospace';
      ctx.fillText(`Missing BG: ${level.backgroundPath}`, LOGICAL_WIDTH - 24, LOGICAL_HEIGHT - 12);
    }

    // 7. Active Level Controller UI (Tutorial Card & Win/Lose Modals)
    if (state.levelController) {
      state.levelController.render(
        ctx,
        context.input.pointer,
        LOGICAL_WIDTH,
        LOGICAL_HEIGHT,
        player
      );
    }

    // 8. Pause Overlay Modal
    if (pauseManager.isPaused()) {
      this._renderPauseOverlay(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT, pauseManager, context.input.pointer);
    }

    ctx.restore();
  }

  _renderWarningStrip(ctx, warnings) {
    const startX = 460;
    let curY = 78;
    const maxShow = 4;

    for (let i = 0; i < Math.min(maxShow, warnings.length); i += 1) {
      const w = warnings[i];
      const isCrit = w.severity === 'critical';
      const boxW = 446;
      const boxH = 28;

      ctx.fillStyle = isCrit ? 'rgba(78, 18, 16, 0.94)' : 'rgba(66, 42, 14, 0.92)';
      ctx.fillRect(startX, curY, boxW, boxH);
      ctx.strokeStyle = isCrit ? '#ff5f56' : '#f5c451';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(startX, curY, boxW, boxH);

      ctx.textAlign = 'left';
      ctx.fillStyle = isCrit ? '#ff8c7a' : '#ffd87a';
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`! ${w.label}:`, startX + 12, curY + 18);

      ctx.fillStyle = '#fff2e2';
      ctx.font = '500 12px Consolas, "Courier New", monospace';
      ctx.fillText(w.detail, startX + 165, curY + 18);

      curY += 32;
    }
  }

  _renderGovernancePanel(ctx, { rpmController, heatSystem, stabilitySystem }) {
    const x = 24;
    const y = 548;
    const w = 414;
    const h = 148;

    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    const rpm = Math.round(rpmController.currentRpm);
    const zone = rpmController.getZone();
    const zoneColor =
      zone === 'CRITICAL'
        ? '#ff5f56'
        : zone === 'REDLINE'
          ? '#ff8c42'
          : zone === 'WARNING'
            ? '#f5c451'
            : zone === 'NORMAL'
              ? '#7ee787'
              : '#bfa188';

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('FLYWHEEL RPM, HEAT & STABILITY', x + 16, y + 24);

    const barX = x + 16;
    const barY = y + 36;
    const barW = w - 32;
    const barH = 16;
    const maxRpm = rpmController.maxRpm;

    ctx.fillStyle = '#261711';
    ctx.fillRect(barX, barY, barW, barH);

    const normStart = barX + (rpmController.normalMinRpm / maxRpm) * barW;
    const normEnd = barX + (rpmController.normalMaxRpm / maxRpm) * barW;
    ctx.fillStyle = 'rgba(126, 231, 135, 0.16)';
    ctx.fillRect(normStart, barY, normEnd - normStart, barH);

    ctx.fillStyle = zoneColor;
    ctx.fillRect(barX, barY, Math.min(barW, (rpm / maxRpm) * barW), barH);

    const targetX = barX + (rpmController.targetRpm / maxRpm) * barW;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(targetX - 1, barY - 2, 2, barH + 4);

    const redlineX = barX + (rpmController.redlineRpm / maxRpm) * barW;
    ctx.fillStyle = '#ff5f56';
    ctx.fillRect(redlineX - 1, barY - 2, 2, barH + 4);

    ctx.strokeStyle = 'rgba(240, 182, 109, 0.45)';
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '600 12px Consolas, "Courier New", monospace';
    ctx.fillText(
      `RPM: ${rpm} | Target: ${rpmController.targetRpm} | Redline: ${rpmController.redlineRpm} [${zone}]`,
      x + 16,
      y + 72
    );

    const heatPct = Math.round(heatSystem.heat);
    const heatColor =
      heatSystem.state === 'OVERHEATED'
        ? '#ff4d4d'
        : heatSystem.state === 'WARNING'
          ? '#ff9838'
          : heatSystem.state === 'WARMING'
            ? '#f5c451'
            : '#6ec1ff';

    ctx.fillStyle = '#261711';
    ctx.fillRect(barX, y + 84, barW, 12);
    ctx.fillStyle = heatColor;
    ctx.fillRect(barX, y + 84, Math.round(barW * heatSystem.getNormalizedHeat()), 12);
    ctx.strokeStyle = 'rgba(240, 182, 109, 0.35)';
    ctx.strokeRect(barX, y + 84, barW, 12);

    ctx.fillStyle = heatColor;
    ctx.fillText(`Heat: ${heatPct}% [${heatSystem.state}]`, x + 16, y + 114);

    const stabColor =
      stabilitySystem.status === 'Stable'
        ? '#7ee787'
        : stabilitySystem.status === 'Unstable'
          ? '#f5c451'
          : '#ff5f56';
    ctx.textAlign = 'right';
    ctx.fillStyle = stabColor;
    ctx.font = '700 12px Consolas, "Courier New", monospace';
    ctx.fillText(
      `Stability: ${stabilitySystem.status} (${stabilitySystem.score}%)`,
      x + w - 16,
      y + 114
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = '#bfa188';
    ctx.font = '400 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      heatSystem.overheated
        ? 'OVERHEATED: Lower RPM <= 800 to cool and recover.'
        : 'Normal: 400–800 | Warning: 850 | Redline: 1000 | Critical: 1100',
      x + 16,
      y + 136
    );
  }

  _renderSystemsPanel(ctx, { vents, shadow, machineManager, pauseManager }) {
    const x = 454;
    const y = 548;
    const w = 452;
    const h = 148;

    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('VENT, SHADOW & MACHINE CONNECTIONS', x + 16, y + 24);

    if (pauseManager.isPaused()) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f5c451';
      ctx.fillText('SIMULATION FROZEN', x + w - 16, y + 24);
    }

    ctx.textAlign = 'left';
    ctx.font = '600 12px Consolas, "Courier New", monospace';

    if (vents && vents.length > 0) {
      const vent = vents[0];
      const rem = Math.max(0, vent.stateDuration - vent.stateTimer).toFixed(1);
      ctx.fillStyle = '#fff2e2';
      ctx.fillText(
        `Vent (${vent.label}): ${vent.state} (${rem}s) | Pressure ${Math.round(vent.pressure * 100)}%`,
        x + 16,
        y + 52
      );
    } else {
      ctx.fillStyle = '#bfa188';
      ctx.fillText('Vent: None in level', x + 16, y + 52);
    }

    if (shadow) {
      ctx.fillStyle = shadow.active ? '#ff9f87' : '#f5c451';
      const shadowStr = shadow.active
        ? `Shadow: ACTIVE (${shadow.wx.toFixed(2)}, ${shadow.wy.toFixed(2)}) [${shadow.state}]`
        : `Shadow: WARMING UP (${(shadow.remainingActivationMs / 1000).toFixed(1)}s)`;
      ctx.fillText(shadowStr, x + 16, y + 80);
    }

    if (machineManager) {
      const shafts = machineManager.shaftSystem.getAllShafts();
      const connectedShafts = shafts.filter((s) => s.connected).length;
      const gears = machineManager.gearSystem.getAllConnections();
      const connectedGears = gears.filter((g) => g.connected).length;
      const activeMachines = machineManager.getAllMachines().filter((m) => m.active).length;
      const totalMachines = machineManager.getAllMachines().length;

      ctx.fillStyle = '#d8bfa6';
      ctx.fillText(
        `Connections: Shafts ${connectedShafts}/${shafts.length} | Gears ${connectedGears}/${gears.length} | Active ${activeMachines}/${totalMachines}`,
        x + 16,
        y + 108
      );
    }

    ctx.fillStyle = '#bfa188';
    ctx.font = '400 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      'WASD/Click: Move | Space/F: Power | Z/X/C: Lever | [/]: Gear | P: Pause | Arrows/Drag: Pan',
      x + 16,
      y + 134
    );
  }

  _renderPauseOverlay(ctx, logicalWidth, logicalHeight, pauseManager, pointer) {
    this.pauseOptionRects = [];

    ctx.fillStyle = 'rgba(6, 3, 2, 0.68)';
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    const w = 420;
    const h = 290;
    const x = (logicalWidth - w) / 2;
    const y = (logicalHeight - h) / 2;

    ctx.fillStyle = 'rgba(18, 11, 9, 0.96)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('GAME PAUSED', logicalWidth / 2, y + 48);

    ctx.fillStyle = '#bfa188';
    ctx.font = '400 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('RPM, Heat, Vent Timers & Shadow Clock Frozen', logicalWidth / 2, y + 72);

    pauseManager.options.forEach((opt, idx) => {
      const rx = x + 36;
      const ry = y + 98 + idx * 54;
      const rw = w - 72;
      const rh = 42;
      const rect = { x: rx, y: ry, w: rw, h: rh };
      const hovered = this._pointInRect(pointer.x, pointer.y, rect);
      const focused = idx === pauseManager.focusIndex || hovered;

      ctx.fillStyle = focused ? 'rgba(156, 88, 38, 0.92)' : 'rgba(34, 20, 14, 0.88)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = focused ? '#ffbe73' : 'rgba(186, 124, 68, 0.45)';
      ctx.lineWidth = focused ? 2 : 1;
      ctx.strokeRect(rx, ry, rw, rh);

      ctx.textAlign = 'center';
      ctx.fillStyle = focused ? '#fff6e8' : '#d8bfa6';
      ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(opt.label, logicalWidth / 2, ry + 27);

      this.pauseOptionRects.push({ id: opt.id, rect });
    });
  }

  _pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }
}
