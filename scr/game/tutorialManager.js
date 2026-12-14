import { LessonManager } from './lessonManager.js';

/**
 * Interactive Tutorial Manager for Level 1: Infernal Kingdom.
 * Evaluates actual gameplay state for each of the 7 lessons in order.
 */
export class TutorialManager {
  constructor() {
    this.lessonManager = new LessonManager();
    this.progress = this._createInitialProgress();
    this.feedback = '';
  }

  _createInitialProgress() {
    return {
      lessonStartTime: 0,
      holdTimer: 0,
      reachedRedline: false,
      cooledAfterRedline: false,
      initialVentState: null,
      sawVentTransition: false,
      lesson6StartStation: null,
      movedBetweenStationsWithShadow: false,
      gateHoldTimer: 0,
    };
  }

  init(lessonDefs) {
    this.lessonManager.loadLessons(lessonDefs);
    this.progress = this._createInitialProgress();
    this.feedback = '';
  }

  retryCurrentLesson(gameState) {
    this.lessonManager.retryCurrent();
    this.progress = this._createInitialProgress();

    const cur = this.lessonManager.getCurrentLesson();
    if (cur && cur.id === 'lesson-4' && gameState?.heatSystem) {
      gameState.heatSystem.reset();
    }
    if (cur && cur.id === 'lesson-6' && gameState?.playerController) {
      this.progress.lesson6StartStation = gameState.playerController.currentStationId;
    }
    this.feedback = cur ? `Retrying Lesson ${cur.number}: ${cur.title}` : '';
  }

  requestSkip() {
    const res = this.lessonManager.requestSkip();
    if (!res.ok) {
      this.feedback = 'Final objective (Lesson 7) cannot be skipped.';
    } else {
      this.feedback = 'Confirm Skip? You will not earn mastery for a skipped lesson.';
    }
    return res;
  }

  confirmSkip(gameState) {
    const ok = this.lessonManager.confirmSkip();
    if (ok) {
      this.progress = this._createInitialProgress();
      const next = this.lessonManager.getCurrentLesson();
      if (next && next.id === 'lesson-6' && gameState?.playerController) {
        this.progress.lesson6StartStation = gameState.playerController.currentStationId;
      }
      this.feedback = next ? `Skipped. Now on Lesson ${next.number}: ${next.title}` : '';
    }
    return ok;
  }

  cancelSkip() {
    this.lessonManager.cancelSkip();
    this.feedback = '';
  }

