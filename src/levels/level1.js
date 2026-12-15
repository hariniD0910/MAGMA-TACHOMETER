import { TutorialManager } from '../game/tutorialManager.js';

export const LEVEL_1_LESSONS = Object.freeze([
  Object.freeze({
    id: 'lesson-1',
    title: 'Understanding the tachometer',
    instruction: 'At TACH station, activate Tachometer Drive (Space/F) and observe RPM.',
    canSkip: true,
  }),
  Object.freeze({
    id: 'lesson-2',
    title: 'Controlling flywheel speed',
    instruction: 'Use Lever (Z/X/C) or Gear ([/]) to bring RPM into 400–800 range.',
    canSkip: true,
  }),
  Object.freeze({
    id: 'lesson-3',
    title: 'Understanding coupled flywheels',
    instruction: 'Move to COUPLED (D/Click), activate Coupled Driver & observe Driven.',
    canSkip: true,
  }),
  Object.freeze({
    id: 'lesson-4',
    title: 'Redline and overheating',
    instruction: 'Push RPM >= 1000 to warm Heat, then lower RPM <= 800 to cool.',
    canSkip: true,
  }),
  Object.freeze({
    id: 'lesson-5',
    title: 'Basalt vent cycles',
    instruction: 'Observe a vent state change, then safely activate Fortress Gate Drive.',
    canSkip: true,
  }),
  Object.freeze({
    id: 'lesson-6',
    title: 'Three-second shadow',
    instruction: 'With 3s Shadow active, move between stations & observe its echo.',
    canSkip: true,
  }),
  Object.freeze({
    id: 'lesson-7',
    title: 'Completing the machine',
    instruction: 'Keep Gate Drive active, RPM 400–800 & Stable for 3.0s to open Gate.',
    canSkip: false,
  }),
]);

export const LEVEL_OUTCOME = Object.freeze({
  PLAYING: 'PLAYING',
  WON: 'WON',
  LOST: 'LOST',
});

/**
 * Level 1: Infernal Kingdom Controller.
 * Coordinates the 7 interactive tutorial lessons, win/lose conditions, and lesson UI.
 */
export class Level1Controller {
  constructor() {
    this.tutorial = new TutorialManager();
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;

    this.uiRects = {
      retryBtn: null,
      skipBtn: null,
      confirmSkipBtn: null,
      cancelSkipBtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };
  }

  init() {
    this.tutorial.init(LEVEL_1_LESSONS);
    this.outcome = LEVEL_OUTCOME.PLAYING;
    this.outcomeReason = '';
    this.criticalOverheatTimer = 0;
  }

