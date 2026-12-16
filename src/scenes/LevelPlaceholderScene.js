import { Camera2D } from '../render/Camera2D.js';
import { IsoRenderer } from '../render/IsoRenderer.js';
import { AnimationManager } from '../render/animationManager.js';
import { EffectsManager } from '../render/effectsManager.js';
import { StationManager } from '../game/stationManager.js';
import { PathManager } from '../game/pathManager.js';
import { PlayerController } from '../game/playerController.js';
import { MachineManager } from '../game/machineManager.js';
import { StationInteraction } from '../game/stationInteraction.js';
import { RpmController } from '../game/rpmController.js';
import { HeatSystem } from '../game/heatSystem.js';
import { StabilitySystem } from '../game/stabilitySystem.js';
import { HazardManager } from '../game/hazardManager.js';
import { CrustSystem } from '../game/crustSystem.js';
import { VentSystem } from '../game/ventSystem.js';
import { ShadowSystem } from '../game/shadowSystem.js';
import { PauseManager } from '../game/pauseManager.js';
import { FeedbackManager } from '../game/feedbackManager.js';
import { ControlPanel } from '../ui/controlPanel.js';
import { Hud } from '../ui/hud.js';
import { Level1Controller, LEVEL_OUTCOME } from '../levels/level1.js';
import { Level2Controller } from '../levels/level2.js';
import { Level3Controller } from '../levels/level3.js';
import { Level4Controller } from '../levels/level4.js';
import { Level5Controller } from '../levels/level5.js';
import { AdvancedLevelController } from '../levels/advancedLevel.js';
import { SOUND_EVENTS } from '../audio/soundEvents.js';
import { LEVEL_DATA } from '../data/levelData.js';

/**
 * Main Gameplay Level Scene:
 * Integrates 8-layer isometric 2.5D rendering, station navigation, interactive controls,
 * coupled flywheel RPM/heat/stability, basalt vents, 3-second delayed shadow, and live HUD.
 */
export class LevelPlaceholderScene {
  constructor() {
    this.levelIndex = 0;
    this.animTime = 0;
    this.camera = null;
    this.renderer = null;

    this.stationManager = new StationManager();
    this.pathManager = new PathManager();
    this.playerController = new PlayerController({
      stationManager: this.stationManager,
      pathManager: this.pathManager,
      moveSpeed: 2.6,
    });
    this.machineManager = new MachineManager();
    this.stationInteraction = new StationInteraction({
      machineManager: this.machineManager,
      playerController: this.playerController,
    });
    this.rpmController = null;
    this.heatSystem = null;
    this.stabilitySystem = null;
    this.hazardManager = new HazardManager();
    this.crustSystem = new CrustSystem();
    this.ventSystem = null;
    this.shadowSystem = null;
    this.simulationTimeMs = 0;

    this.pauseManager = new PauseManager();
    this.feedbackManager = new FeedbackManager();
    this.animationManager = new AnimationManager();
    this.effectsManager = new EffectsManager();
    this.controlPanel = new ControlPanel();
    this.hud = new Hud();
    this.level1Controller = new Level1Controller();
    this.level2Controller = null;
    this.level3Controller = null;
    this.level4Controller = null;
    this.level5Controller = null;
    this.advancedLevelControllers = new Map();
    this.activeLevelController = null;

    this.gridSize = 5;
    this.worldCursor = { wx: 0, wy: 0 };
    this.hoverTile = null;
    this.hoveredStationId = null;
    this.hoveredStationValid = true;
    this.activePathEdges = new Set();
    this.navError = false;
    this.dragDistance = 0;
  }

