// Adaptador de Pokesurvivor (web: world.js + tiles.js dentro de app.min.js; Godot: tileworld.gd de PokéBonk y la
// réplica). El mundo es infinito, por casillas de 16 px: 0 suelo, 1 pared, 2 líquido, sacado de ruido alrededor del
// inicio. worldgen aporta dos cosas que encajan en ese sistema sin cambiarlo:
//  1. Biomas nuevos (biomas/pokesurvivor/*.json) con el mismo esquema que NORMAL de tileworld.gd
//     (name, liquid, prop, colores) y un bloque «terreno» con liq_base / liq_grow / wall_grow.
//  2. Estructuras: parches de casillas que se ponen encima del terreno en anillos alrededor del inicio
//     (ruinas, lagos, arenas de jefe, laberintos de piedra). Al conectarlas, terrain(tx, ty) mira primero si la casilla
//     cae en una estructura.
import { createRng } from "../src/rng.js";
import { createNoise } from "../src/noise.js";
import { distancias } from "../src/analisis.js";

export const FLOOR = 0, WALL = 1, LIQUID = 2;

/**
 * Terreno parecido al del juego (para la vista previa; el juego usa su propio ruido).
 * Mismo esquema: suelo libre en un radio de 9, luego lagos y paredes que crecen con la distancia.
 */
export function terreno(semilla, { liq_base = 0.05, liq_grow = 0.17, wall_grow = 0.27 } = {}) {
  const n = createNoise(`${semilla}|terreno`);
  return (tx, ty) => {
    const d = Math.hypot(tx + 0.5, ty + 0.5);
    if (d < 9) return FLOOR;
    const ramp = Math.min(1, (d - 9) / 8);
    const lago = (n.fbm(tx / 14 + 50, ty / 14, { octaves: 3 }) + 1) / 2;
    if (lago < liq_base + liq_grow * ramp * 0.6) return LIQUID;
    if ((n.fbm(tx / 8, ty / 8, { octaves: 3 }) + 1) / 2 > 1 - wall_grow * ramp * 0.9) return WALL;
    return FLOOR;
  };
}

// ── Estructuras: cada una es una rejilla de "." suelo, "#" pared, "~" líquido y " " (deja el terreno como está) ──
const ESTR = {
  ruinas(rng, t) {
    const w = rng.int(11, 15), h = rng.int(9, 13);
    const g = rejilla(w, h, " ");
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const borde = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      g[y][x] = borde ? (rng.chance(0.78) ? "#" : ".") : ".";
    }
    // Columnas dentro y puertas garantizadas en los 4 lados
    for (let k = 0; k < rng.int(2, 4); k++) g[rng.int(2, h - 3)][rng.int(2, w - 3)] = "#";
    for (const [x, y] of [[w >> 1, 0], [w >> 1, h - 1], [0, h >> 1], [w - 1, h >> 1]]) g[y][x] = ".";
    return g;
  },
  lago(rng) {
    const r = rng.int(5, 8), w = r * 2 + 3, h = r * 2 + 3;
    const g = rejilla(w, h, " ");
    const n = createNoise(rng.int(0, 1e9));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - w / 2 + 0.5, y - h / 2 + 0.5) / r + n.fbm(x * 0.3, y * 0.3) * 0.25;
      g[y][x] = d < 0.8 ? "~" : d < 1.05 ? "." : " ";
    }
    // Isla con algo en medio (se llega rodeando: el centro es suelo y hay un puente)
    const c = w >> 1;
    for (let y = c - 1; y <= c + 1; y++) for (let x = c - 1; x <= c + 1; x++) g[y][x] = ".";
    for (let x = c + 2; x < w; x++) if (g[c][x] === "~") g[c][x] = ".";
    return g;
  },
  arena(rng) {
    const r = rng.int(7, 9), w = r * 2 + 1;
    const g = rejilla(w, w, " ");
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - r, y - r);
      g[y][x] = d <= r - 1 ? "." : d <= r ? "#" : " ";
    }
    // Pilares en círculo y 4 entradas
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g[Math.round(r + Math.sin(a) * (r - 3))][Math.round(r + Math.cos(a) * (r - 3))] = "#"; }
    for (const [x, y] of [[r, 0], [r, w - 1], [0, r], [w - 1, r]]) g[y][x] = ".";
    for (const [x, y] of [[r, 1], [r, w - 2], [1, r], [w - 2, r]]) g[y][x] = ".";
    return g;
  },
  laberinto(rng) {
    const cw = rng.int(3, 4), ch = rng.int(3, 4), w = cw * 2 + 1, h = ch * 2 + 1;
    const g = rejilla(w, h, "#");
    const vis = new Set(), pila = [[0, 0]];
    vis.add("0,0"); g[1][1] = ".";
    while (pila.length) {
      const [x, y] = pila[pila.length - 1];
      const op = rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]).filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < cw && y + dy < ch && !vis.has(`${x + dx},${y + dy}`));
      if (!op.length) { pila.pop(); continue; }
      const [dx, dy] = op[0];
      g[y * 2 + 1 + dy][x * 2 + 1 + dx] = "."; g[(y + dy) * 2 + 1][(x + dx) * 2 + 1] = ".";
      vis.add(`${x + dx},${y + dy}`); pila.push([x + dx, y + dy]);
    }
    // Entradas en dos lados opuestos y algún hueco extra (en un survivor no conviene un callejón cerrado)
    g[1][0] = "."; g[h - 2][w - 1] = ".";
    for (let k = 0; k < 3; k++) { const x = rng.int(1, w - 2), y = rng.int(1, h - 2); if ((x + y) % 2) g[y][x] = "."; }
    return g;
  },
};

