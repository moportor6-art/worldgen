// Vista previa de pisos REALES de PokéDive (con su generador) y la sala especial que planea worldgen.
//   node tools/preview-pokedive.mjs --townart /ruta/townArt-xxxx.js --ruta forest --piso 3 --semilla 1 --n 8
// Colores: suelo, pared, agua, hierba alta, lava… · S salida (verde), E escalera (amarillo), R rescate (rosa),
// cofres del juego (naranja), sala especial (contorno blanco), puerta/sello (rojo), cofres de la sala (dorado).
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { adapters } from "../src/index.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
if (!args.townart) { console.error("Falta --townart (web/assets/townArt-*.js del port)"); process.exit(1); }
const M = await import(path.resolve(args.townart));
const ruta = args.ruta || "forest", piso = Number(args.piso || 3), base = Number(args.semilla || 1), n = Number(args.n || 8);
const salida = args.salida || `previews/pokedive-${ruta}-${piso}-${base}.png`;
const P = adapters.pokedive;

const COL = {
  0: [92, 128, 70], 1: [36, 40, 44], 2: [70, 130, 200], 3: [60, 170, 60], 4: [120, 110, 100], 5: [230, 90, 30],
  6: [30, 60, 140], 7: [150, 140, 130], 8: [40, 100, 40], 9: [190, 160, 90], 10: [90, 150, 220], 11: [90, 150, 220],
  12: [90, 150, 220], 13: [90, 150, 220], 14: [255, 120, 0], 15: [190, 230, 250],
};
const S = 5, PAD = 6, COLS = 4;
const pisos = Array.from({ length: n }, (_, k) => M.$a({ route: ruta, floor: piso, seed: base + k, mode: "normal", roster: "" }));
const w = Math.max(...pisos.map((L) => L.width)), h = Math.max(...pisos.map((L) => L.height));
const W = COLS * (w * S + PAD) + PAD, H = Math.ceil(n / COLS) * (h * S + PAD) + PAD;
const png = new PNG({ width: W, height: H });
png.data.fill(20);
for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; };
const box = (ox, oy, tx, ty, c, borde = false) => {
  for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) if (!borde || xx === 0 || yy === 0 || xx === S - 1 || yy === S - 1) put(ox + tx * S + xx, oy + ty * S + yy, c);
};
const t = (p) => [Math.floor(p.x / 16), Math.floor(p.y / 16)];

pisos.forEach((L, k) => {
  const ox = PAD + (k % COLS) * (w * S + PAD), oy = PAD + Math.floor(k / COLS) * (h * S + PAD);
  const sala = P.planearSala(L, base + k, { abre: { fuego: true, golpeRoca: true } });
  const tiles = L.tiles.map((r) => r.slice());
  if (sala) for (const [i, v] of sala.mods) tiles[(i / L.width) | 0][i % L.width] = v;
  for (let y = 0; y < L.height; y++) for (let x = 0; x < L.width; x++) box(ox, oy, x, y, COL[tiles[y][x]] || [255, 0, 255]);
  if (sala) {
    for (const i of sala.celdas) box(ox, oy, i % L.width, (i / L.width) | 0, [255, 255, 255], true);
    for (const i of sala.puerta) box(ox, oy, i % L.width, (i / L.width) | 0, [230, 40, 40]);
    for (const c of sala.cofres) box(ox, oy, ...t(c), [255, 215, 0]);
  }
  for (const c of L.chests || []) box(ox, oy, ...t(c), [255, 140, 0]);
  box(ox, oy, ...t(L.spawns[0]), [0, 255, 120]);
  box(ox, oy, ...t(L.stairs), [255, 255, 0]);
  box(ox, oy, ...t(L.rescue), [255, 100, 200]);
});
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, PNG.sync.write(png));
console.log(`Vista previa: ${salida}`);
