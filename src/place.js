// Colocación de objetos: puntos repartidos sin amontonarse (Poisson disk, Bridson).

/**
 * @param rng      generador de rng.js
 * @param bounds   { x0, y0, x1, y1 }
 * @param minDist  distancia mínima entre puntos
 * @param accept   (x, y) => boolean, para limitar a la zona válida
 * @param max      tope de puntos
 */
export function poissonDisk(rng, bounds, minDist, accept = () => true, { max = Infinity, k = 20 } = {}) {
  const cell = minDist / Math.SQRT2;
  const gw = Math.ceil((bounds.x1 - bounds.x0) / cell), gh = Math.ceil((bounds.y1 - bounds.y0) / cell);
  const grid = new Int32Array(gw * gh).fill(-1);
  const pts = [], active = [];
  const gi = (x, y) => Math.floor((y - bounds.y0) / cell) * gw + Math.floor((x - bounds.x0) / cell);

  const fits = (x, y) => {
    if (x < bounds.x0 || y < bounds.y0 || x >= bounds.x1 || y >= bounds.y1 || !accept(x, y)) return false;
    const cx = Math.floor((x - bounds.x0) / cell), cy = Math.floor((y - bounds.y0) / cell);
    for (let yy = Math.max(0, cy - 2); yy <= Math.min(gh - 1, cy + 2); yy++) {
      for (let xx = Math.max(0, cx - 2); xx <= Math.min(gw - 1, cx + 2); xx++) {
        const j = grid[yy * gw + xx];
        if (j >= 0 && Math.hypot(pts[j][0] - x, pts[j][1] - y) < minDist) return false;
      }
    }
    return true;
  };
  const add = (x, y) => {
    grid[gi(x, y)] = pts.length;
    active.push(pts.length);
    pts.push([x, y]);
  };

  for (let t = 0; t < 200 && !pts.length; t++) {
    const x = rng.range(bounds.x0, bounds.x1), y = rng.range(bounds.y0, bounds.y1);
    if (fits(x, y)) add(x, y);
  }
  while (active.length && pts.length < max) {
    const ai = Math.floor(rng.next() * active.length);
    const [px, py] = pts[active[ai]];
    let found = false;
    for (let t = 0; t < k; t++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(minDist, 2 * minDist);
      const x = px + Math.cos(a) * r, y = py + Math.sin(a) * r;
      if (fits(x, y)) { add(x, y); found = true; break; }
    }
    if (!found) active.splice(ai, 1);
  }
  return pts;
}
