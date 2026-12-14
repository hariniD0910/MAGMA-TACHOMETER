/**
 * Restrained atmospheric particle and lighting layer for the cinematic Main Menu.
 * Designed to complement without obscuring the background artwork.
 */
export class Atmosphere {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.time = 0;

    this.embers = Array.from({ length: 28 }, (_, i) => this._createEmber(true, i));
    this.smokePuffs = Array.from({ length: 8 }, (_, i) => this._createSmoke(true, i));
  }

  _createEmber(randomY = false, seed = 0) {
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : this.height + 10 + Math.random() * 40,
      vx: -10 + Math.random() * 20,
      vy: -(18 + Math.random() * 28),
      size: 1.2 + Math.random() * 2.2,
      alpha: 0.25 + Math.random() * 0.45,
      phase: seed * 0.7 + Math.random() * Math.PI * 2,
    };
  }

  _createSmoke(randomY = false, seed = 0) {
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : this.height + 80,
      vx: 6 + Math.random() * 10,
      vy: -(10 + Math.random() * 12),
      radius: 90 + Math.random() * 110,
      alpha: 0.025 + Math.random() * 0.03,
      phase: seed * 1.1,
    };
  }

  update(dt, mode = 'full') {
    if (mode === 'off') {
      return;
    }
    this.time += dt;
    const speedScale = mode === 'reduced' ? 0.6 : 1;

    for (let i = 0; i < this.embers.length; i += 1) {
      const e = this.embers[i];
      e.x += (e.vx + Math.sin(this.time * 1.6 + e.phase) * 9) * dt * speedScale;
      e.y += e.vy * dt * speedScale;
      if (e.y < -15 || e.x < -20 || e.x > this.width + 20) {
        this.embers[i] = this._createEmber(false, i);
      }
    }

    for (let i = 0; i < this.smokePuffs.length; i += 1) {
      const s = this.smokePuffs[i];
      s.x += s.vx * dt * speedScale;
      s.y += s.vy * dt * speedScale;
      if (s.y < -s.radius) {
        this.smokePuffs[i] = this._createSmoke(false, i);
      }
    }
  }

  render(ctx, mode = 'full') {
    if (mode === 'off') {
      return;
    }

    ctx.save();

    // Subtle warm bottom-up forge lighting & edge vignette (keeps center image clear)
    const vignette = ctx.createRadialGradient(
      this.width * 0.62,
      this.height * 0.45,
      140,
      this.width * 0.55,
      this.height * 0.5,
      this.width * 0.72
    );
    vignette.addColorStop(0, 'rgba(255, 120, 48, 0.04)');
    vignette.addColorStop(0.65, 'rgba(18, 10, 8, 0.25)');
    vignette.addColorStop(1, 'rgba(8, 4, 3, 0.62)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle rising smoke wisps
    if (mode === 'full') {
      for (const s of this.smokePuffs) {
        const grad = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, s.radius);
        grad.addColorStop(0, `rgba(210, 150, 120, ${s.alpha})`);
        grad.addColorStop(1, 'rgba(30, 18, 14, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Restrained drifting embers
    const emberLimit = mode === 'reduced' ? 12 : this.embers.length;
    for (let i = 0; i < emberLimit; i += 1) {
      const e = this.embers[i];
      const flicker = 0.65 + 0.35 * Math.sin(this.time * 5 + e.phase);
      const a = e.alpha * flicker;
      ctx.fillStyle = `rgba(255, 168, 76, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
