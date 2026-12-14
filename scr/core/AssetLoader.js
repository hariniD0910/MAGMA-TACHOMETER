/**
 * Asset loader for MAGMA TACHOMETER.
 * Loads declared image references and reports missing user-supplied assets without crashing.
 */
export class AssetLoader {
  constructor(errorReporter) {
    this.errorReporter = errorReporter;
    this.images = new Map();
    this.missing = [];
    this.totalCount = 0;
    this.loadedCount = 0;
  }

  async loadImages(imageMap) {
    const entries = Object.entries(imageMap || {});
    this.totalCount = entries.length;
    this.loadedCount = 0;
    this.missing = [];
    this.images.clear();

    const tasks = entries.map(([key, path]) => this._loadSingleImage(key, path));
    await Promise.all(tasks);

    return {
      total: this.totalCount,
      loaded: this.loadedCount,
      missing: [...this.missing],
    };
  }

  _loadSingleImage(key, path) {
    return new Promise((resolve) => {
      const img = new Image();

      img.onload = () => {
        this.images.set(key, img);
        this.loadedCount += 1;
        resolve({ key, path, ok: true });
      };

      img.onerror = () => {
        const record = { key, path, reason: 'Image unavailable at configured path' };
        this.missing.push(record);
        if (this.errorReporter) {
          this.errorReporter.reportMissingAsset(key, path, record.reason);
        }
        resolve({ key, path, ok: false });
      };

      img.src = path;
    });
  }

  getImage(key) {
    return this.images.get(key) || null;
  }

  hasImage(key) {
    return this.images.has(key);
  }

  getMissingAssets() {
    return [...this.missing];
  }

  getProgress() {
    if (this.totalCount === 0) {
      return 1;
    }
    return (this.loadedCount + this.missing.length) / this.totalCount;
  }
}
