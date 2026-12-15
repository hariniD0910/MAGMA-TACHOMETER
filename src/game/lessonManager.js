/**
 * Lesson State Manager.
 * Tracks lesson progression, Mastery vs Skipped status (never awarding mastery for skips),
 * Skip Confirmation, and Retry.
 */
export const LESSON_STATUS = Object.freeze({
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  MASTERED: 'MASTERED',
  SKIPPED: 'SKIPPED',
});

export class LessonManager {
  constructor() {
    this.lessons = [];
    this.currentIndex = 0;
    this.skipConfirmationPending = false;
  }

  loadLessons(lessonDefs = []) {
    this.lessons = lessonDefs.map((def, idx) => ({
      ...def,
      number: idx + 1,
      canSkip: def.canSkip !== undefined ? Boolean(def.canSkip) : true,
      status: idx === 0 ? LESSON_STATUS.ACTIVE : LESSON_STATUS.PENDING,
    }));
    this.currentIndex = 0;
    this.skipConfirmationPending = false;
  }

  getCurrentLesson() {
    return this.lessons[this.currentIndex] || null;
  }

  getAllLessons() {
    return this.lessons;
  }

  isAllDone() {
    return this.currentIndex >= this.lessons.length;
  }

  completeCurrentAsMastered() {
    const cur = this.getCurrentLesson();
    if (!cur) {
      return false;
    }
    cur.status = LESSON_STATUS.MASTERED;
    this.skipConfirmationPending = false;
    this._advance();
    return true;
  }

  requestSkip() {
    const cur = this.getCurrentLesson();
    if (!cur) {
      return { ok: false, reason: 'NO_ACTIVE_LESSON' };
    }
    if (!cur.canSkip) {
      return { ok: false, reason: 'FINAL_OBJECTIVE_REQUIRED' };
    }
    this.skipConfirmationPending = true;
    return { ok: true, needsConfirm: true };
  }

  confirmSkip() {
    const cur = this.getCurrentLesson();
    if (!cur || !cur.canSkip || !this.skipConfirmationPending) {
      return false;
    }
    cur.status = LESSON_STATUS.SKIPPED;
    this.skipConfirmationPending = false;
    this._advance();
    return true;
  }

  cancelSkip() {
    this.skipConfirmationPending = false;
  }

  retryCurrent() {
    const cur = this.getCurrentLesson();
    if (!cur) {
      return false;
    }
    cur.status = LESSON_STATUS.ACTIVE;
    this.skipConfirmationPending = false;
    return true;
  }

  _advance() {
    if (this.currentIndex < this.lessons.length) {
      this.currentIndex += 1;
      const next = this.getCurrentLesson();
      if (next && next.status === LESSON_STATUS.PENDING) {
        next.status = LESSON_STATUS.ACTIVE;
      }
    }
  }

  getCounts() {
    let mastered = 0;
    let skipped = 0;
    for (const l of this.lessons) {
      if (l.status === LESSON_STATUS.MASTERED) {
        mastered += 1;
      } else if (l.status === LESSON_STATUS.SKIPPED) {
        skipped += 1;
      }
    }
    return {
      mastered,
      skipped,
      total: this.lessons.length,
    };
  }
}
