/**
 * Ten-Level Progression Manager.
 * Enforces sequential unlocks (1 -> 2 -> ... -> 10 -> Final Victory),
 * tracks completed levels, best completion times, and tutorial mastery.
 */
export class ProgressionManager {
  constructor(saveManager) {
    this.saveManager = saveManager;
    this.state = this.saveManager.load();
  }

  reload() {
    this.state = this.saveManager.load();
    return this.state;
  }

  resetAll() {
    this.saveManager.clear();
    this.state = this.saveManager.load();
    return this.state;
  }

  hasSavedProgress() {
    return Boolean(this.state.hasSave);
  }

  getHighestUnlockedLevel() {
    return this.state.highestUnlockedLevel;
  }

  isLevelUnlocked(levelId) {
    return levelId >= 1 && levelId <= this.state.highestUnlockedLevel;
  }

  isLevelCompleted(levelId) {
    return this.state.completedLevels.includes(levelId);
  }

  getBestRecord(levelId) {
    return this.state.bestRecords[levelId] || null;
  }

  getTutorialMastery() {
    return { ...this.state.tutorialMastery };
  }

  hasFinalVictory() {
    return Boolean(this.state.finalVictory);
  }

  markLevelStarted(levelId) {
    if (!this.isLevelUnlocked(levelId)) {
      return false;
    }
    this.state.hasSave = true;
    this.state.lastPlayedLevel = levelId;
    this.saveManager.save(this.state);
    return true;
  }

  getContinueLevelIndex() {
    if (!this.hasSavedProgress()) {
      return null;
    }
    const targetLevel = Math.max(
      1,
      Math.min(this.state.highestUnlockedLevel, this.state.lastPlayedLevel || 1)
    );
    return targetLevel - 1;
  }

  recordLevelCompletion(levelId, { elapsedSec = null, tutorialMastery = null } = {}) {
    if (levelId < 1 || levelId > 10) {
      return false;
    }

    this.state.hasSave = true;

    if (!this.state.completedLevels.includes(levelId)) {
      this.state.completedLevels.push(levelId);
      this.state.completedLevels.sort((a, b) => a - b);
    }

    if (levelId < 10 && this.state.highestUnlockedLevel < levelId + 1) {
      this.state.highestUnlockedLevel = levelId + 1;
    }

    if (levelId === 10) {
      this.state.finalVictory = true;
    }

    if (typeof elapsedSec === 'number' && Number.isFinite(elapsedSec) && elapsedSec > 0) {
      const prev = this.state.bestRecords[levelId];
      if (!prev || elapsedSec < prev.bestTimeSec) {
        this.state.bestRecords[levelId] = {
          bestTimeSec: Math.round(elapsedSec * 100) / 100,
        };
      }
    }

    if (levelId === 1 && tutorialMastery) {
      if (tutorialMastery.mastered >= this.state.tutorialMastery.mastered) {
        this.state.tutorialMastery = {
          mastered: tutorialMastery.mastered,
          skipped: tutorialMastery.skipped,
          total: tutorialMastery.total || 7,
        };
      }
    }

    this.state.lastPlayedLevel = levelId < 10 ? levelId + 1 : 10;
    this.saveManager.save(this.state);
    return true;
  }
}
