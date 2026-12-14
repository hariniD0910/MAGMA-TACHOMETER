import { traceIsoDiamond } from '../math/IsoProjection.js';
import { DepthSorter } from './DepthSorter.js';
import { MachineryRenderer } from './machineryRenderer.js';

/**
 * 8-Layer 2D Isometric Renderer:
 * 1. background
 * 2. decoration
 * 3. paths
 * 4. stations
 * 5. player
 * 6. machinery
 * 7. effects
 * 8. hud
 */
export class IsoRenderer {
  constructor(config) {
    this.config = config;
    this.isoConfig = config.ISOMETRIC;
    this.sorter = new DepthSorter();
    this.machineryRenderer = new MachineryRenderer();
  }

  renderScene(ctx, camera, sceneData, context) {
    const layers = this.config.RENDER_LAYERS;

    for (const layerName of layers) {
      switch (layerName) {
        case 'background':
          this._renderBackground(ctx, sceneData, context);
          break;
        case 'decoration':
          this._renderDecoration(ctx, camera, sceneData);
          break;
        case 'paths':
          this._renderPaths(ctx, camera, sceneData);
          break;
        case 'stations':
          this._renderStations(ctx, camera, sceneData);
          break;
        case 'player':
          this._renderPlayer(ctx, camera, sceneData);
          break;
        case 'machinery':
          this._renderMachinery(ctx, camera, sceneData);
          break;
        case 'effects':
          this._renderEffects(ctx, camera, sceneData, context);
          break;
        case 'hud':
          this._renderHud(ctx, camera, sceneData, context);
          break;
        default:
          break;
      }
    }
  }

