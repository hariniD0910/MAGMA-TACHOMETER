/**
 * Save Manager with safe localStorage persistence, schema validation,
 * and sensible defaults for corrupted or missing save data.
 */
const PROGRESSION_SAVE_KEY = 'magma_tachometer_progression_v1';

export function createDefaultSaveData() {
  return {
    version: 1,
    hasSave: false,
    highestUnlockedLevel: 1,
    lastPlayedLevel: 1,
    completedLevels: [],
    bestRecords: {},
    tutorialMastery: {
      mastered: 0,
      skipped: 0,
      total: 7,
    },
    finalVictory: false,
    updatedAt: null,
  };
}

export class SaveManager {
  constructor(storageKey = PROGRESSION_SAVE_KEY) {
    this.storageKey = storageKey;
  }

  load() {
    const fallback = createDefaultSaveData();
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        return fallback;
      }
      const parsed = JSON.parse(raw);
      return this.validate(parsed);
    } catch {
      return fallback;
    }
  }

  validate(raw) {
    const def = createDefaultSaveData();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return def;
    }

    const completedLevels = Array.isArray(raw.completedLevels)
      ? Array.from(
          new Set(
            raw.completedLevels.filter(
              (id) => Number.isInteger(id) && id >= 1 && id <= 10
            )
          )
        ).sort((a, b) => a - b)
      : [];

    let highest = Number.isInteger(raw.highestUnlockedLevel)
      ? Math.max(1, Math.min(10, raw.highestUnlockedLevel))
      : 1;

    // Ensure consistency with completed levels
    for (const id of completedLevels) {
      if (id < 10) {
        highest = Math.max(highest, id + 1);
      }
    }

    const lastPlayedLevel = Number.isInteger(raw.lastPlayedLevel)
      ? Math.max(1, Math.min(highest, raw.lastPlayedLevel))
      : highest;

    const bestRecords = {};
    if (raw.bestRecords && typeof raw.bestRecords === 'object' && !Array.isArray(raw.bestRecords)) {
      for (const [k, v] of Object.entries(raw.bestRecords)) {
        const levelId = Number(k);
        if (
          Number.isInteger(levelId) &&
          levelId >= 1 &&
          levelId <= 10 &&
          v &&
          typeof v === 'object' &&
          typeof v.bestTimeSec === 'number' &&
          Number.isFinite(v.bestTimeSec) &&
          v.bestTimeSec > 0
        ) {
          bestRecords[levelId] = {
            bestTimeSec: Math.round(v.bestTimeSec * 100) / 100,
          };
        }
      }
    }

    const tm = raw.tutorialMastery && typeof raw.tutorialMastery === 'object'
      ? raw.tutorialMastery
      : def.tutorialMastery;

    const tutorialMastery = {
      mastered: Number.isInteger(tm.mastered) ? Math.max(0, Math.min(7, tm.mastered)) : 0,
      skipped: Number.isInteger(tm.skipped) ? Math.max(0, Math.min(7, tm.skipped)) : 0,
      total: 7,
    };

    return {
      version: 1,
      hasSave: Boolean(raw.hasSave) || completedLevels.length > 0 || highest > 1,
      highestUnlockedLevel: highest,
      lastPlayedLevel,
      completedLevels,
      bestRecords,
      tutorialMastery,
      finalVictory: Boolean(raw.finalVictory) || completedLevels.includes(10),
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    };
  }

  save(data) {
    const validated = this.validate(data);
    validated.updatedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(validated));
      return true;
    } catch {
      return false;
    }
  }

  clear() {
    try {
      window.localStorage.removeItem(this.storageKey);
      return true;
    } catch {
      return false;
    }
  }
}
