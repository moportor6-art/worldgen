// Validación: ¿se puede jugar el mapa? Relleno por inundación desde el spawn.

/**
 * Rasteriza una zona con walkable(x, y) a celdas de `celda` px y cuenta lo alcanzable desde el spawn.
 * Devuelve { ok, motivo, alcanzable, caminable, ratio, area }.
 */
export function checkReachable({ bounds, celda = 16, walkable, spawn, minRatio = 0.97, minArea = 0 }) {
  const gw = Math.ceil((bounds.x1 - bounds.x0) / celda), gh = Math.ceil((bounds.y1 - bounds.y0) / celda);
  const walk = new Uint8Array(gw * gh);
  let caminable = 0;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (walkable(bounds.x0 + (x + 0.5) * celda, bounds.y0 + (y + 0.5) * celda)) {
        walk[y * gw + x] = 1;
        caminable++;
      }
    }
  }
  const sx = Math.floor((spawn[0] - bounds.x0) / celda), sy = Math.floor((spawn[1] - bounds.y0) / celda);
  if (sx < 0 || sy < 0 || sx >= gw || sy >= gh || !walk[sy * gw + sx]) {
    return { ok: false, motivo: "spawn bloqueado", alcanzable: 0, caminable, ratio: 0, area: 0 };
  }
  const alcanzable = flood(walk, gw, gh, sx, sy);
  const ratio = alcanzable / caminable;
  const area = alcanzable * celda * celda;
  const ok = ratio >= minRatio && area >= minArea;
  const motivo = ok ? "" : ratio < minRatio ? `zonas cerradas (${(100 * (1 - ratio)).toFixed(1)} % sin acceso)` : "área demasiado chica";
  return { ok, motivo, alcanzable, caminable, ratio, area };
}

/** Lo mismo para mapas de casillas (0 = suelo). */
export function checkTiles(grid, spawn, { minRatio = 0.97, pasa = (t) => t === 0 } = {}) {
  const walk = new Uint8Array(grid.w * grid.h);
  let caminable = 0;
  for (let i = 0; i < walk.length; i++) if (pasa(grid.tiles[i])) { walk[i] = 1; caminable++; }
  if (!walk[spawn[1] * grid.w + spawn[0]]) return { ok: false, motivo: "spawn bloqueado", ratio: 0 };
  const ratio = flood(walk, grid.w, grid.h, spawn[0], spawn[1]) / caminable;
  return { ok: ratio >= minRatio, motivo: ratio >= minRatio ? "" : "zonas cerradas", ratio };
}

function flood(walk, gw, gh, sx, sy) {
  const seen = new Uint8Array(gw * gh);
  const stack = [sy * gw + sx];
  seen[stack[0]] = 1;
  let n = 0;
  while (stack.length) {
    const i = stack.pop();
    n++;
    const x = i % gw, y = (i / gw) | 0;
    if (x > 0 && walk[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
    if (x < gw - 1 && walk[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
    if (y > 0 && walk[i - gw] && !seen[i - gw]) { seen[i - gw] = 1; stack.push(i - gw); }
    if (y < gh - 1 && walk[i + gw] && !seen[i + gw]) { seen[i + gw] = 1; stack.push(i + gw); }
  }
  return n;
}

/**
 * Reintenta con semillas derivadas hasta que el mapa sea válido.
 * gen(semilla) → { mapa, check }. Devuelve el primero válido con su semilla real e intentos.
 */
export function firstValid(seed, gen, maxIntentos = 30) {
  let ultimo;
  for (let k = 0; k < maxIntentos; k++) {
    const s = k === 0 ? seed : `${seed}#${k}`;
    ultimo = gen(s);
    if (ultimo.check.ok) return { ...ultimo, semillaReal: s, intentos: k + 1 };
  }
  return { ...ultimo, semillaReal: null, intentos: maxIntentos };
}