  onEnter(params = {}, context) {
    if (!this.camera) {
      this.camera = new Camera2D(context.config);
    }
    if (!this.renderer) {
      this.renderer = new IsoRenderer(context.config);
    }
    if (!this.rpmController) {
      this.rpmController = new RpmController(context.config.MECHANICS.RPM);
      this.heatSystem = new HeatSystem(
        context.config.MECHANICS.HEAT,
        context.config.MECHANICS.RPM
      );
      this.stabilitySystem = new StabilitySystem(context.config.MECHANICS.STABILITY);
    }
    if (!this.ventSystem) {
      this.ventSystem = new VentSystem({
        durations: context.config.MECHANICS.VENT.DURATIONS,
        hazardManager: this.hazardManager,
        crustSystem: this.crustSystem,
        pathManager: this.pathManager,
        machineManager: this.machineManager,
      });
    }
    if (!this.shadowSystem) {
      this.shadowSystem = new ShadowSystem({
        delayMs: context.config.MECHANICS.SHADOW_HAZARD_DELAY_SEC * 1000,
      });
    }
    if (!this.level2Controller) {
      this.level2Controller = new Level2Controller(
        context.config.MECHANICS.RPM,
        context.config.MECHANICS.HEAT
      );
    }
    if (!this.level3Controller) {
      this.level3Controller = new Level3Controller(context.config.MECHANICS.RPM);
    }
    if (!this.level4Controller) {
      this.level4Controller = new Level4Controller(context.config.MECHANICS.RPM);
    }
    if (!this.level5Controller) {
      this.level5Controller = new Level5Controller(context.config.MECHANICS.RPM);
    }
    for (const advanced of [
      { id: 6, title: 'Crystal Furnace', objective: 'Charge the crystal chain and stabilize all four flywheels.' },
      { id: 7, title: 'Skyforge Citadel', objective: 'Synchronize both turbines and restore the aerial gate.' },
      { id: 8, title: 'Obsidian Labyrinth', objective: 'Power the maze wheels and hold the shadow network stable.' },
      { id: 9, title: 'Stormcore Reactor', objective: 'Balance both surge relays and stabilize the reactor.' },
      { id: 10, title: 'Eternal Magma Core', objective: 'Synchronize every branch and stabilize the primordial core.', holdSeconds: 5 },
    ]) {
      if (!this.advancedLevelControllers.has(advanced.id)) {
        this.advancedLevelControllers.set(advanced.id, new AdvancedLevelController(advanced));
      }
    }

    const count = context.config.LEVELS.length;
    const requested = Number.isInteger(params.levelIndex) ? params.levelIndex : 0;
    this.levelIndex = ((requested % count) + count) % count;
    this._loadLevelData(context);

    if (params.saveProgress && context.storage) {
      const level = context.config.LEVELS[this.levelIndex];
      context.storage.saveProgress({
        levelIndex: this.levelIndex,
        levelName: level.name,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  _loadLevelData(context) {
    const level = context.config.LEVELS[this.levelIndex];
    const data = LEVEL_DATA[level.id] || LEVEL_DATA[1];

    this.stationManager.loadStations(data.stations);
    this.pathManager.loadGraph(this.stationManager, data.edges);
    this.playerController.placeAtStation(data.startStationId);
    this.machineManager.loadMachines(data.machinery || [], data.assembly || null);
    this.ventSystem.loadVents(data.vents || []);

    this.pauseManager.resume();
    this.ventSystem.setPaused(false);
    context.audio?.setPaused(false);
    context.audio?.startAmbience(level.id);
    context.soundEvents?.reset();
    this.lastOutcome = LEVEL_OUTCOME.PLAYING;
    this.lastVentState = null;
    this.lastHeatState = null;
    this.lastRpmZone = null;
    this.animationManager.reset();
    this.effectsManager.reset();
    this.simulationTimeMs = 0;
    this.shadowSystem.reset(0);
    this.shadowSystem.update(0, this.playerController.getSnapshot());

    this.stationInteraction.selectedMachineId = null;
    this.stationInteraction.lastFeedback = 'Move to a station to operate its machinery.';
    this.stationInteraction.lastError = false;
    this.stationInteraction.syncSelectionWithPlayer();

    this.rpmController.computeCoupledDriveRpm(this.machineManager.getAllMachines());
    this.rpmController.reset(this.rpmController.driveRpm);
    this.heatSystem.reset();
    this.stabilitySystem.evaluate({
      rpmController: this.rpmController,
      heatSystem: this.heatSystem,
      validConnections: true,
      activeHazards: 0,
    });
    this._evaluateFeedback();

    if (level.id === 1) {
      this.level1Controller.init();
      this.activeLevelController = this.level1Controller;
    } else if (level.id === 2) {
      this.level2Controller.init({
        surgeDefs: data.lavaSurges || [],
        hazardManager: this.hazardManager,
        pathManager: this.pathManager,
        machineManager: this.machineManager,
      });
      this.activeLevelController = this.level2Controller;
    } else if (level.id === 3) {
      this.level3Controller.init({ machineManager: this.machineManager });
      this.activeLevelController = this.level3Controller;
    } else if (level.id === 4) {
      this.level4Controller.init({
        bridgeDefs: data.bridges || [],
        pathManager: this.pathManager,
        stationManager: this.stationManager,
        machineManager: this.machineManager,
      });
      this.activeLevelController = this.level4Controller;
    } else if (level.id === 5) {
      this.level5Controller.init({ machineManager: this.machineManager });
      this.activeLevelController = this.level5Controller;
    } else if (level.id >= 6 && level.id <= 10) {
      this.activeLevelController = this.advancedLevelControllers.get(level.id);
      this.activeLevelController?.init();
    } else {
      this.activeLevelController = null;
    }

    this.animTime = 0;
    this.navError = false;
    this.activePathEdges.clear();
    this.camera.setPosition(2.0, 2.0, true);
    this.camera.setZoom(context.config.CAMERA.DEFAULT_ZOOM, true);
  }

  update(dt, context) {
    const { input, sceneManager, config, engine } = context;
    const count = config.LEVELS.length;

    // Pause / Resume toggle
    if (input.wasKeyPressed('KeyP') || input.wasKeyPressed('Escape')) {
      const nowPaused = this.pauseManager.toggle();
      this.ventSystem.setPaused(nowPaused);
      this.level2Controller?.setPaused(nowPaused);
      context.audio?.setPaused(nowPaused);
      context.audio?.[nowPaused ? 'playBack' : 'playSelect']();
      return;
    }

    // HUD Pause Button or Pause Menu clicks
    if (
      input.pointer.pressed &&
      this.hud.isPointInHudControls(input.pointer.x, input.pointer.y, this.pauseManager.isPaused())
    ) {
      this.hud.handleClick(input.pointer.x, input.pointer.y, {
        pauseManager: this.pauseManager,
        onResume: () => {
          this.pauseManager.resume();
          this.ventSystem.setPaused(false);
          this.level2Controller?.setPaused(false);
          context.audio?.playSelect();
        },
        onRestart: () => {
          context.audio?.playSelect();
          this._loadLevelData(context);
        },
        onMenu: () => {
          context.audio?.playBack();
          sceneManager.switchTo('title');
        },
      });
      this.ventSystem.setPaused(this.pauseManager.isPaused());
      this.level2Controller?.setPaused(this.pauseManager.isPaused());
      context.audio?.setPaused(this.pauseManager.isPaused());
      return;
    }

    // When paused: freeze all simulation (RPM, heat, vents, shadow, player), allow menu navigation
    if (this.pauseManager.isPaused()) {
      this.camera.update(0, engine.metrics);
      if (input.wasKeyPressed('ArrowUp') || input.wasKeyPressed('KeyW')) {
        this.pauseManager.moveFocus(-1);
        context.audio?.playHover();
      } else if (input.wasKeyPressed('ArrowDown') || input.wasKeyPressed('KeyS')) {
        this.pauseManager.moveFocus(1);
        context.audio?.playHover();
      } else if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
        const action = this.pauseManager.getFocusedAction();
        if (action === 'resume') {
          this.pauseManager.resume();
          this.ventSystem.setPaused(false);
          context.audio?.playSelect();
        } else if (action === 'restart') {
          context.audio?.playSelect();
          this._loadLevelData(context);
        } else if (action === 'menu') {
          context.audio?.playBack();
          sceneManager.switchTo('title');
        }
      }
      return;
    }

    // Level 1 Tutorial / Outcome UI clicks
    if (
      input.pointer.pressed &&
      this.activeLevelController &&
      this.activeLevelController.isPointInUi(input.pointer.x, input.pointer.y)
    ) {
      this.activeLevelController.handleClick(
        input.pointer.x,
        input.pointer.y,
        this._getGameStateSnapshot(),
        {
          onRestart: () => this._loadLevelData(context),
          onMenu: () => sceneManager.switchTo('title'),
          audio: context.audio,
        }
      );
      return;
    }

    if (this.activeLevelController && this.activeLevelController.outcome !== LEVEL_OUTCOME.PLAYING) {
      if (this.activeLevelController === this.level5Controller) {
        this.level5Controller.update(dt, this._getGameStateSnapshot());
      }
      return;
    }

    this.animTime += dt;

    for (let i = 0; i < count; i += 1) {
      if (input.wasKeyPressed(`Digit${i + 1}`)) {
        const targetId = config.LEVELS[i].id;
        if (!context.progression || context.progression.isLevelUnlocked(targetId)) {
          this.levelIndex = i;
          context.progression?.markLevelStarted(targetId);
          this._loadLevelData(context);
        } else {
          context.audio?.playBack();
        }
        return;
      }
    }

    // Camera panning (Arrow keys or pointer drag outside ControlPanel)
    const panRate = 3.2 * dt;
    if (input.isKeyDown('ArrowUp')) {
      this.camera.panWorld(-panRate, -panRate);
    }
    if (input.isKeyDown('ArrowDown')) {
      this.camera.panWorld(panRate, panRate);
    }
    if (input.isKeyDown('ArrowLeft')) {
      this.camera.panWorld(-panRate, panRate);
    }
    if (input.isKeyDown('ArrowRight')) {
      this.camera.panWorld(panRate, -panRate);
    }

    const pointerInPanel = this.controlPanel.isPointInside(input.pointer.x, input.pointer.y);

    if (input.pointer.pressed) {
      this.dragDistance = 0;
    }
    if (!pointerInPanel && input.pointer.down && (input.pointer.dx !== 0 || input.pointer.dy !== 0)) {
      this.dragDistance += Math.hypot(input.pointer.dx, input.pointer.dy);
      if (this.dragDistance >= 4) {
        this.camera.panScreen(input.pointer.dx, input.pointer.dy);
      }
    }

    // Camera zooming (Wheel, Q/E, +/-)
    if (input.pointer.wheelDelta !== 0) {
      this.camera.adjustZoom(-input.pointer.wheelDelta * config.CAMERA.ZOOM_STEP);
    }
    if (input.wasKeyPressed('KeyE') || input.wasKeyPressed('Equal')) {
      this.camera.adjustZoom(config.CAMERA.ZOOM_STEP);
    }
    if (input.wasKeyPressed('KeyQ') || input.wasKeyPressed('Minus')) {
      this.camera.adjustZoom(-config.CAMERA.ZOOM_STEP);
    }
    if (input.wasKeyPressed('KeyR')) {
      this.camera.reset();
    }

    // Keyboard station navigation (WASD)
    let moveResult = null;
    if (input.wasKeyPressed('KeyW')) {
      moveResult = this.playerController.moveInScreenDirection(0, -1);
    } else if (input.wasKeyPressed('KeyS')) {
      moveResult = this.playerController.moveInScreenDirection(0, 1);
    } else if (input.wasKeyPressed('KeyA')) {
      moveResult = this.playerController.moveInScreenDirection(-1, 0);
    } else if (input.wasKeyPressed('KeyD')) {
      moveResult = this.playerController.moveInScreenDirection(1, 0);
    }
    if (moveResult) {
      this._handleMoveFeedback(moveResult, context);
    }

    // Keyboard mechanical station controls
    this._handleMachineKeyboard(input, context);

    // Advance deterministic simulation systems
    this.camera.update(dt, engine.metrics);
    this.playerController.update(dt);
    this.ventSystem.update(dt);

    this.simulationTimeMs += dt * 1000;
    this.shadowSystem.update(this.simulationTimeMs, this.playerController.getSnapshot());
    this.hazardManager.updateShadowHazard({
      shadowSystem: this.shadowSystem,
      playerController: this.playerController,
    });

    const machines = this.machineManager.getAllMachines();
    this.rpmController.computeCoupledDriveRpm(machines);
    this.rpmController.update(dt);
    this.heatSystem.update(dt, this.rpmController.currentRpm);

    const startId = (LEVEL_DATA[config.LEVELS[this.levelIndex].id] || LEVEL_DATA[1]).startStationId;
    const validConnections = machines
      .filter((m) => m.active && !m.locked)
      .every((m) => Boolean(this.pathManager.findPath(startId, m.stationId)));

    this.stabilitySystem.evaluate({
      rpmController: this.rpmController,
      heatSystem: this.heatSystem,
      validConnections,
      activeHazards: this.hazardManager.getActiveHazardCount(),
    });

    this.machineManager.update(dt, this.rpmController.currentRpm);
    this.stationInteraction.syncSelectionWithPlayer();
    this._evaluateFeedback();

    this.animationManager.update(dt, {
      rpmController: this.rpmController,
      heatSystem: this.heatSystem,
      machineManager: this.machineManager,
      vents: this.ventSystem.getAllVents(),
    });
    this.effectsManager.update(dt, {
      width: config.DISPLAY.LOGICAL_WIDTH,
      height: config.DISPLAY.LOGICAL_HEIGHT,
      mode: context.settings?.atmosphere || 'full',
      vents: this.ventSystem.getAllVents(),
      camera: this.camera,
    });

    if (this.activeLevelController) {
      this.activeLevelController.update(dt, {
        ...this._getGameStateSnapshot(),
        hazardManager: this.hazardManager,
        rpmConfig: config.MECHANICS.RPM,
        input,
      });
    }

    this._emitGameplayAudioEvents(context);

    // Control Panel click handling
    if (input.pointer.pressed && pointerInPanel) {
      this.controlPanel.handleClick(
        input.pointer.x,
        input.pointer.y,
        this.stationInteraction,
        context.audio
      );
      return;
    }

    // Screen-to-world conversion for station hover & click selection
    this.worldCursor = this.camera.screenToWorld(input.pointer.x, input.pointer.y);
    const gx = Math.round(this.worldCursor.wx);
    const gy = Math.round(this.worldCursor.wy);
    this.hoverTile =
      gx >= 0 && gx < this.gridSize && gy >= 0 && gy < this.gridSize ? { gx, gy } : null;

    const hoveredStation = this.stationManager.findStationAtWorld(
      this.worldCursor.wx,
      this.worldCursor.wy,
      0.55
    );
    this.hoveredStationId = hoveredStation ? hoveredStation.id : null;

    this.activePathEdges.clear();
    if (hoveredStation) {
      const originId = this.playerController.nextHopId || this.playerController.currentStationId;
      const preview = this.pathManager.findPath(originId, hoveredStation.id);
      this.hoveredStationValid = Boolean(preview);
      if (preview && preview.length > 1) {
        for (let i = 0; i < preview.length - 1; i += 1) {
          this.activePathEdges.add(`${preview[i]}->${preview[i + 1]}`);
        }
      }
    } else {
      this.hoveredStationValid = true;
    }

    // Click station or machine in world
    if (input.pointer.released && this.dragDistance < 6 && !pointerInPanel) {
      if (hoveredStation) {
        const clickResult = this.playerController.moveToStation(hoveredStation.id);
        this._handleMoveFeedback(clickResult, context);
      } else {
        const clickedMachine = this._findMachineAtWorld(this.worldCursor.wx, this.worldCursor.wy, 0.45);
        if (clickedMachine) {
          const res = this.stationInteraction.selectMachine(clickedMachine.id);
          context.audio?.[res.ok ? 'playSelect' : 'playBack']();
        }
      }
    }
  }

  _emitGameplayAudioEvents(context) {
    const se = context.soundEvents;
    if (!se) {
      return;
    }
    const nowMs = this.simulationTimeMs;

    // RPM Zone transitions
    const zone = this.rpmController.getZone();
    if (zone !== this.lastRpmZone) {
      if (zone === 'WARNING') {
        se.emit(SOUND_EVENTS.RPM_WARNING, nowMs);
      } else if (zone === 'REDLINE' || zone === 'CRITICAL') {
        se.emit(SOUND_EVENTS.REDLINE_WARNING, nowMs);
      }
      this.lastRpmZone = zone;
    }

    // Heat transitions
    if (this.heatSystem.state !== this.lastHeatState) {
      if (this.heatSystem.state === 'WARNING' || this.heatSystem.state === 'OVERHEATED') {
        se.emit(SOUND_EVENTS.OVERHEATING, nowMs);
      } else if (this.lastHeatState === 'WARNING' && this.heatSystem.state === 'COOL') {
        se.emit(SOUND_EVENTS.COOLING_STABILIZED, nowMs);
      }
      this.lastHeatState = this.heatSystem.state;
    }

    // Vent state transitions
    const vent = this.ventSystem.getAllVents()[0];
    if (vent && vent.state !== this.lastVentState) {
      if (vent.state === 'PRESSURE_BUILDING') se.emit(SOUND_EVENTS.VENT_PRESSURE, nowMs);
      else if (vent.state === 'WARNING') se.emit(SOUND_EVENTS.VENT_WARNING, nowMs);
      else if (vent.state === 'ERUPTION') se.emit(SOUND_EVENTS.VENT_ERUPTION, nowMs);
      else if (vent.state === 'BASALT_CRUSTING') se.emit(SOUND_EVENTS.BASALT_CRUSTING, nowMs);
      else if (vent.state === 'FRACTURE') se.emit(SOUND_EVENTS.CRUST_FRACTURE, nowMs);
      this.lastVentState = vent.state;
    }

    // Shadow warning
    const warnings = this.feedbackManager.getWarnings();
    if (warnings.some((w) => w.id === 'shadow_approaching')) {
      se.emit(SOUND_EVENTS.SHADOW_WARNING, nowMs);
    }

    // Level completion & Final reactor victory
    if (this.activeLevelController && this.activeLevelController.outcome !== this.lastOutcome) {
      if (this.activeLevelController.outcome === LEVEL_OUTCOME.WON) {
        const level = context.config.LEVELS[this.levelIndex];
        const isFinalLevel = level?.id === 10;
        se.emit(
          isFinalLevel ? SOUND_EVENTS.FINAL_REACTOR_VICTORY : SOUND_EVENTS.LEVEL_COMPLETE,
          nowMs
        );
        const tutorialMastery =
          level?.id === 1
            ? this.level1Controller.tutorial.lessonManager.getCounts()
            : null;
        context.progression?.recordLevelCompletion(level.id, {
          elapsedSec: this.simulationTimeMs / 1000,
          tutorialMastery,
        });
      }
      this.lastOutcome = this.activeLevelController.outcome;
    }
  }

  _getGameStateSnapshot() {
    return {
      rpmController: this.rpmController,
      heatSystem: this.heatSystem,
      stabilitySystem: this.stabilitySystem,
      machineManager: this.machineManager,
      playerController: this.playerController,
      ventSystem: this.ventSystem,
      shadowSystem: this.shadowSystem,
    };
  }

  _evaluateFeedback() {
    this.feedbackManager.evaluate({
      rpmController: this.rpmController,
      heatSystem: this.heatSystem,
      stabilitySystem: this.stabilitySystem,
      ventSystem: this.ventSystem,
      shadowSystem: this.shadowSystem,
      playerController: this.playerController,
    });
  }

  _handleMachineKeyboard(input, context) {
    let res = null;
    let eventName = null;
    if (input.wasKeyPressed('Space') || input.wasKeyPressed('KeyF')) {
      res = this.stationInteraction.toggleSelectedPower();
      if (res?.ok) {
        eventName = res.machine?.active
          ? SOUND_EVENTS.MACHINE_ACTIVATE
          : SOUND_EVENTS.MACHINE_DEACTIVATE;
      }
    } else if (input.wasKeyPressed('Tab')) {
      res = this.stationInteraction.cycleSelectedMachine();
      eventName = SOUND_EVENTS.STATION_SELECT;
    } else if (input.wasKeyPressed('KeyZ')) {
      res = this.stationInteraction.setSelectedLever(1);
      eventName = SOUND_EVENTS.LEVER_OPERATE;
    } else if (input.wasKeyPressed('KeyX')) {
      res = this.stationInteraction.setSelectedLever(2);
      eventName = SOUND_EVENTS.LEVER_OPERATE;
    } else if (input.wasKeyPressed('KeyC')) {
      res = this.stationInteraction.setSelectedLever(3);
      eventName = SOUND_EVENTS.LEVER_OPERATE;
    } else if (input.wasKeyPressed('BracketLeft')) {
      const sel = this.stationInteraction.getSelectedMachine();
      if (sel) {
        res = this.stationInteraction.setSelectedGear(sel.gearRatio - 1);
        eventName = SOUND_EVENTS.GEAR_MOVEMENT;
      }
    } else if (input.wasKeyPressed('BracketRight')) {
      const sel = this.stationInteraction.getSelectedMachine();
      if (sel) {
        res = this.stationInteraction.setSelectedGear(sel.gearRatio + 1);
        eventName = SOUND_EVENTS.GEAR_MOVEMENT;
      }
    }

    if (res) {
      if (res.ok && eventName && context.soundEvents) {
        context.soundEvents.emit(eventName, this.simulationTimeMs);
      } else {
        context.audio?.[res.ok ? 'playSelect' : 'playBack']();
      }
    }
  }

  _findMachineAtWorld(wx, wy, radius) {
    let best = null;
    let bestDistSq = radius * radius;
    for (const m of this.machineManager.getAllMachines()) {
      const dx = m.wx - wx;
      const dy = m.wy - wy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestDistSq) {
        bestDistSq = d2;
        best = m;
      }
    }
    return best;
  }

  _handleMoveFeedback(result, context) {
    if (result.ok) {
      this.navError = false;
      if (context.soundEvents) {
        context.soundEvents.emit(SOUND_EVENTS.STATION_SELECT, this.simulationTimeMs);
        context.soundEvents.emit(SOUND_EVENTS.PLAYER_MOVE, this.simulationTimeMs);
      } else {
        context.audio?.playSelect();
      }
    } else if (
      result.reason === 'DISCONNECTED_STATION' ||
      result.reason === 'NO_PATH_IN_DIRECTION'
    ) {
      this.navError = true;
      context.audio?.playBack();
    }
  }

  render(ctx, context) {
    const level = context.config.LEVELS[this.levelIndex];
    const bgImage = context.assetLoader.getImage(level.backgroundAssetKey);
    const selectedMachine = this.stationInteraction.getSelectedMachine();

    this.renderer.renderScene(
      ctx,
      this.camera,
      {
        level,
        bgImage,
        animTime: this.animTime,
        gridSize: this.gridSize,
        hoverTile: this.hoverTile,
        worldCursor: this.worldCursor,
        paths: this.pathManager.getRenderSegments(),
        activePathEdges: this.activePathEdges,
        stations: this.stationManager.getAllStations(),
        hoveredStationId: this.hoveredStationId,
        hoveredStationValid: this.hoveredStationValid,
        player: this.playerController,
        machinery: this.machineManager.getAllMachines(),
        selectedMachineId: selectedMachine ? selectedMachine.id : null,
        navStatus: this.playerController.lastStatus,
        navError: this.navError,
        controlPanel: this.controlPanel,
        stationInteraction: this.stationInteraction,
        stationManager: this.stationManager,
        machineManager: this.machineManager,
        hud: this.hud,
        pauseManager: this.pauseManager,
        feedbackManager: this.feedbackManager,
        animationManager: this.animationManager,
        effectsManager: this.effectsManager,
        levelController: this.activeLevelController,
        governance: {
          rpmController: this.rpmController,
          heatSystem: this.heatSystem,
          stabilitySystem: this.stabilitySystem,
        },
        vents: this.ventSystem.getAllVents(),
        lavaSurges:
          this.activeLevelController === this.level2Controller
            ? this.level2Controller.lavaSurgeSystem?.getAllSurges() || []
            : [],
        shadow: this.shadowSystem.getSnapshot(),
      },
      context
    );
  }
}
