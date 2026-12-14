import { PLAYER_STATE } from '../game/playerController.js';

const PANEL = {
  X: 924,
  Y: 84,
  W: 328,
  H: 432,
};

/**
 * Interactive Bronze Control Panel for operating mechanical stations.
 * Supports mouse clicks and mirrors keyboard shortcuts.
 */
export class ControlPanel {
  constructor() {
    this.hitRegions = [];
  }

  isPointInside(px, py) {
    return (
      px >= PANEL.X &&
      px <= PANEL.X + PANEL.W &&
      py >= PANEL.Y &&
      py <= PANEL.Y + PANEL.H
    );
  }

  handleClick(px, py, stationInteraction, audio = null) {
    if (!this.isPointInside(px, py)) {
      return false;
    }

    for (const region of this.hitRegions) {
      if (
        px >= region.x &&
        px <= region.x + region.w &&
        py >= region.y &&
        py <= region.y + region.h
      ) {
        const res = region.onClick(stationInteraction);
        if (audio) {
          if (res && res.ok) {
            audio.playSelect();
          } else {
            audio.playBack();
          }
        }
        return true;
      }
    }

    return true;
  }

  render(ctx, { stationInteraction, playerController, stationManager, pointer }) {
    this.hitRegions = [];
    const { X, Y, W, H } = PANEL;

    ctx.save();

    // Panel backdrop & polished bronze frame
    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(X, Y, W, H);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(X, Y, W, H);
    ctx.strokeStyle = 'rgba(240, 182, 109, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(X + 5, Y + 5, W - 10, H - 10);

    const isIdle = playerController.state === PLAYER_STATE.IDLE;
    const currentStation = stationManager.getStation(playerController.currentStationId);
    const machines = stationInteraction.getAccessibleMachines();
    const selected = stationInteraction.syncSelectionWithPlayer();

    // Header
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STATION CONTROL PANEL', X + 18, Y + 28);

    ctx.fillStyle = isIdle ? '#7ee787' : '#ff9f87';
    ctx.textAlign = 'right';
    ctx.font = '700 11px Consolas, "Courier New", monospace';
    ctx.fillText(isIdle ? 'ACCESSIBLE' : 'IN TRANSIT', X + W - 18, Y + 28);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff2e2';
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    const stationLabel = currentStation
      ? `${currentStation.label} (${currentStation.kind.toUpperCase()})`
      : 'None';
    ctx.fillText(`Station: ${stationLabel}`, X + 18, Y + 52);

    ctx.fillStyle = 'rgba(200, 135, 73, 0.35)';
    ctx.fillRect(X + 18, Y + 64, W - 36, 1);

    if (!isIdle) {
      ctx.fillStyle = '#d8bfa6';
      ctx.font = '400 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Controls locked while moving between stations.', X + 18, Y + 100);
      ctx.fillText('Arrive at a station to operate machinery.', X + 18, Y + 122);
      this._renderFeedback(ctx, stationInteraction);
      ctx.restore();
      return;
    }

    if (machines.length === 0) {
      ctx.fillStyle = '#bfa188';
      ctx.font = '400 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('No mechanical controls installed at this station.', X + 18, Y + 100);
      ctx.fillText('Navigate to VALVE, GAUGE, or FLY-1 to operate.', X + 18, Y + 122);
      this._renderFeedback(ctx, stationInteraction);
      ctx.restore();
      return;
    }

    // Machine Selection Tabs
    const tabW = Math.floor((W - 36 - (machines.length - 1) * 6) / machines.length);
    machines.forEach((m, idx) => {
      const tx = X + 18 + idx * (tabW + 6);
      const ty = Y + 76;
      const th = 30;
      const isSelected = selected && selected.id === m.id;
      const hovered = this._pointInRect(pointer.x, pointer.y, tx, ty, tabW, th);

      ctx.fillStyle = isSelected
        ? 'rgba(156, 88, 38, 0.9)'
        : hovered
          ? 'rgba(92, 50, 24, 0.8)'
          : 'rgba(34, 20, 14, 0.85)';
      ctx.fillRect(tx, ty, tabW, th);
      ctx.strokeStyle = isSelected ? '#ffbe73' : 'rgba(186, 124, 68, 0.45)';
      ctx.strokeRect(tx, ty, tabW, th);

      ctx.textAlign = 'center';
      ctx.fillStyle = isSelected ? '#fff6e8' : '#d8bfa6';
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      const shortName = m.name.length > 16 ? `${m.name.slice(0, 15)}…` : m.name;
      ctx.fillText(shortName, tx + tabW * 0.5, ty + 19);

      this.hitRegions.push({
        x: tx,
        y: ty,
        w: tabW,
        h: th,
        onClick: (si) => si.selectMachine(m.id),
      });
    });

    if (!selected) {
      ctx.restore();
      return;
    }

    // Mini Tachometer & Machine State Readout
    this._renderTachometerReadout(ctx, selected, X + 18, Y + 120, W - 36);

    // Power Activate / Deactivate Button
    const pwrX = X + 18;
    const pwrY = Y + 216;
    const pwrW = W - 36;
    const pwrH = 38;
    const pwrHover = this._pointInRect(pointer.x, pointer.y, pwrX, pwrY, pwrW, pwrH);

