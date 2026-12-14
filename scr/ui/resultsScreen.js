/**
 * Reusable Level Results Overlay.
 * Displays completion status, elapsed time, best record, and Next Level / Replay / Main Menu actions.
 */
export class ResultsScreen {
  constructor() {
    this.buttons = [];
  }

  handleClick(px, py, callbacks) {
    for (const btn of this.buttons) {
      if (
        px >= btn.rect.x &&
        px <= btn.rect.x + btn.rect.w &&
        py >= btn.rect.y &&
        py <= btn.rect.y + btn.rect.h
      ) {
        callbacks?.[btn.action]?.();
        return true;
      }
    }
    return true;
  }

  render(ctx, pointer, logicalWidth, logicalHeight, {
    won,
    levelId,
    levelName,
    reason,
    elapsedSec,
    bestRecord = null,
    tutorialMastery = null,
  }) {
    this.buttons = [];

    ctx.save();
    ctx.fillStyle = 'rgba(6, 3, 2, 0.74)';
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    const w = 540;
    const h = 280;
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
    const heading = won
      ? levelId === 5
        ? 'FINAL VICTORY — CALDERA MASTERED'
        : `LEVEL ${levelId} COMPLETE`
      : `LEVEL ${levelId} FAILED`;
    ctx.fillText(heading, logicalWidth / 2, y + 48);

    ctx.fillStyle = '#f0b66d';
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(levelName, logicalWidth / 2, y + 76);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(reason || '', logicalWidth / 2, y + 106);

    ctx.fillStyle = '#d8bfa6';
    ctx.font = '600 13px Consolas, "Courier New", monospace';
    const timeStr = typeof elapsedSec === 'number' ? `Time: ${elapsedSec.toFixed(1)}s` : '';
    const bestStr = bestRecord ? ` | Best: ${bestRecord.bestTimeSec.toFixed(1)}s` : '';
    ctx.fillText(`${timeStr}${bestStr}`, logicalWidth / 2, y + 138);

    if (tutorialMastery) {
      ctx.fillStyle = '#ffbe73';
      ctx.fillText(
        `Tutorial Mastery: ${tutorialMastery.mastered}/${tutorialMastery.total} | Skipped: ${tutorialMastery.skipped}`,
        logicalWidth / 2,
        y + 162
      );
    }

    const btnY = y + 204;
    if (won && levelId < 5) {
      this._addBtn(ctx, pointer, { x: x + 28, y: btnY, w: 152, h: 42 }, `Next: Level ${levelId + 1}`, 'onNext', true);
      this._addBtn(ctx, pointer, { x: x + 194, y: btnY, w: 152, h: 42 }, 'Replay Level', 'onRestart', false);
      this._addBtn(ctx, pointer, { x: x + 360, y: btnY, w: 152, h: 42 }, 'Main Menu', 'onMenu', false);
    } else {
      this._addBtn(ctx, pointer, { x: x + 68, y: btnY, w: 186, h: 42 }, won ? 'Replay Level' : 'Retry Level', 'onRestart', true);
      this._addBtn(ctx, pointer, { x: x + 286, y: btnY, w: 186, h: 42 }, 'Main Menu', 'onMenu', false);
    }

    ctx.restore();
  }

  _addBtn(ctx, pointer, rect, label, action, accent) {
    const hovered =
      pointer.x >= rect.x &&
      pointer.x <= rect.x + rect.w &&
      pointer.y >= rect.y &&
      pointer.y <= rect.y + rect.h;

    ctx.fillStyle = hovered
      ? 'rgba(156, 88, 38, 0.92)'
      : accent
        ? 'rgba(110, 58, 24, 0.88)'
        : 'rgba(38, 22, 16, 0.9)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = hovered || accent ? '#ffbe73' : '#b8763e';
    ctx.lineWidth = hovered ? 2 : 1.5;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e8';
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 5);

    this.buttons.push({ rect, action });
  }
}
