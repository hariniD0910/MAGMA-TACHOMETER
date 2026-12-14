/**
 * Lightweight, Capped Particle System.
 * Renders embers, smoke, volcanic ash, and vent eruption sparks without excessive counts.
 */
export class ParticleSystem {
  constructor({ maxParticles = 90 } = {}) {
    this.maxParticles = maxParticles;
    this.particles = [];
    this.spawnTimer = 0;
  }

  clear() {
    this.particles.length = 0;
    this.spawnTimer = 0;
  }

  getCount() {
    return this.particles.length;
  }

  spawn(particle) {
    if (this.particles.length >= this.maxParticles) {
      return false;
    }
    this.particles.push({
      kind: particle.kind || 'ember',
      x: particle.x,
      y: particle.y,
      vx: particle.vx ?? 0,
      vy: particle.vy ?? -20,
      size: particle.size ?? 2,
      life: 0,
      maxLife: particle.maxLife ?? 2.5,
      alpha: particle.alpha ?? 0.6,
      color: particle.color || '255, 160, 72',
    });
    return true;
  }

  update(dt, { width = 1280, height = 720, mode = 'full', vents = [], camera = null } = {}) {
    if (mode === 'off' || dt <= 0) {
      return;
    }

    const cap = mode === 'reduced' ? Math.floor(this.maxParticles * 0.45) : this.maxParticles;

    // Advance existing particles
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Ambient embers, smoke, and volcanic ash
    this.spawnTimer += dt;
    if (this.spawnTimer >= 0.14 && this.particles.length < cap) {
      this.spawnTimer = 0;
      const roll = Math.random();
      if (roll < 0.5) {
        this.spawn({
          kind: 'ember',
          x: Math.random() * width,
          y: height - 10,
          vx: -12 + Math.random() * 24,
          vy: -(24 + Math.random() * 30),
          size: 1.4 + Math.random() * 1.8,
          maxLife: 3.2,
          alpha: 0.55,
          color: '255, 168, 76',
        });
      } else if (roll < 0.8) {
        this.spawn({
          kind: 'ash',
          x: Math.random() * width,
          y: 68,
          vx: 10 + Math.random() * 16,
          vy: 16 + Math.random() * 18,
          size: 1.5 + Math.random() * 1.4,
          maxLife: 4.5,
          alpha: 0.28,
          color: '190, 170, 160',
        });
      } else {
        this.spawn({
          kind: 'smoke',
          x: Math.random() * width,
          y: height - 20,
          vx: 6 + Math.random() * 10,
          vy: -(14 + Math.random() * 14),
          size: 18 + Math.random() * 22,
          maxLife: 4.0,
          alpha: 0.06,
          color: '180, 130, 110',
        });
      }
    }

    // Vent eruption sparks (only when vent.state === 'ERUPTION')
    if (camera && this.particles.length < cap) {
      for (const vent of vents) {
        if (vent.state === 'ERUPTION' && Math.random() < 0.45) {
          const pos = camera.worldToScreen(vent.wx, vent.wy, 0);
          this.spawn({
            kind: 'eruption',
            x: pos.x + (-10 + Math.random() * 20),
            y: pos.y - 6,
            vx: -28 + Math.random() * 56,
            vy: -(48 + Math.random() * 44),
            size: 2.2 + Math.random() * 2.2,
            maxLife: 0.9,
            alpha: 0.85,
            color: '255, 95, 45',
          });
        }
      }
    }
  }

  render(ctx, mode = 'full') {
    if (mode === 'off' || this.particles.length === 0) {
      return;
    }

    ctx.save();
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const fade = Math.sin(t * Math.PI);
      const a = Math.max(0, p.alpha * fade);

      ctx.fillStyle = `rgba(${p.color}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
