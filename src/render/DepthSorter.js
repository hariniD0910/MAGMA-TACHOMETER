import { getDepthKey } from '../math/IsoProjection.js';

/**
 * Deterministic painter's-algorithm depth sorter for isometric 2.5D renderables.
 */
export class DepthSorter {
  constructor() {
    this.items = [];
  }

  clear() {
    this.items.length = 0;
  }

  add(item) {
    const sortOrder = this.items.length;
    const depthKey = getDepthKey(
      item.wx ?? 0,
      item.wy ?? 0,
      item.elevation ?? 0,
      item.layerBias ?? 0
    );
    this.items.push({ ...item, depthKey, sortOrder });
  }

  sort() {
    this.items.sort((a, b) => {
      if (a.depthKey !== b.depthKey) {
        return a.depthKey - b.depthKey;
      }
      return a.sortOrder - b.sortOrder;
    });
    return this.items;
  }
}
