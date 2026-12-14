import { CONFIG } from './config.js';
import { ErrorReporter } from './src/core/ErrorReporter.js';
import { AssetLoader } from './src/core/AssetLoader.js';
import { InputManager } from './src/core/InputManager.js';
import { SceneManager } from './src/core/SceneManager.js';
import { Engine } from './src/core/Engine.js';
import { StorageManager } from './src/core/StorageManager.js';
import { AudioManager } from './src/core/AudioManager.js';
import { SettingsManager } from './src/core/settingsManager.js';
import { SaveManager } from './src/core/saveManager.js';
import { ProgressionManager } from './src/game/progressionManager.js';
import { SoundEventDispatcher } from './src/audio/soundEvents.js';
import { BootScene } from './src/scenes/BootScene.js';
import { TitleScene } from './src/scenes/TitleScene.js';
import { LevelPlaceholderScene } from './src/scenes/LevelPlaceholderScene.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const errorBanner = document.getElementById('error-banner');

  const errorReporter = new ErrorReporter(errorBanner);
  errorReporter.attachGlobalHandlers();

  if (!canvas) {
    errorReporter.reportError('Canvas element #game-canvas not found in DOM.', 'Bootstrap');
    return;
  }

  const storage = new StorageManager();
  const saveManager = new SaveManager();
  const progression = new ProgressionManager(saveManager);
  const audio = new AudioManager();
  const settingsManager = new SettingsManager(storage, audio);
  const settings = settingsManager.getSettings();
  const soundEvents = new SoundEventDispatcher(audio);
  const assetLoader = new AssetLoader(errorReporter);
  const input = new InputManager(
    canvas,
    CONFIG.DISPLAY.LOGICAL_WIDTH,
    CONFIG.DISPLAY.LOGICAL_HEIGHT
  );

  // Respect browser autoplay restrictions: unlock Web Audio only after user gesture
  const unlockAudio = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  const sharedContext = {
    config: CONFIG,
    errorReporter,
    assetLoader,
    input,
    storage,
    saveManager,
    progression,
    settingsManager,
    settings,
    audio,
    soundEvents,
    sceneManager: null,
    engine: null,
  };

  const sceneManager = new SceneManager(sharedContext);
  sharedContext.sceneManager = sceneManager;

  const engine = new Engine({
    canvas,
    config: CONFIG,
    input,
    errorReporter,
    sceneManager,
  });
  sharedContext.engine = engine;

  sceneManager.register('boot', new BootScene());
  sceneManager.register('title', new TitleScene());
  sceneManager.register('level', new LevelPlaceholderScene());

  try {
    engine.init();
    sceneManager.switchTo('boot');
    engine.start();
  } catch (err) {
    errorReporter.reportError(
      err instanceof Error ? err.message : String(err),
      'Bootstrap'
    );
  }
}

window.addEventListener('DOMContentLoaded', bootstrap);
