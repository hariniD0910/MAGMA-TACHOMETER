/**
 * Level Select View.
 * Displays exactly 5 level cards with locked, unlocked, and completed states,
 * best completion records, and approved level artwork thumbnails when available.
 */
export class LevelSelectView {
  getCardRect(modalRect, index) {
    return {
      x: modalRect.X + 32,
      y: modalRect.Y + 104 + index * 58,
      w: modalRect.W - 64,
      h: 50,
    };
  }

  render(ctx, modalRect, { levels, progressionManager, assetLoader, focusIndex }) {
    levels.forEach((level, idx) => {
      const rect = this.getCardRect(modalRect, idx);
      const focused = focusIndex === idx;
      const unlocked = progressionManager ? progressionManager.isLevelUnlocked(level.id) : level.id === 1;
      const completed = progressionManager ? progressionManager.isLevelCompleted(level.id) : false;
      const best = progressionManager ? progressionManager.getBestRecord(level.id) : null;
      const bgImg = assetLoader ? assetLoader.getImage(level.backgroundAssetKey) : null;

      ctx.save();
      ctx.fillStyle = !unlocked
        ? 'rgba(20, 13, 11, 0.78)'
        : focused
          ? 'rgba(138, 76, 34, 0.58)'
          : 'rgba(32, 19, 14, 0.86)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

      ctx.strokeStyle = !unlocked
        ? 'rgba(120, 80, 68, 0.35)'
        : focused
          ? '#f0b66d'
          : completed
            ? '#7ee787'
            : 'rgba(186, 124, 68, 0.42)';
      ctx.lineWidth = focused ? 2 : 1;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

      // Approved level thumbnail (if available)
      const thumbX = rect.x + 8;
      const thumbY = rect.y + 6;
      const thumbW = 68;
      const thumbH = 38;
      if (bgImg) {
        ctx.drawImage(bgImg, thumbX, thumbY, thumbW, thumbH);
      } else {
        ctx.fillStyle = '#180e0b';
        ctx.fillRect(thumbX, thumbY, thumbW, thumbH);
      }
      ctx.strokeStyle = 'rgba(200, 135, 73, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(thumbX, thumbY, thumbW, thumbH);

      // Level Title & Subtitle
      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked ? '#f0b66d' : '#8a6c5e';
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`LEVEL ${level.id}`, rect.x + 88, rect.y + 20);

      ctx.fillStyle = unlocked ? '#fff2e2' : '#7a6258';
      ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(level.name, rect.x + 156, rect.y + 21);

      ctx.fillStyle = unlocked ? '#bfa188' : '#665047';
      ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
      const bestStr = best ? ` • Best: ${best.bestTimeSec.toFixed(1)}s` : '';
      ctx.fillText(`${level.subtitle}${bestStr}`, rect.x + 88, rect.y + 39);

      // Status Badge
      ctx.textAlign = 'right';
      ctx.font = '700 12px Consolas, "Courier New", monospace';
      if (!unlocked) {
        ctx.fillStyle = '#a6544e';
        ctx.fillText('LOCKED', rect.x + rect.w - 16, rect.y + 29);
      } else if (completed) {
        ctx.fillStyle = '#7ee787';
        ctx.fillText('COMPLETED', rect.x + rect.w - 16, rect.y + 29);
      } else {
        ctx.fillStyle = '#ffbe73';
        ctx.fillText('UNLOCKED', rect.x + rect.w - 16, rect.y + 29);
      }

      ctx.restore();
    });
  }
}
