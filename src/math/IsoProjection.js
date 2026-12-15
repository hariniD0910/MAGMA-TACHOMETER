/**
 * Isometric 2.5D projection & coordinate conversion helpers.
 * Gameplay state remains strictly 2D (wx, wy); isometric projection is for presentation only.
 */

export function gridToScreen(gx, gy, isoConfig, elevation = 0) {
  const halfW = isoConfig.TILE_WIDTH * 0.5;
  const halfH = isoConfig.TILE_HEIGHT * 0.5;

  return {
    x: isoConfig.ORIGIN_X + (gx - gy) * halfW,
    y: isoConfig.ORIGIN_Y + (gx + gy) * halfH - elevation,
  };
}

export function screenToGrid(sx, sy, isoConfig) {
  const halfW = isoConfig.TILE_WIDTH * 0.5;
  const halfH = isoConfig.TILE_HEIGHT * 0.5;
  const dx = sx - isoConfig.ORIGIN_X;
  const dy = sy - isoConfig.ORIGIN_Y;

  return {
    gx: (dx / halfW + dy / halfH) * 0.5,
    gy: (dy / halfH - dx / halfW) * 0.5,
  };
}

/**
 * Converts 2D world coordinates (wx, wy, optional visual elevation) into 1280x720 screen space,
 * taking camera center (camera.x, camera.y) and zoom into account.
 */
export function worldToScreen(wx, wy, elevation = 0, camera, isoConfig) {
  const halfW = isoConfig.TILE_WIDTH * 0.5;
  const halfH = isoConfig.TILE_HEIGHT * 0.5;
  const zoom = camera ? camera.zoom : 1;
  const camX = camera ? camera.x : 0;
  const camY = camera ? camera.y : 0;
  const viewCenterX = camera ? camera.viewportWidth * 0.5 : isoConfig.ORIGIN_X;
  const viewCenterY = camera ? camera.viewportHeight * 0.5 : isoConfig.ORIGIN_Y;

  const relX = wx - camX;
  const relY = wy - camY;

  return {
    x: viewCenterX + (relX - relY) * halfW * zoom,
    y: viewCenterY + ((relX + relY) * halfH - elevation) * zoom,
  };
}

/**
 * Converts 1280x720 screen coordinates back into 2D world coordinates (wx, wy) on the ground plane.
 */
export function screenToWorld(sx, sy, camera, isoConfig) {
  const halfW = isoConfig.TILE_WIDTH * 0.5;
  const halfH = isoConfig.TILE_HEIGHT * 0.5;
  const zoom = camera ? camera.zoom : 1;
  const camX = camera ? camera.x : 0;
  const camY = camera ? camera.y : 0;
  const viewCenterX = camera ? camera.viewportWidth * 0.5 : isoConfig.ORIGIN_X;
  const viewCenterY = camera ? camera.viewportHeight * 0.5 : isoConfig.ORIGIN_Y;

  const dx = (sx - viewCenterX) / zoom;
  const dy = (sy - viewCenterY) / zoom;

  const relX = (dx / halfW + dy / halfH) * 0.5;
  const relY = (dy / halfH - dx / halfW) * 0.5;

  return {
    wx: camX + relX,
    wy: camY + relY,
  };
}

/**
 * Computes a deterministic isometric painter's-algorithm depth key.
 */
export function getDepthKey(wx, wy, elevation = 0, layerBias = 0) {
  return (wx + wy) * 1000 + elevation * 10 + layerBias;
}

export function traceIsoDiamond(ctx, cx, cy, tileW, tileH) {
  const halfW = tileW * 0.5;
  const halfH = tileH * 0.5;

  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
}
