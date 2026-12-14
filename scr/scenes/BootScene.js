/**
 * Boot scene: loads configured level assets and transitions to the Title scene.
 */
export class BootScene {
  constructor() {
    this.loadingStarted = false;
    this.loadingDone = false;
    this.summary = null;
  }

  onEnter(_params, context) {
    if (this.loadingStarted) {
      return;
    }
    this.loadingStarted = true;

    context.assetLoader.loadImages(context.config.ASSETS.IMAGES).then((summary) => {
      this.summary = summary;
      this.loadingDone = true;
      context.sceneManager.switchTo('title', { assetSummary: summary });
    });
  }

  update(_dt, _context) {
    // Loading completes asynchronously via AssetLoader promise.
  }

  render(ctx, context) {
    const { LOGICAL_WIDTH, LOGICAL_HEIGHT } = context.config.DISPLAY;
    const progress = context.assetLoader.getProgress();

    ctx.save();
    ctx.fillStyle = '#f6e7d8';
    ctx.textAlign = 'center';
    ctx.font = '700 38px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(context.config.GAME_TITLE, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 48);

    ctx.fillStyle = '#d48b5c';
    ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Initializing Systems & Checking Level Assets...', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 12);

    const barW = 420;
    const barH = 14;
    const barX = (LOGICAL_WIDTH - barW) / 2;
    const barY = LOGICAL_HEIGHT / 2 + 20;

    ctx.fillStyle = '#2a1a14';
    ctx.fillRect(barX, barY, barW, barH);

    ctx.fillStyle = '#ff7b39';
    ctx.fillRect(barX, barY, Math.round(barW * progress), barH);

    ctx.strokeStyle = 'rgba(255, 160, 100, 0.45)';
    ctx.strokeRect(barX, barY, barW, barH);
    ctx.restore();
  }
}
