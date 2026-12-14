import { SaveManager } from '../src/core/saveManager.js';
import { ProgressionManager } from '../src/game/progressionManager.js';

function assertEqual(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

export function runProgressionTests() {
  const results = [];
  const TEST_KEY = 'magma_tachometer_progression_test_tmp';

  function test(name, fn) {
    try {
      window.localStorage.removeItem(TEST_KEY);
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    } finally {
      window.localStorage.removeItem(TEST_KEY);
    }
  }

  // 1. Initial unlock state & Continue before save
  test('Only Level 1 is unlocked initially and Continue returns null before save', () => {
    const sm = new SaveManager(TEST_KEY);
    const pm = new ProgressionManager(sm);

    assertEqual(pm.isLevelUnlocked(1), true, 'Level 1 unlocked');
    assertEqual(pm.isLevelUnlocked(2), false, 'Level 2 locked');
    assertEqual(pm.isLevelUnlocked(5), false, 'Level 5 locked');
    assertEqual(pm.getContinueLevelIndex(), null, 'Continue is null before save');
  });

  // 2. All five unlock transitions + final victory + refresh persistence
  test('Completing Levels 1-5 unlocks sequentially, records final victory, and persists across reload', () => {
    const sm = new SaveManager(TEST_KEY);
    const pm = new ProgressionManager(sm);

    pm.recordLevelCompletion(1, { elapsedSec: 42.5, tutorialMastery: { mastered: 6, skipped: 1, total: 7 } });
    assertEqual(pm.isLevelCompleted(1), true, 'L1 completed');
    assertEqual(pm.isLevelUnlocked(2), true, 'L2 unlocked');
    assertEqual(pm.isLevelUnlocked(3), false, 'L3 still locked');

    pm.recordLevelCompletion(2, { elapsedSec: 55.2 });
    assertEqual(pm.isLevelUnlocked(3), true, 'L3 unlocked');

    pm.recordLevelCompletion(3, { elapsedSec: 61.0 });
    assertEqual(pm.isLevelUnlocked(4), true, 'L4 unlocked');

    pm.recordLevelCompletion(4, { elapsedSec: 70.4 });
    assertEqual(pm.isLevelUnlocked(5), true, 'L5 unlocked');
    assertEqual(pm.hasFinalVictory(), false, 'Final victory false before L5');

    pm.recordLevelCompletion(5, { elapsedSec: 88.8 });
    assertEqual(pm.hasFinalVictory(), true, 'Final victory recorded on L5 completion');

    // Simulate browser refresh by creating fresh SaveManager + ProgressionManager
    const pmReloaded = new ProgressionManager(new SaveManager(TEST_KEY));
    assertEqual(pmReloaded.getHighestUnlockedLevel(), 5, 'Persisted highestUnlockedLevel 5');
    assertEqual(pmReloaded.state.completedLevels.length, 5, 'Persisted 5 completed levels');
    assertEqual(pmReloaded.getBestRecord(1).bestTimeSec, 42.5, 'Persisted best record L1');
    assertEqual(pmReloaded.getTutorialMastery().mastered, 6, 'Persisted tutorial mastery');
    assertEqual(pmReloaded.hasFinalVictory(), true, 'Persisted final victory');
    assertEqual(pmReloaded.getContinueLevelIndex(), 4, 'Continue points to Level 5 (index 4)');
  });

  // 3. Restarting/replaying Level 1 does not erase completed levels
  test('Starting or restarting Level 1 preserves previously completed levels', () => {
    const sm = new SaveManager(TEST_KEY);
    const pm = new ProgressionManager(sm);

    pm.recordLevelCompletion(1, { elapsedSec: 30 });
    pm.recordLevelCompletion(2, { elapsedSec: 40 });
    pm.markLevelStarted(1);

    assertEqual(pm.isLevelCompleted(1), true, 'L1 still completed');
    assertEqual(pm.isLevelCompleted(2), true, 'L2 still completed');
    assertEqual(pm.getContinueLevelIndex(), 0, 'Continue points to last played Level 1');
  });

  // 4. Invalid save-data recovery
  test('SaveManager safely recovers from corrupted JSON and invalid field types', () => {
    window.localStorage.setItem(TEST_KEY, '{corrupted_json!!');
    const sm = new SaveManager(TEST_KEY);
    const recovered1 = sm.load();
    assertEqual(recovered1.highestUnlockedLevel, 1, 'Corrupted JSON falls back to Level 1');
    assertEqual(recovered1.completedLevels.length, 0, 'Corrupted JSON falls back to empty completions');

    window.localStorage.setItem(
      TEST_KEY,
      JSON.stringify({
        highestUnlockedLevel: 999,
        completedLevels: [0, -1, 'bad', 2, 2, 99],
        bestRecords: { 2: { bestTimeSec: -50 }, 9: { bestTimeSec: 10 } },
      })
    );
    const recovered2 = sm.load();
    assertEqual(recovered2.highestUnlockedLevel, 5, 'Out-of-range highest clamped to 5');
    assertEqual(recovered2.completedLevels.join(','), '2', 'Invalid level IDs filtered & deduplicated');
    assertEqual(Object.keys(recovered2.bestRecords).length, 0, 'Invalid best records rejected');
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  };
}
