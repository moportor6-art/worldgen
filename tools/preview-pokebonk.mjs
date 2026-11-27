// Vista desde arriba de zonas de PokéBonk (pueblo o ruta).
//   node tools/preview-pokebonk.mjs --tipo pueblo --semilla 1 --n 4
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { adapters } from "../src/index.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const tipo = args.tipo || "pueblo", base = Number(args.semilla || 1), n = Number(args.n || 4);
const salida = args.salida || `previews/pokebonk-${tipo}-${base}.png`;
const COL = {
  pared: [214, 196, 160], blanco: [235, 238, 240], techoR: [200, 60, 50], techoA: [60, 100, 190], techoV: [70, 150, 70], techoL: [150, 50, 40],
  madera: [140, 100, 60], puerta: [150, 50, 40], ventana: [170, 210, 230], borde: [120, 120, 120], ladrillo: [160, 70, 50], piedra: [130, 130, 130],
  tronco: [110, 80, 50], hojas: [50, 120, 50], cartel: [180, 140, 90], buzon: [210, 50, 50], bordillo: [110, 160, 80], luz: [255, 240, 150],
};
const SUELO = { gravel_dirt: [190, 160, 110], water: [60, 120, 200], sand: [230, 210, 150], wood: [160, 115, 70] };
const zonas = Array.from({ length: n }, (_, k) => adapters.pokebonk[tipo](base + k));
const S = 4, PAD = 8;
const ws = zonas.map((z) => z.R.x1 - z.R.x0 + 1), ds = zonas.map((z) => z.R.z1 - z.R.z0 + 1);
const W = ws.reduce((a, b) => a + b * S + PAD, PAD), H = Math.max(...ds) * S + PAD * 2;
const png = new PNG({ width: W, height: H });
png.data.fill(20); for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; };
let ox = PAD;
zonas.forEach((z, k) => {
  const { R } = z;
  const cel = (x, zz, c, borde) => { for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) if (!borde || a === 0 || b === 0) put(ox + (x - R.x0) * S + a, PAD + (zz - R.z0) * S + b, c); };
  for (let x = R.x0; x <= R.x1; x++) for (let zz = R.z0; zz <= R.z1; zz++) cel(x, zz, [96, 150, 80]);
  for (const [x, zz, t] of z.suelo) cel(x, zz, SUELO[t] || [255, 0, 255]);
  for (const [x, , zz] of z.cruces) cel(x, zz, [40, 110, 40], true);
  for (const [x, zz] of z.vallas) cel(x, zz, [120, 85, 50]);
  const top = new Map();
  for (const [x, y, zz, b] of z.V) { const key = `${x},${zz}`; if (!top.has(key) || top.get(key)[0] < y) top.set(key, [y, b]); }
  for (const [key, [y, b]] of top) { const [x, zz] = key.split(",").map(Number); const c = COL[b] || [255, 0, 255]; const f = Math.min(1.3, 0.8 + y * 0.05); cel(x, zz, c.map((v) => Math.min(255, Math.round(v * f)))); }
  cel(z.ini.x, z.ini.z, [255, 40, 40]);
  for (const p of z.puertas) cel(p.xp, p.zp, [255, 255, 0]);
  console.log(`${tipo} ${base + k}: ${JSON.stringify(z.stats)}`);
  ox += ws[k] * S + PAD;
});
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, PNG.sync.write(png));
console.log(`Vista previa: ${salida}`);