  update(dt, gameState) {
    const lesson = this.lessonManager.getCurrentLesson();
    if (!lesson || dt <= 0) {
      return { completedLesson: null, gateActivated: false };
    }

    const {
      rpmController,
      heatSystem,
      stabilitySystem,
      machineManager,
      playerController,
      ventSystem,
      shadowSystem,
    } = gameState;

    let completed = false;
    let gateActivated = false;

    switch (lesson.id) {
      case 'lesson-1': {
        // Activate Tachometer Drive at st-tach and observe RPM needle rise
        const m = machineManager.getMachine('l1-tach-drive');
        if (m && m.active && rpmController.currentRpm >= 150) {
          this.progress.holdTimer += dt;
          if (this.progress.holdTimer >= 0.8) {
            completed = true;
          }
        } else {
          this.progress.holdTimer = 0;
        }
        break;
      }

      case 'lesson-2': {
        // Use lever/gear to bring RPM into normal target range (400-800 RPM)
        const inTargetRange =
          rpmController.currentRpm >= rpmController.normalMinRpm &&
          rpmController.currentRpm <= rpmController.normalMaxRpm;
        if (inTargetRange) {
          this.progress.holdTimer += dt;
          if (this.progress.holdTimer >= 0.8) {
            completed = true;
          }
        } else {
          this.progress.holdTimer = 0;
        }
        break;
      }

      case 'lesson-3': {
        // Move to COUPLED station, activate Coupled Driver, observe Coupled Driven respond
        const atCoupled =
          playerController.state === 'IDLE' &&
          playerController.currentStationId === 'st-coupled';
        const driver = machineManager.getMachine('l1-coupled-driver');
        const driverFw = machineManager.flywheelSystem.getFlywheel('l1-coupled-driver');
        const drivenFw = machineManager.flywheelSystem.getFlywheel('l1-coupled-driven');

        if (
          atCoupled &&
          driver?.active &&
          driverFw &&
          drivenFw &&
          drivenFw.currentRpm > 50 &&
          drivenFw.direction === -driverFw.direction
        ) {
          this.progress.holdTimer += dt;
          if (this.progress.holdTimer >= 0.8) {
            completed = true;
          }
        } else {
          this.progress.holdTimer = 0;
        }
        break;
      }

      case 'lesson-4': {
        // Controlled Redline & Overheating exercise: cross redline to warm up, then cool back down <= 800
        if (rpmController.currentRpm >= rpmController.redlineRpm && heatSystem.heat >= 4) {
          this.progress.reachedRedline = true;
        }
        if (
          this.progress.reachedRedline &&
          rpmController.currentRpm <= rpmController.normalMaxRpm &&
          heatSystem.heat <= 10 &&
          !heatSystem.overheated
        ) {
          this.progress.cooledAfterRedline = true;
          completed = true;
        }
        break;
      }

      case 'lesson-5': {
        // Observe basalt vent transition and operate GATE flywheel safely (not during ERUPTION)
        const vent = ventSystem.getVent('vent-l1-gate');
        if (vent) {
          if (!this.progress.initialVentState) {
            this.progress.initialVentState = vent.state;
          } else if (vent.state !== this.progress.initialVentState) {
            this.progress.sawVentTransition = true;
          }

          const gateFly = machineManager.getMachine('l1-gate-fly');
          const atGate =
            playerController.state === 'IDLE' &&
            playerController.currentStationId === 'st-gate';

          if (
            this.progress.sawVentTransition &&
            atGate &&
            gateFly?.active &&
            vent.state !== 'ERUPTION'
          ) {
            completed = true;
          }
        }
        break;
      }

      case 'lesson-6': {
        // Observe 3-second delayed shadow reproducing route between stations
        if (!this.progress.lesson6StartStation) {
          this.progress.lesson6StartStation = playerController.currentStationId;
        }
        if (
          shadowSystem.active &&
          playerController.state === 'IDLE' &&
          playerController.currentStationId !== this.progress.lesson6StartStation
        ) {
          this.progress.movedBetweenStationsWithShadow = true;
        }
        if (
          this.progress.movedBetweenStationsWithShadow &&
          shadowSystem.active &&
          shadowSystem.wx !== null
        ) {
          this.progress.holdTimer += dt;
          if (this.progress.holdTimer >= 1.2) {
            completed = true;
          }
        }
        break;
      }

      case 'lesson-7': {
        // Final machine objective: required flywheels in target range (400-800), Stable, gate flywheel active for 3.0s
        const gateFly = machineManager.getMachine('l1-gate-fly');
        const inTargetRange =
          rpmController.currentRpm >= rpmController.normalMinRpm &&
          rpmController.currentRpm <= rpmController.normalMaxRpm;
        const isStable = stabilitySystem.status === 'Stable';

        if (gateFly?.active && inTargetRange && isStable) {
          this.progress.gateHoldTimer += dt;
          if (this.progress.gateHoldTimer >= 3.0) {
            completed = true;
            gateActivated = true;
          }
        } else {
          this.progress.gateHoldTimer = Math.max(0, this.progress.gateHoldTimer - dt * 0.5);
        }
        break;
      }

      default:
        break;
    }

    if (completed) {
      const finished = lesson;
      this.lessonManager.completeCurrentAsMastered();
      this.progress = this._createInitialProgress();
      const next = this.lessonManager.getCurrentLesson();
      if (next && next.id === 'lesson-6') {
        this.progress.lesson6StartStation = playerController.currentStationId;
      }
      this.feedback = `Mastered Lesson ${finished.number}: ${finished.title}!`;
      return { completedLesson: finished, gateActivated };
    }

    return { completedLesson: null, gateActivated: false };
  }
}
