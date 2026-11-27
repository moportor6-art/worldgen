// Formas base: islas (polígono), mapas de casillas y cuadrículas de salas.
import { createNoise } from "./noise.js";
import { chaikin } from "./geom.js";

/**
 * Isla: contorno radial deformado con ruido.
 * @param {object} o
 * @param {number} o.cx, o.cy   centro (queda siempre dentro de la isla)
 * @param {number} o.rx, o.ry   radios máximos (la isla nunca se sale de este óvalo)
 * @param {number} [o.rugosidad=0.35]  0 = óvalo, 0.6 = costa muy recortada
 * @param {number} [o.detalle=1.6]     frecuencia del ruido en el borde
 * @param {number} [o.puntos=72]
 */
export function island(seed, { cx = 0, cy = 0, rx, ry, rugosidad = 0.35, detalle = 1.6, puntos = 72, suavizado = 1, minRadio = 0.45 }) {
  const { fbm } = createNoise(seed);
  const poly = [];
  for (let i = 0; i < puntos; i++) {
    const a = (i / puntos) * Math.PI * 2;
    const n = fbm(Math.cos(a) * detalle + 7.3, Math.sin(a) * detalle - 3.1, { octaves: 4 });
    const k = Math.max(minRadio, Math.min(1, 1 - rugosidad * 0.5 + n * rugosidad));
    poly.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return chaikin(poly, suavizado);
}

/**
 * Mapa de casillas a partir de ruido.
 * Devuelve { w, h, tiles: Uint8Array, at(x,y) } con 0 = suelo, 1 = pared, 2 = líquido.
 */
export function tileGrid(seed, { w, h, escala = 0.08, pared = 0.45, liquido = -0.5, borde = true }) {
  const { fbm } = createNoise(seed);
  const tiles = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = fbm(x * escala, y * escala, { octaves: 4 });
      let t = v > pared ? 1 : v < liquido ? 2 : 0;
      if (borde && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) t = 1;
      tiles[y * w + x] = t;
    }
  }
  return { w, h, tiles, at: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : tiles[y * w + x]) };
}

/**
 * Piso de salas conectadas (estilo Binding of Isaac).
 * Crece desde la sala inicial; la sala más lejana con una sola puerta es la del jefe.
 * Devuelve { salas: [{x, y, tipo, puertas:{n,s,e,o}, dist}], inicio, jefe }.
 */
export function roomGrid(rng, { salas = 10, ancho = 9, alto = 8, especiales = ["tesoro", "tienda"] } = {}) {
  const key = (x, y) => `${x},${y}`;
  const DIRS = [["n", 0, -1, "s"], ["s", 0, 1, "n"], ["e", 1, 0, "o"], ["o", -1, 0, "e"]];
  const sx = Math.floor(ancho / 2), sy = Math.floor(alto / 2);
  const map = new Map([[key(sx, sy), { x: sx, y: sy, tipo: "inicio", dist: 0 }]]);
  const vecinos = (x, y) => DIRS.filter(([, dx, dy]) => map.has(key(x + dx, y + dy))).length;

  let intentos = 0;
  while (map.size < salas && intentos++ < 5000) {
    const base = rng.pick([...map.values()]);
    const [, dx, dy] = rng.pick(DIRS);
    const nx = base.x + dx, ny = base.y + dy;
    if (nx < 0 || ny < 0 || nx >= ancho || ny >= alto || map.has(key(nx, ny))) continue;
    if (vecinos(nx, ny) > 1) continue; // evita bloques 2x2 y mantiene pasillos
    map.set(key(nx, ny), { x: nx, y: ny, tipo: "normal", dist: base.dist + 1 });
  }

  const lista = [...map.values()];
  for (const s of lista) {
    s.puertas = {};
    for (const [d, dx, dy] of DIRS) s.puertas[d] = map.has(key(s.x + dx, s.y + dy));
  }
  const callejones = lista.filter((s) => s.tipo !== "inicio" && Object.values(s.puertas).filter(Boolean).length === 1)
    .sort((a, b) => b.dist - a.dist);
  const jefe = callejones[0] || lista.reduce((a, b) => (b.dist > a.dist ? b : a));
  jefe.tipo = "jefe";
  for (const tipo of especiales) {
    const libre = callejones.find((s) => s.tipo === "normal");
    if (libre) libre.tipo = tipo;
  }
  return { salas: lista, inicio: map.get(key(sx, sy)), jefe };
}
