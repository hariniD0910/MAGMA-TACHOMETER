/**
 * Pause Manager.
 * Freezes the simulation clock, RPM, heat, vent timers, and shadow timing when paused,
 * and resumes them consistently.
 */
export class PauseManager {
  constructor() {
    this.paused = false;
    this.focusIndex = 0; // 0: Resume, 1: Restart Level, 2: Return to Menu
    this.options = [
      { id: 'resume', label: 'Resume Game (P / Esc)' },
      { id: 'restart', label: 'Restart Current Level' },
      { id: 'menu', label: 'Return to Main Menu' },
    ];
  }

  isPaused() {
    return this.paused;
  }

  pause() {
    this.paused = true;
    this.focusIndex = 0;
  }

  resume() {
    this.paused = false;
  }

  toggle() {
    if (this.paused) {
      this.resume();
    } else {
      this.pause();
    }
    return this.paused;
  }

  moveFocus(delta) {
    const len = this.options.length;
    this.focusIndex = (this.focusIndex + delta + len) % len;
  }

  getFocusedAction() {
    return this.options[this.focusIndex]?.id || 'resume';
  }
}