  // Layer 1: Background (user-supplied approved level artwork)
  _renderBackground(ctx, sceneData, context) {
    const { LOGICAL_WIDTH, LOGICAL_HEIGHT } = this.config.DISPLAY;
    const bgImage = sceneData.bgImage;

    if (bgImage) {
      ctx.drawImage(bgImage, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      // Subtle translucent dark glaze so isometric floor/stations read clearly over artwork
      ctx.fillStyle = 'rgba(10, 6, 4, 0.22)';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      ctx.fillStyle = '#120b08';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
  }

  // Layer 2: Environmental decoration (isometric reference grid & floor markers)
  _renderDecoration(ctx, camera, sceneData) {
    const { gridSize = 5, hoverTile = null } = sceneData;
    const tileW = this.isoConfig.TILE_WIDTH * camera.zoom;
    const tileH = this.isoConfig.TILE_HEIGHT * camera.zoom;

    ctx.save();
    for (let gx = 0; gx < gridSize; gx += 1) {
      for (let gy = 0; gy < gridSize; gy += 1) {
        const pos = camera.worldToScreen(gx, gy, 0);
        const isHovered = hoverTile && hoverTile.gx === gx && hoverTile.gy === gy;

        traceIsoDiamond(ctx, pos.x, pos.y, tileW, tileH);
        ctx.fillStyle = isHovered ? 'rgba(255, 168, 76, 0.22)' : 'rgba(255, 128, 56, 0.06)';
        ctx.fill();
        ctx.strokeStyle = isHovered ? 'rgba(255, 200, 120, 0.85)' : 'rgba(200, 135, 73, 0.26)';
        ctx.lineWidth = isHovered ? 2 : 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Layer 3: Paths and bridges connecting stations
  _renderPaths(ctx, camera, sceneData) {
    const paths = sceneData.paths || [];
    if (paths.length === 0) {
      return;
    }

    const activeEdges = sceneData.activePathEdges || new Set();

    ctx.save();
    for (const seg of paths) {
      const a = camera.worldToScreen(seg.from.wx, seg.from.wy, 0);
      const b = camera.worldToScreen(seg.to.wx, seg.to.wy, 0);
      const key1 = `${seg.from.id}->${seg.to.id}`;
      const key2 = `${seg.to.id}->${seg.from.id}`;
      const isActivePath = activeEdges.has(key1) || activeEdges.has(key2);

      // Bronze bridge rail shadow + warm conduit line
      ctx.strokeStyle = 'rgba(20, 10, 6, 0.78)';
      ctx.lineWidth = 10 * camera.zoom;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      if (seg.blocked) {
        ctx.setLineDash([8 * camera.zoom, 8 * camera.zoom]);
        ctx.strokeStyle = 'rgba(255, 95, 86, 0.78)';
        ctx.lineWidth = 3.5 * camera.zoom;
      } else if (seg.temporary) {
        ctx.setLineDash([]);
        ctx.strokeStyle = '#6ec1ff';
        ctx.lineWidth = 5 * camera.zoom;
      } else {
        ctx.setLineDash([]);
        ctx.strokeStyle = isActivePath ? '#ffbe73' : 'rgba(218, 138, 68, 0.72)';
        ctx.lineWidth = (isActivePath ? 5 : 4) * camera.zoom;
      }

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // Layer 4: Stations (depth-sorted isometric 2.5D pads)
  _renderStations(ctx, camera, sceneData) {
    const stations = sceneData.stations || [];
    this.sorter.clear();
    for (const st of stations) {
      this.sorter.add({ ...st, elevation: 0, layerBias: 0 });
    }
    const ordered = this.sorter.sort();

    const tileW = this.isoConfig.TILE_WIDTH * 0.76 * camera.zoom;
    const tileH = this.isoConfig.TILE_HEIGHT * 0.76 * camera.zoom;
    const depthPx = 10 * camera.zoom;

    ctx.save();
    for (const st of ordered) {
      const base = camera.worldToScreen(st.wx, st.wy, 0);

      // Extruded bronze base
      ctx.fillStyle = '#4a2a18';
      ctx.beginPath();
      ctx.moveTo(base.x - tileW * 0.5, base.y);
      ctx.lineTo(base.x, base.y + tileH * 0.5);
      ctx.lineTo(base.x + tileW * 0.5, base.y);
      ctx.lineTo(base.x + tileW * 0.5, base.y + depthPx);
      ctx.lineTo(base.x, base.y + tileH * 0.5 + depthPx);
      ctx.lineTo(base.x - tileW * 0.5, base.y + depthPx);
      ctx.closePath();
      ctx.fill();

      const isHovered = sceneData.hoveredStationId === st.id;
      const isDisconnectedHover = isHovered && sceneData.hoveredStationValid === false;

      // Top pad
      traceIsoDiamond(ctx, base.x, base.y, tileW, tileH);
      if (isDisconnectedHover) {
        ctx.fillStyle = '#5c1f1a';
        ctx.strokeStyle = '#ff7b72';
      } else if (st.active) {
        ctx.fillStyle = '#8c4e24';
        ctx.strokeStyle = '#ffbe73';
      } else if (isHovered) {
        ctx.fillStyle = '#6b3b1d';
        ctx.strokeStyle = '#ffd89e';
      } else {
        ctx.fillStyle = st.kind === 'isolated' ? '#2c1816' : '#3a2216';
        ctx.strokeStyle = st.kind === 'isolated' ? '#a6544e' : '#b8763e';
      }
      ctx.fill();
      ctx.lineWidth = isHovered || st.active ? 2 : 1.5;
      ctx.stroke();

      // Station label
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe5c4';
      ctx.font = `700 ${Math.max(10, Math.round(11 * camera.zoom))}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillText(st.label, base.x, base.y + 4 * camera.zoom);
    }
    ctx.restore();
  }

  // Layer 5: Player & 3-second delayed shadow (2D world position projected to isometric 2.5D)
  _renderPlayer(ctx, camera, sceneData) {
    if (sceneData.shadow && sceneData.shadow.active && sceneData.shadow.wx !== null) {
      this._renderShadowEcho(ctx, camera, sceneData.shadow, sceneData.animTime || 0);
    }

    const player = sceneData.player;
    if (!player) {
      return;
    }

    const pos = camera.worldToScreen(player.wx, player.wy, 0);
    const z = camera.zoom;
    const r = 13 * z;
    const height = 26 * z;

    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 2 * z, r * 1.1, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Automaton body
    const grad = ctx.createLinearGradient(pos.x - r, pos.y - height, pos.x + r, pos.y);
    grad.addColorStop(0, '#ffe3b8');
    grad.addColorStop(0.5, '#d98a45');
    grad.addColorStop(1, '#6e3818');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y - height * 0.5, r, height * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff0d4';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Core indicator
    ctx.fillStyle = '#ff6a2b';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - height * 0.6, 4.5 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderShadowEcho(ctx, camera, shadow, animTime) {
    const pos = camera.worldToScreen(shadow.wx, shadow.wy, 0);
    const z = camera.zoom;
    const r = 13 * z;
    const height = 26 * z;
    const pulse = 0.65 + 0.35 * Math.sin(animTime * 6);

    ctx.save();
    // Crimson echo aura
    ctx.strokeStyle = `rgba(255, 70, 70, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2 * z;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 2 * z, r * 1.45, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Dark obsidian silhouette
    ctx.fillStyle = 'rgba(20, 8, 12, 0.86)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y - height * 0.5, r, height * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff5f56';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 3s Echo label
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8c7a';
    ctx.font = `700 ${Math.max(10, Math.round(10 * z))}px Consolas, "Courier New", monospace`;
    ctx.fillText('3s SHADOW', pos.x, pos.y - height - 6 * z);
    ctx.restore();
  }

  // Layer 6: Machinery (depth-sorted 2.5D gears/flywheels/vents + coupled shafts)
  _renderMachinery(ctx, camera, sceneData) {
    this.machineryRenderer.renderShafts(ctx, camera, sceneData.machineManager);

    const machines = sceneData.machinery || [];
    this.sorter.clear();
    for (const m of machines) {
      this.sorter.add({ ...m, elevation: m.elevation ?? 0, layerBias: 1 });
    }
    const ordered = this.sorter.sort();

    for (const m of ordered) {
      const fw = sceneData.machineManager
        ? sceneData.machineManager.flywheelSystem.getFlywheel(m.id)
        : null;
      const leverAngle = sceneData.animationManager
        ? sceneData.animationManager.getLeverAngle(m.id)
        : 0;
      this.machineryRenderer.renderMachine(ctx, camera, m, {
        flywheel: fw,
        isSelected: sceneData.selectedMachineId === m.id,
        leverAngle,
        animTime: sceneData.animTime || 0,
      });
    }
  }

  // Layer 7: Effects (world-space hover pulse, basalt vents, lava/heat shimmer, & particles)
  _renderEffects(ctx, camera, sceneData, context) {
    const hoverTile = sceneData.hoverTile;
    const mode = context?.settings?.atmosphere || 'full';
    ctx.save();

    if (hoverTile) {
      const pos = camera.worldToScreen(hoverTile.gx, hoverTile.gy, 0);
      const pulse = 0.5 + 0.5 * Math.sin((sceneData.animTime || 0) * 4);
      const r = (18 + pulse * 6) * camera.zoom;

      ctx.strokeStyle = `rgba(255, 190, 115, ${(0.35 + pulse * 0.3).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const vents = sceneData.vents || [];
    for (const v of vents) {
      if (sceneData.effectsManager) {
        sceneData.effectsManager.renderBasaltVentEffect(
          ctx,
          camera,
          v,
          sceneData.animationManager
        );
      } else {
        this._renderBasaltVent(ctx, camera, v, sceneData.animTime || 0);
      }
    }

    const surges = sceneData.lavaSurges || [];
    for (const s of surges) {
      this._renderLavaSurge(ctx, camera, s, sceneData.animTime || 0);
    }

    if (sceneData.effectsManager) {
      sceneData.effectsManager.renderLavaAndHeatEffects(ctx, {
        width: this.config.DISPLAY.LOGICAL_WIDTH,
        height: this.config.DISPLAY.LOGICAL_HEIGHT,
        animationManager: sceneData.animationManager,
        mode,
      });
      sceneData.effectsManager.renderParticles(ctx, mode);
    }

    ctx.restore();
  }

  _renderLavaSurge(ctx, camera, surge, animTime) {
    const pos = camera.worldToScreen(surge.wx, surge.wy, 0);
    const z = camera.zoom;
    const rx = 28 * z;
    const ry = 14 * z;

    let color = 'rgba(255, 130, 50, 0.35)';
    if (surge.state === 'WARNING') {
      color = Math.sin(animTime * 12) > 0 ? 'rgba(255, 180, 60, 0.8)' : 'rgba(255, 90, 40, 0.6)';
    } else if (surge.state === 'SURGE') {
      color = 'rgba(255, 70, 30, 0.9)';
    } else if (surge.state === 'COOLING') {
      color = 'rgba(110, 193, 255, 0.65)';
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 * z;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.max(10, Math.round(10 * z))}px Consolas, "Courier New", monospace`;
    ctx.fillText(`SURGE: ${surge.state}`, pos.x, pos.y - 16 * z);
  }

  _renderBasaltVent(ctx, camera, vent, animTime) {
    const pos = camera.worldToScreen(vent.wx, vent.wy, 0);
    const z = camera.zoom;
    const rx = 24 * z;
    const ry = 12 * z;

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

    // Inner state cue
    if (vent.state === 'ERUPTION') {
      ctx.fillStyle = 'rgba(255, 84, 38, 0.72)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 8 * z, rx * 0.65, ry * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (vent.state === 'BASALT_CRUSTING' || vent.state === 'FRACTURE') {
      ctx.fillStyle = '#4e5866';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      if (vent.state === 'FRACTURE') {
        ctx.strokeStyle = '#ff7b39';
        ctx.lineWidth = 1.5 * z;
        ctx.beginPath();
        ctx.moveTo(pos.x - 10 * z, pos.y - 3 * z);
        ctx.lineTo(pos.x, pos.y + 2 * z);
        ctx.lineTo(pos.x + 11 * z, pos.y - 4 * z);
        ctx.stroke();
      }
    }

    // Label & countdown above vent
    const rem = Math.max(0, vent.stateDuration - vent.stateTimer).toFixed(1);
    ctx.textAlign = 'center';
    ctx.fillStyle = ringColor;
    ctx.font = `700 ${Math.max(10, Math.round(11 * z))}px Consolas, "Courier New", monospace`;
    ctx.fillText(`${vent.state} (${rem}s)`, pos.x, pos.y - 18 * z);
  }

  // Layer 8: HUD (screen-space telemetry, controls, warnings & pause overlay)
  _renderHud(ctx, camera, sceneData, context) {
    if (sceneData.controlPanel) {
      sceneData.controlPanel.render(ctx, {
        stationInteraction: sceneData.stationInteraction,
        playerController: sceneData.player,
        stationManager: sceneData.stationManager,
        pointer: context.input.pointer,
      });
    }

    if (sceneData.hud) {
      sceneData.hud.render(ctx, sceneData, context);
    }
  }
}