  update(dt, gameState) {
    if (this.outcome !== LEVEL_OUTCOME.PLAYING || dt <= 0) {
      return;
    }

    const { heatSystem } = gameState;

    // Lose condition: Critical heat reaches failure threshold (100%) after warnings
    if (heatSystem.overheated && heatSystem.heat >= heatSystem.maxHeat) {
      this.criticalOverheatTimer += dt;
      if (this.criticalOverheatTimer >= 0.6) {
        this.outcome = LEVEL_OUTCOME.LOST;
        this.outcomeReason = 'Critical machine heat reached failure threshold (100%).';
        return;
      }
    } else {
      this.criticalOverheatTimer = 0;
    }

    const res = this.tutorial.update(dt, gameState);
    if (res.gateActivated) {
      this.outcome = LEVEL_OUTCOME.WON;
      this.outcomeReason = 'Fortress Gate activated! Infernal Kingdom stabilized.';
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

    if (this._hit(px, py, this.uiRects.retryBtn)) {
      audio?.playSelect();
      this.tutorial.retryCurrentLesson(gameState);
      return true;
    }
    if (this._hit(px, py, this.uiRects.skipBtn)) {
      const res = this.tutorial.requestSkip();
      audio?.[res.ok ? 'playSelect' : 'playBack']();
      return true;
    }
    if (this._hit(px, py, this.uiRects.confirmSkipBtn)) {
      audio?.playSelect();
      this.tutorial.confirmSkip(gameState);
      return true;
    }
    if (this._hit(px, py, this.uiRects.cancelSkipBtn)) {
      audio?.playBack();
      this.tutorial.cancelSkip();
      return true;
    }

    return false;
  }

  render(ctx, pointer, logicalWidth, logicalHeight) {
    this.uiRects = {
      retryBtn: null,
      skipBtn: null,
      confirmSkipBtn: null,
      cancelSkipBtn: null,
      outcomeRestartBtn: null,
      outcomeMenuBtn: null,
    };

    this._renderTutorialCard(ctx, pointer);

    if (this.outcome !== LEVEL_OUTCOME.PLAYING) {
      this._renderOutcomeModal(ctx, pointer, logicalWidth, logicalHeight);
    }
  }

  _renderTutorialCard(ctx, pointer) {
    const lm = this.tutorial.lessonManager;
    const lesson = lm.getCurrentLesson();
    const counts = lm.getCounts();

    const x = 24;
    const y = 116;
    const w = 414;
    const h = 166;

    ctx.save();
    ctx.fillStyle = 'rgba(16, 10, 8, 0.90)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      lesson ? `TUTORIAL LESSON ${lesson.number} / ${counts.total}` : 'TUTORIAL COMPLETE',
      x + 16,
      y + 24
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#7ee787';
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.fillText(`Mastered: ${counts.mastered} | Skipped: ${counts.skipped}`, x + w - 16, y + 24);

    if (lesson) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff2e2';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(lesson.title, x + 16, y + 48);

      ctx.fillStyle = '#d8bfa6';
      ctx.font = '400 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(lesson.instruction, x + 16, y + 72);

      // Dynamic sub-progress line
      let subText = this.tutorial.feedback || '';
      if (lesson.id === 'lesson-4') {
        const p = this.tutorial.progress;
        subText = `Step 1 (Redline & Heat): ${p.reachedRedline ? 'DONE' : 'PENDING'} | Step 2 (Cool <=800): ${p.cooledAfterRedline ? 'DONE' : 'PENDING'}`;
      } else if (lesson.id === 'lesson-7') {
        subText = `Gate Stability Hold: ${this.tutorial.progress.gateHoldTimer.toFixed(1)}s / 3.0s`;
      }
      if (subText) {
        ctx.fillStyle = '#ffd17a';
        ctx.font = '600 11px Consolas, "Courier New", monospace';
        ctx.fillText(subText, x + 16, y + 96);
      }

      // Action Buttons (Retry, Skip / Confirm Skip)
      const btnY = y + 118;
      const retryRect = { x: x + 16, y: btnY, w: 112, h: 32 };
      this.uiRects.retryBtn = retryRect;
      this._drawSmallBtn(ctx, retryRect, 'Retry Lesson', pointer, false);

      if (lm.skipConfirmationPending) {
        const confirmRect = { x: x + 140, y: btnY, w: 132, h: 32 };
        const cancelRect = { x: x + 284, y: btnY, w: 114, h: 32 };
        this.uiRects.confirmSkipBtn = confirmRect;
        this.uiRects.cancelSkipBtn = cancelRect;
        this._drawSmallBtn(ctx, confirmRect, 'Confirm Skip', pointer, true);
        this._drawSmallBtn(ctx, cancelRect, 'Cancel', pointer, false);
      } else if (lesson.canSkip) {
        const skipRect = { x: x + 140, y: btnY, w: 120, h: 32 };
        this.uiRects.skipBtn = skipRect;
        this._drawSmallBtn(ctx, skipRect, 'Skip Lesson', pointer, false);
      }
    }

    ctx.restore();
  }

  _renderOutcomeModal(ctx, pointer, logicalWidth, logicalHeight) {
    const won = this.outcome === LEVEL_OUTCOME.WON;
    const counts = this.tutorial.lessonManager.getCounts();

    ctx.save();
    ctx.fillStyle = 'rgba(6, 3, 2, 0.72)';
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    const w = 480;
    const h = 270;
    const x = (logicalWidth - w) / 2;
    const y = (logicalHeight - h) / 2;

    ctx.fillStyle = 'rgba(18, 11, 9, 0.96)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = won ? '#7ee787' : '#ff5f56';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#7ee787' : '#ff8c7a';
    ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(won ? 'FORTRESS GATE ACTIVATED' : 'CRITICAL OVERHEAT FAILURE', logicalWidth / 2, y + 50);

    ctx.fillStyle = '#fff2e2';
    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.outcomeReason, logicalWidth / 2, y + 86);

    ctx.fillStyle = '#f0b66d';
    ctx.font = '600 14px Consolas, "Courier New", monospace';
    ctx.fillText(
      `Lessons Mastered: ${counts.mastered}/${counts.total} | Skipped: ${counts.skipped}/${counts.total}`,
      logicalWidth / 2,
      y + 122
    );

    const restartRect = { x: x + 48, y: y + 178, w: 180, h: 42 };
    const menuRect = { x: x + w - 228, y: y + 178, w: 180, h: 42 };
    this.uiRects.outcomeRestartBtn = restartRect;
    this.uiRects.outcomeMenuBtn = menuRect;

    this._drawSmallBtn(ctx, restartRect, won ? 'Replay Level 1' : 'Retry Level 1', pointer, true);
    this._drawSmallBtn(ctx, menuRect, 'Main Menu', pointer, false);

    ctx.restore();
  }

  _drawSmallBtn(ctx, rect, label, pointer, accent = false) {
    const hovered = this._hit(pointer.x, pointer.y, rect);
    ctx.fillStyle = hovered
      ? 'rgba(156, 88, 38, 0.92)'
      : accent
        ? 'rgba(110, 58, 24, 0.88)'
        : 'rgba(34, 20, 14, 0.88)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = hovered || accent ? '#ffbe73' : '#b8763e';
    ctx.lineWidth = hovered ? 2 : 1.5;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e8';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 4);
  }

  _hit(px, py, rect) {
    return Boolean(rect && px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h);
  }
}
