/**
 * Centralized configuration for MAGMA TACHOMETER.
 * All gameplay logic remains in 2D; isometric values are for presentation only.
 */
export const CONFIG = Object.freeze({
  GAME_TITLE: 'MAGMA TACHOMETER',
  GAME_SUBTITLE: 'GOVERN THE FIRE. MASTER THE MACHINE.',
  VERSION: '1.0.0',

  MENU: Object.freeze({
    BACKGROUND_ASSET_KEY: 'level1Bg',
    BACKGROUND_ASSIGNED: true,
    OPTIONS: Object.freeze([
      Object.freeze({ id: 'new_game', label: 'New Game' }),
      Object.freeze({ id: 'continue', label: 'Continue' }),
      Object.freeze({ id: 'level_select', label: 'Level Select' }),
      Object.freeze({ id: 'how_to_play', label: 'How to Play' }),
      Object.freeze({ id: 'settings', label: 'Settings' }),
      Object.freeze({ id: 'credits', label: 'Credits' }),
      Object.freeze({ id: 'quit', label: 'Quit' }),
    ]),
  }),

  DISPLAY: Object.freeze({
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    BACKGROUND_COLOR: '#120c0a',
    MAX_DELTA_TIME: 0.05,
  }),

  ISOMETRIC: Object.freeze({
    TILE_WIDTH: 96,
    TILE_HEIGHT: 48,
    ORIGIN_X: 640,
    ORIGIN_Y: 230,
  }),

  CAMERA: Object.freeze({
    DEFAULT_ZOOM: 1.0,
    MIN_ZOOM: 0.65,
    MAX_ZOOM: 1.75,
    ZOOM_STEP: 0.1,
    PAN_SPEED: 380,
    SMOOTHING: 10,
    WORLD_MIN_X: -6,
    WORLD_MAX_X: 10,
    WORLD_MIN_Y: -6,
    WORLD_MAX_Y: 10,
  }),

  RENDER_LAYERS: Object.freeze([
    'background',
    'decoration',
    'paths',
    'stations',
    'player',
    'machinery',
    'effects',
    'hud',
  ]),

  MECHANICS: Object.freeze({
    LEVEL_COUNT: 10,
    SHADOW_HAZARD_DELAY_SEC: 3.0,
    RPM: Object.freeze({
      NORMAL_MIN: 400,
      NORMAL_MAX: 800,
      TARGET: 650,
      WARNING: 850,
      REDLINE: 1000,
      CRITICAL: 1100,
      MAX: 1300,
      ACCEL_RATE: 340,
      DECEL_RATE: 220,
      INERTIA: 1.15,
    }),
    HEAT: Object.freeze({
      MAX: 100,
      WARNING_THRESHOLD: 70,
      RECOVERY_THRESHOLD: 45,
      RISE_REDLINE_PER_SEC: 10,
      RISE_CRITICAL_PER_SEC: 24,
      COOL_SAFE_PER_SEC: 14,
      COOL_WARNING_PER_SEC: 6,
    }),
    STABILITY: Object.freeze({
      STABLE_MIN_SCORE: 70,
      UNSTABLE_MIN_SCORE: 35,
      TARGET_TOLERANCE_RPM: 150,
    }),
    VENT: Object.freeze({
      DURATIONS: Object.freeze({
        DORMANT: 4.0,
        PRESSURE_BUILDING: 3.5,
        WARNING: 2.5,
        ERUPTION: 3.0,
        BASALT_CRUSTING: 5.0,
        FRACTURE: 2.5,
        REACTIVATION: 1.0,
      }),
    }),
  }),

  LEVELS: Object.freeze([
    Object.freeze({ id: 1, key: 'level1', name: 'Infernal Kingdom', subtitle: 'Station Calibration & Primary Flywheel', backgroundAssetKey: 'level1Bg', backgroundPath: 'assets/images/level-1.png' }),
    Object.freeze({ id: 2, key: 'level2', name: 'Basalt Vent Conduit', subtitle: 'Vent Lifecycle & Thermal Pressure', backgroundAssetKey: 'level2Bg', backgroundPath: 'assets/images/level-2.png' }),
    Object.freeze({ id: 3, key: 'level3', name: 'Coupled Gearworks', subtitle: 'Dual Flywheel RPM Governance', backgroundAssetKey: 'level3Bg', backgroundPath: 'assets/images/level-3.png' }),
    Object.freeze({ id: 4, key: 'level4', name: 'Obsidian Shadow Crucible', subtitle: 'Three-Second Delayed Shadow Hazards', backgroundAssetKey: 'level4Bg', backgroundPath: 'assets/images/level-4.png' }),
    Object.freeze({ id: 5, key: 'level5', name: 'Primordial Caldera', subtitle: 'Multi-Stage Reactor Synchronization', backgroundAssetKey: 'level5Bg', backgroundPath: 'assets/images/level-5.png' }),
    Object.freeze({ id: 6, key: 'level6', name: 'Crystal Furnace', subtitle: 'Crystal Charging & Energy Balancing', backgroundAssetKey: 'level6Bg', backgroundPath: 'assets/images/level-6.png' }),
    Object.freeze({ id: 7, key: 'level7', name: 'Skyforge Citadel', subtitle: 'Timed Turbine Synchronization', backgroundAssetKey: 'level7Bg', backgroundPath: 'assets/images/level-7.png' }),
    Object.freeze({ id: 8, key: 'level8', name: 'Obsidian Labyrinth', subtitle: 'Shadow Maze & Gate Routing', backgroundAssetKey: 'level8Bg', backgroundPath: 'assets/images/level-8.png' }),
    Object.freeze({ id: 9, key: 'level9', name: 'Stormcore Reactor', subtitle: 'Electrical Surges & Thermal Control', backgroundAssetKey: 'level9Bg', backgroundPath: 'assets/images/level-9.png' }),
    Object.freeze({ id: 10, key: 'level10', name: 'Eternal Magma Core', subtitle: 'Final Primordial Synchronization', backgroundAssetKey: 'level10Bg', backgroundPath: 'assets/images/level-10.png' }),
  ]),

  ASSETS: Object.freeze({
    IMAGES: Object.freeze({
      level1Bg: 'assets/images/level-1.png',
      level2Bg: 'assets/images/level-2.png',
      level3Bg: 'assets/images/level-3.png',
      level4Bg: 'assets/images/level-4.png',
      level5Bg: 'assets/images/level-5.png',
      level6Bg: 'assets/images/level-6.png',
      level7Bg: 'assets/images/level-7.png',
      level8Bg: 'assets/images/level-8.png',
      level9Bg: 'assets/images/level-9.png',
      level10Bg: 'assets/images/level-10.png',
    }),
    AUDIO: Object.freeze({
      ambienceLevel1: 'assets/audio/ambience-infernal-kingdom.ogg',
      ambienceLevel2: 'assets/audio/ambience-ashen-rift.ogg',
      ambienceLevel3: 'assets/audio/ambience-clockwork-empire.ogg',
      ambienceLevel4: 'assets/audio/ambience-magma-highlands.ogg',
      ambienceLevel5: 'assets/audio/ambience-primordial-caldera.ogg',
      ambienceLevel6: 'assets/audio/ambience-crystal-furnace.ogg',
      ambienceLevel7: 'assets/audio/ambience-skyforge-citadel.ogg',
      ambienceLevel8: 'assets/audio/ambience-obsidian-labyrinth.ogg',
      ambienceLevel9: 'assets/audio/ambience-stormcore-reactor.ogg',
      ambienceLevel10: 'assets/audio/ambience-eternal-magma-core.ogg',
    }),
  }),
});
