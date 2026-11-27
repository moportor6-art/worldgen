// Adaptador de Pokémon Overlord (Godot 4.5, niveles por casillas de 48 px con TileMap y colisión por casilla; el
// jugador se mueve casilla a casilla y choca con un RayCast). Sus mapas de historia son fijos, así que worldgen
// prepara un modo aparte, «Expedición»: mapas tipo ruta de Pokémon con entrada abajo y salida arriba.
// Salida en datos simples (JSON) para que un cargador en GDScript los pinte con las casillas que ya trae el juego:
//   { ancho, alto, tipo, filas: ["...TT~~.."], entrada: {x,y}, salida: {x,y}, entrenadores: [{x,y,mira}],
//     objetos: [{x,y}], leyenda }
// Leyenda: "." pasto · "=" camino · "h" hierba alta (encuentros) · "f" flores · "T" árbol · "~" agua · "R" roca
// (bloquean T ~ R).
import { createRng } from "../src/rng.js";
import { createNoise } from "../src/noise.js";
import { distancias } from "../src/analisis.js";

export const LEYENDA = { ".": "pasto", "=": "camino", h: "hierba alta", f: "flores", T: "árbol", "~": "agua", R: "roca" };
const BLOQUEA = new Set(["T", "~", "R"]);
const TIPOS = {
  bosque: { arbol: 0.42, agua: -0.75, roca: 0, hierba: 0.3, obst: "T" },
  costa: { arbol: 0.62, agua: -0.42, roca: 0.02, hierba: 0.25, obst: "T" },
  cueva: { arbol: 0.3, agua: -0.7, roca: 1, hierba: 0, obst: "R" },
};

export function expedicion(semilla, { ancho = 24, alto = 40, tipo = "bosque", entrenadores = 4, objetos = 3 } = {}) {
  const P = TIPOS[tipo] || TIPOS.bosque;
  const rng = createRng(`${semilla}|ov`);
  const n = createNoise(`${semilla}|ov`);
  const g = Array.from({ length: alto }, () => new Array(ancho).fill("."));
  const en = (x, y) => x >= 0 && y >= 0 && x < ancho && y < alto;
  // Terreno base: obstáculos y agua por ruido, borde siempre cerrado
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const v = n.fbm(x * 0.16, y * 0.16, { octaves: 3 });
    const borde = x === 0 || x === ancho - 1 || y === 0 || y === alto - 1;
    if (borde || v > P.arbol) g[y][x] = P.obst;
    else if (v < P.agua) g[y][x] = "~";
    if (tipo === "costa" && x > ancho * 0.72 + n.fbm(0, y * 0.1) * 3) g[y][x] = "~";
  }
  // Camino serpenteante de la entrada (abajo) a la salida (arriba)
  const entrada = { x: Math.floor(ancho / 2), y: alto - 1 }, salida = { x: rng.int(3, ancho - 4), y: 0 };
  let x = entrada.x;
  for (let y = alto - 1; y >= 0; y--) {
    const objetivo = Math.round(entrada.x + (salida.x - entrada.x) * (1 - y / (alto - 1)) + n.fbm(7, y * 0.12) * 5);
    const paso = Math.sign(Math.max(2, Math.min(ancho - 3, objetivo)) - x);
    for (const xx of [x, x + paso]) for (const dx of [0, 1]) if (en(xx + dx, y)) g[y][Math.max(1, Math.min(ancho - 2, xx + dx))] = "=";
    x = Math.max(2, Math.min(ancho - 3, x + paso));
  }
  g[entrada.y][entrada.x] = "="; g[salida.y][salida.x] = "="; g[salida.y][salida.x + 1] = "=";
  // Hierba alta en manchas (no sobre el camino)
  for (let y = 1; y < alto - 1; y++) for (let xx = 1; xx < ancho - 1; xx++) {
    if (g[y][xx] === "." && n.fbm(xx * 0.22 + 40, y * 0.22, { octaves: 2 }) > 0.45 - P.hierba) g[y][xx] = "h";
    else if (g[y][xx] === "." && rng.chance(0.03)) g[y][xx] = "f";
  }
  // Lo que no se alcanza desde la entrada se rellena (sin rincones cerrados)
  const W = ancho, pasa = (i) => !BLOQUEA.has(g[(i / W) | 0][i % W]);
  const d = distancias(ancho, alto, pasa, [entrada.y * W + entrada.x]);
  for (let i = 0; i < ancho * alto; i++) if (pasa(i) && d[i] < 0) g[(i / W) | 0][i % W] = P.obst;
  // Entrenadores: junto al camino, mirando hacia él, separados
  const lista = [];
  const cands = [];
  for (let y = 3; y < alto - 4; y++) for (let xx = 1; xx < ancho - 1; xx++) {
    if (g[y][xx] !== "." && g[y][xx] !== "h") continue;
    for (const [dx, mira] of [[1, "derecha"], [-1, "izquierda"]]) if (g[y][xx + dx] === "=") cands.push({ x: xx, y, mira });
  }
  rng.shuffle(cands);
  for (const c of cands) {
    if (lista.length >= entrenadores) break;
    if (lista.every((o) => Math.abs(o.y - c.y) >= 5)) { lista.push(c); g[c.y][c.x] = "."; }
  }
  // Objetos en los rincones más lejanos del camino (callejones)
  const dCam = distancias(ancho, alto, pasa, [...Array(ancho * alto).keys()].filter((i) => g[(i / W) | 0][i % W] === "="));
  const lejos = [...Array(ancho * alto).keys()].filter((i) => pasa(i) && g[(i / W) | 0][i % W] !== "=" && !lista.some((o) => o.y * W + o.x === i))
    .sort((a, b) => dCam[b] - dCam[a]);
  const objs = [];
  for (const i of lejos) {
    if (objs.length >= objetos) break;
    const o = { x: i % W, y: (i / W) | 0 };
    if (objs.every((p) => Math.abs(p.x - o.x) + Math.abs(p.y - o.y) > 6)) objs.push(o);
  }
  const dFin = distancias(ancho, alto, pasa, [entrada.y * W + entrada.x]);
  return {
    ancho, alto, tipo, filas: g.map((f) => f.join("")), entrada, salida, entrenadores: lista, objetos: objs, leyenda: LEYENDA,
    stats: { valido: dFin[salida.y * W + salida.x] >= 0, pasos: dFin[salida.y * W + salida.x], hierba: g.flat().filter((c) => c === "h").length },
  };
}
