import { ParticleSystem } from './particleSystem.js';

/**
 * Environmental & Mechanical Effects Manager.
 * Renders lava shimmer/waterfalls, heat distortion, glowing cracks,
 * crust formation/fracture, vent eruptions, and atmospheric particles.
 */
export class EffectsManager {
  constructor() {
    this.particles = new ParticleSystem({ maxParticles: 90 });
  }

  reset() {
    this.particles.clear();
  }

  update(dt, { width, height, mode = 'full', vents = [], camera = null }) {
    this.particles.update(dt, { width, height, mode, vents, camera });
  }

  renderLavaAndHeatEffects(ctx, { width, height, animationManager, mode = 'full' }) {
    if (mode === 'off' || !animationManager) {
      return;
    }

    ctx.save();

    // Subtle lava river & waterfall shimmer at lower edges without obscuring level art
    const lavaPulse = 0.04 + 0.03 * Math.sin(animationManager.lavaPhase);
    const lavaGrad = ctx.createLinearGradient(0, height - 140, 0, height);
    lavaGrad.addColorStop(0, 'rgba(255, 90, 28, 0)');
    lavaGrad.addColorStop(1, `rgba(255, 102, 36, ${lavaPulse.toFixed(3)})`);
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(0, height - 140, width, 140);

    // Subtle vertical waterfall shimmer streaks on far sides
    const fallAlpha = (0.025 + 0.02 * Math.sin(animationManager.lavaPhase * 1.3)).toFixed(3);
    ctx.fillStyle = `rgba(255, 128, 48, ${fallAlpha})`;
    const offset = (animationManager.time * 42) % 48;
    for (let y = 80 + offset; y < height - 80; y += 48) {
      ctx.fillRect(10, y, 4, 22);
      ctx.fillRect(width - 14, y, 4, 22);
    }

    // Heat distortion shimmer waves when heat is elevated
    if (animationManager.heatIntensity >= 0.45) {
      const intensity = (animationManager.heatIntensity - 0.45) / 0.55;
      ctx.strokeStyle = `rgba(255, 130, 60, ${(intensity * 0.14).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i += 1) {
        const wy = 160 + i * 115 + Math.sin(animationManager.time * 4 + i) * 6;
        ctx.beginPath();
        ctx.moveTo(0, wy);
        ctx.bezierCurveTo(
          width * 0.33,
          wy + Math.sin(animationManager.time * 5 + i) * 8,
          width * 0.66,
          wy - Math.cos(animationManager.time * 5 + i) * 8,
          width,
          wy
        );
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  renderBasaltVentEffect(ctx, camera, vent, animationManager) {
    const pos = camera.worldToScreen(vent.wx, vent.wy, 0);
    const z = camera.zoom;
    const rx = 24 * z;
    const ry = 12 * z;
    const animTime = animationManager ? animationManager.time : 0;

    ctx.save();

    // Vent crater base
    ctx.fillStyle = '#1f120e';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    let ringColor = '#7a5a49';
    if (vent.state === 'PRESSURE_BUILDING') {
      ringColor = '#f5c451';
    } else if (vent.state === 'WARNING') {
      ringColor = Math.sin(animTime * 14) > 0 ? '#ff9838' : '#ff5f56';
    } else if (vent.state === 'ERUPTION') {
      ringColor = '#ff4d4d';
    } else if (vent.state === 'BASALT_CRUSTING') {
      ringColor = '#6ec1ff';
    } else if (vent.state === 'FRACTURE') {
      ringColor = '#ffb86c';
    } else if (vent.state === 'REACTIVATION') {
      ringColor = '#a89080';
    }

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.5 * z;
    ctx.stroke();

    // Glowing cracks during PRESSURE_BUILDING & WARNING
    if (vent.state === 'PRESSURE_BUILDING' || vent.state === 'WARNING') {
      const glow = 0.35 + 0.45 * (vent.pressure || 0.5);
      ctx.strokeStyle = `rgba(255, 118, 42, ${glow.toFixed(2)})`;
      ctx.lineWidth = 1.5 * z;
      ctx.beginPath();
      ctx.moveTo(pos.x - 14 * z, pos.y);
      ctx.lineTo(pos.x - 4 * z, pos.y - 3 * z);
      ctx.lineTo(pos.x + 8 * z, pos.y + 3 * z);
      ctx.stroke();
    }

    // Eruption magma plume strictly during ERUPTION
    if (vent.state === 'ERUPTION') {
      const pulse = 0.85 + 0.15 * Math.sin(animTime * 16);
      ctx.fillStyle = 'rgba(255, 84, 38, 0.78)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 9 * z * pulse, rx * 0.68, ry * 1.05 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Basalt crust formation & fracture strictly synced to BASALT_CRUSTING / FRACTURE
    if (vent.state === 'BASALT_CRUSTING' || vent.state === 'FRACTURE') {
      const formScale = animationManager ? Math.max(0.2, animationManager.getCrustProgress(vent.id)) : 1;
      ctx.fillStyle = '#4e5866';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, rx * 0.78 * formScale, ry * 0.78 * formScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (vent.state === 'FRACTURE') {
        const crackPulse = 0.6 + 0.4 * Math.sin(animTime * 12);
        ctx.strokeStyle = `rgba(255, 123, 57, ${crackPulse.toFixed(2)})`;
        ctx.lineWidth = 2 * z;
        ctx.beginPath();
        ctx.moveTo(pos.x - 11 * z, pos.y - 3 * z);
        ctx.lineTo(pos.x, pos.y + 2 * z);
        ctx.lineTo(pos.x + 12 * z, pos.y - 4 * z);
        ctx.stroke();
      }
    }

    const rem = Math.max(0, vent.stateDuration - vent.stateTimer).toFixed(1);
    ctx.textAlign = 'center';
    ctx.fillStyle = ringColor;
    ctx.font = `700 ${Math.max(10, Math.round(11 * z))}px Consolas, "Courier New", monospace`;
    ctx.fillText(`${vent.state} (${rem}s)`, pos.x, pos.y - 18 * z);

    ctx.restore();
  }

  renderParticles(ctx, mode = 'full') {
    this.particles.render(ctx, mode);
  }
}