function rejilla(w, h, v) { return Array.from({ length: h }, () => new Array(w).fill(v)); }

/** Todo el suelo de la estructura se alcanza desde fuera (su contorno). */
function abierta(g) {
  const h = g.length, w = g[0].length;
  const pasa = (i) => g[(i / w) | 0][i % w] !== "#" && g[(i / w) | 0][i % w] !== "~";
  const bordes = [];
  for (let x = 0; x < w; x++) bordes.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) bordes.push(y * w, y * w + w - 1);
  const d = distancias(w, h, pasa, bordes);
  for (let i = 0; i < w * h; i++) if (g[(i / w) | 0][i % w] === "." && d[i] < 0) return false;
  return true;
}

/**
 * Estructuras repartidas en anillos alrededor del inicio (no tapan el claro inicial de radio 9).
 * @returns [{ tipo, tx, ty, w, h, filas: ["..#~ "] }] con (tx, ty) = esquina superior izquierda en casillas
 */
export function estructuras(semilla, { cantidad = 10, radioMin = 18, radioMax = 90, tipos = Object.keys(ESTR) } = {}) {
  const rng = createRng(`${semilla}|estructuras`);
  const out = [];
  for (let intento = 0; intento < cantidad * 30 && out.length < cantidad; intento++) {
    const tipo = tipos[out.length % tipos.length];
    const g = ESTR[tipo](rng);
    if (!abierta(g)) continue;
    const h = g.length, w = g[0].length;
    const a = rng.range(0, Math.PI * 2), r = rng.range(radioMin, radioMax);
    const tx = Math.round(Math.cos(a) * r - w / 2), ty = Math.round(Math.sin(a) * r - h / 2);
    const choca = out.some((o) => tx < o.tx + o.w + 6 && tx + w + 6 > o.tx && ty < o.ty + o.h + 6 && ty + h + 6 > o.ty);
    if (choca) continue;
    out.push({ tipo, tx, ty, w, h, filas: g.map((f) => f.join("")) });
  }
  return out;
}

/** Junta terreno + estructuras: devuelve terrain(tx, ty) como lo usaría el juego. */
export function mundo(semilla, bioma = {}, opciones = {}) {
  const base = terreno(semilla, bioma.terreno);
  const est = estructuras(semilla, opciones);
  const mapa = new Map();
  for (const e of est) e.filas.forEach((f, y) => [...f].forEach((c, x) => {
    if (c !== " ") mapa.set(`${e.tx + x},${e.ty + y}`, c === "#" ? WALL : c === "~" ? LIQUID : FLOOR);
  }));
  return { estructuras: est, terrain: (tx, ty) => mapa.get(`${tx},${ty}`) ?? base(tx, ty) };
}
