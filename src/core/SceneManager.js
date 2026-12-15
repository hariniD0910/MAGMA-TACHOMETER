/**
 * Basic scene manager handling scene registration, transitions, updates, and rendering.
 */
export class SceneManager {
  constructor(context) {
    this.context = context;
    this.scenes = new Map();
    this.currentScene = null;
    this.currentSceneName = null;
  }

  register(name, scene) {
    this.scenes.set(name, scene);
  }

  switchTo(name, params = {}) {
    const nextScene = this.scenes.get(name);
    if (!nextScene) {
      throw new Error(`Scene "${name}" is not registered.`);
    }

    if (this.currentScene && typeof this.currentScene.onExit === 'function') {
      this.currentScene.onExit();
    }

    this.currentScene = nextScene;
    this.currentSceneName = name;

    if (typeof this.currentScene.onEnter === 'function') {
      this.currentScene.onEnter(params, this.context);
    }
  }

  update(dt) {
    if (this.currentScene && typeof this.currentScene.update === 'function') {
      this.currentScene.update(dt, this.context);
    }
  }

  render(ctx) {
    if (this.currentScene && typeof this.currentScene.render === 'function') {
      this.currentScene.render(ctx, this.context);
    }
  }
}
