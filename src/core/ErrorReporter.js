/**
 * Centralized error and missing-asset reporter.
 * Surfaces diagnostics in the DOM banner and exposes structured state for Canvas UI.
 */
export class ErrorReporter {
  constructor(bannerElement = null) {
    this.bannerElement = bannerElement;
    this.errors = [];
    this.missingAssets = [];
  }

  attachGlobalHandlers() {
    window.addEventListener('error', (event) => {
      const message = event.message || 'Unhandled runtime error';
      this.reportError(message, event.filename ? `${event.filename}:${event.lineno}` : 'window');
    });

    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason instanceof Error ? event.reason.message : String(event.reason);
      this.reportError(reason, 'PromiseRejection');
    });
  }

  reportError(message, source = 'Engine') {
    const entry = {
      type: 'error',
      source,
      message,
      timestamp: new Date().toISOString(),
    };
    this.errors.push(entry);
    this._syncBanner();
  }

  reportMissingAsset(key, path, reason = 'File not found or failed to load') {
    const alreadyReported = this.missingAssets.some((item) => item.key === key && item.path === path);
    if (alreadyReported) {
      return;
    }

    this.missingAssets.push({
      key,
      path,
      reason,
      timestamp: new Date().toISOString(),
    });
    this._syncBanner();
  }

  hasIssues() {
    return this.errors.length > 0 || this.missingAssets.length > 0;
  }

  getMissingAssets() {
    return [...this.missingAssets];
  }

  getErrors() {
    return [...this.errors];
  }

  _syncBanner() {
    if (!this.bannerElement) {
      return;
    }

    if (!this.hasIssues()) {
      this.bannerElement.classList.add('hidden');
      this.bannerElement.textContent = '';
      return;
    }

    const parts = [];
    if (this.missingAssets.length > 0) {
      const paths = this.missingAssets.map((a) => a.path).join(', ');
      parts.push(`Missing level assets (${this.missingAssets.length}): ${paths}`);
    }
    if (this.errors.length > 0) {
      const latest = this.errors[this.errors.length - 1];
      parts.push(`Runtime error [${latest.source}]: ${latest.message}`);
    }

    this.bannerElement.textContent = parts.join(' | ');
    this.bannerElement.classList.remove('hidden');
  }
}