    ctx.fillStyle = selected.active
      ? 'rgba(180, 74, 34, 0.9)'
      : pwrHover
        ? 'rgba(92, 50, 24, 0.9)'
        : 'rgba(36, 22, 16, 0.9)';
    ctx.fillRect(pwrX, pwrY, pwrW, pwrH);
    ctx.strokeStyle = selected.active ? '#ffbe73' : '#b8763e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pwrX, pwrY, pwrW, pwrH);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e8';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      selected.active ? 'DEACTIVATE MACHINE (Space / F)' : 'ACTIVATE MACHINE (Space / F)',
      pwrX + pwrW * 0.5,
      pwrY + 24
    );

    this.hitRegions.push({
      x: pwrX,
      y: pwrY,
      w: pwrW,
      h: pwrH,
      onClick: (si) => si.toggleSelectedPower(),
    });

    // Control Lever Notches (1, 2, 3)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d8bfa6';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('CONTROL LEVER (Keys Z / X / C)', X + 18, Y + 276);

    this._renderSelectorRow(ctx, {
      x: X + 18,
      y: Y + 286,
      w: W - 36,
      labels: ['Notch 1', 'Notch 2', 'Notch 3'],
      activeIndex: selected.leverPosition - 1,
      pointer,
      onSelect: (idx, si) => si.setSelectedLever(idx + 1),
    });

    // Gear Ratio Selector (1:1, 2:1, 3:1)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d8bfa6';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('GEAR RATIO (Keys [ / ])', X + 18, Y + 340);

    this._renderSelectorRow(ctx, {
      x: X + 18,
      y: Y + 350,
      w: W - 36,
      labels: ['1:1 Low', '2:1 Mid', '3:1 High'],
      activeIndex: selected.gearRatio - 1,
      pointer,
      onSelect: (idx, si) => si.setSelectedGear(idx + 1),
    });

    this._renderFeedback(ctx, stationInteraction);
    ctx.restore();
  }

  _renderTachometerReadout(ctx, machine, x, y, w) {
    ctx.fillStyle = 'rgba(28, 17, 12, 0.85)';
    ctx.fillRect(x, y, w, 84);
    ctx.strokeStyle = 'rgba(186, 124, 68, 0.38)';
    ctx.strokeRect(x, y, w, 84);

    // Mini Tachometer Dial
    const cx = x + 44;
    const cy = y + 48;
    const r = 28;
    ctx.strokeStyle = '#8a562d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();

    const norm = Math.min(1, machine.rpmPreview / 3600);
    const needleAngle = Math.PI * 0.85 + norm * (Math.PI * 1.3);
    ctx.strokeStyle = machine.active ? '#ff7b39' : '#7a5a49';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAngle) * (r - 4), cy + Math.sin(needleAngle) * (r - 4));
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(machine.name, x + 86, y + 24);

    ctx.fillStyle = machine.active ? '#7ee787' : '#e6d2c0';
    ctx.font = '600 12px Consolas, "Courier New", monospace';
    ctx.fillText(`Status: ${machine.status} | Preview: ${machine.rpmPreview} RPM`, x + 86, y + 46);
    ctx.fillStyle = '#bfa188';
    ctx.fillText(
      `Shaft: ${machine.active ? 'COUPLED' : 'IDLE'} | Flywheel: ${machine.active ? 'SPINNING' : 'STOPPED'}`,
      x + 86,
      y + 66
    );
  }

  _renderSelectorRow(ctx, { x, y, w, labels, activeIndex, pointer, onSelect }) {
    const gap = 8;
    const btnW = Math.floor((w - gap * (labels.length - 1)) / labels.length);
    const btnH = 30;

    labels.forEach((label, idx) => {
      const bx = x + idx * (btnW + gap);
      const isSelected = idx === activeIndex;
      const hovered = this._pointInRect(pointer.x, pointer.y, bx, y, btnW, btnH);

      ctx.fillStyle = isSelected
        ? 'rgba(156, 88, 38, 0.9)'
        : hovered
          ? 'rgba(92, 50, 24, 0.8)'
          : 'rgba(34, 20, 14, 0.85)';
      ctx.fillRect(bx, y, btnW, btnH);
      ctx.strokeStyle = isSelected ? '#ffbe73' : 'rgba(186, 124, 68, 0.4)';
      ctx.strokeRect(bx, y, btnW, btnH);

      ctx.textAlign = 'center';
      ctx.fillStyle = isSelected ? '#fff6e8' : '#d8bfa6';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(label, bx + btnW * 0.5, y + 19);

      this.hitRegions.push({
        x: bx,
        y,
        w: btnW,
        h: btnH,
        onClick: (si) => onSelect(idx, si),
      });
    });
  }

  _renderFeedback(ctx, stationInteraction) {
    const { X, Y, W, H } = PANEL;
    ctx.textAlign = 'left';
    ctx.fillStyle = stationInteraction.lastError ? '#ff9f87' : '#d8bfa6';
    ctx.font = '500 11px "Segoe UI", system-ui, sans-serif';
    const msg = stationInteraction.lastFeedback || 'Ready.';
    ctx.fillText(msg.length > 48 ? `${msg.slice(0, 47)}…` : msg, X + 18, Y + H - 16);
  }

  _pointInRect(px, py, x, y, w, h) {
    return px >= x && px <= x + w && py >= y && py <= y + h;
  }
}
