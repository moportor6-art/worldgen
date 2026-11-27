// Vista de mapas de Expedición para Pokémon Overlord.
//   node tools/preview-overlord.mjs --tipo bosque --semilla 1 --n 4
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { adapters } from "../src/index.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const tipos = args.tipo ? [args.tipo] : ["bosque", "costa", "cueva"], base = Number(args.semilla || 1), n = Number(args.n || 3);
const salida = args.salida || `previews/overlord-${base}.png`;
const COL = { ".": [120, 190, 90], "=": [214, 190, 140], h: [50, 140, 60], f: [240, 200, 90], T: [30, 90, 40], "~": [70, 130, 210], R: [120, 110, 100] };
const S = 6, PAD = 8;
const mapas = tipos.flatMap((t) => Array.from({ length: n }, (_, k) => adapters.overlord.expedicion(base + k, { tipo: t })));
const W = mapas.length * (24 * S + PAD) + PAD, H = 40 * S + PAD * 2;
const png = new PNG({ width: W, height: H });
png.data.fill(20); for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
const put = (x, y, c) => { const i = (y * W + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; };
mapas.forEach((m, k) => {
  const ox = PAD + k * (m.ancho * S + PAD);
  const cel = (x, y, c, mini = false) => { for (let a = mini ? 1 : 0; a < (mini ? S - 1 : S); a++) for (let b = mini ? 1 : 0; b < (mini ? S - 1 : S); b++) put(ox + x * S + a, PAD + y * S + b, c); };
  m.filas.forEach((f, y) => [...f].forEach((c, x) => cel(x, y, COL[c])));
  for (const e of m.entrenadores) cel(e.x, e.y, [230, 40, 40], true);
  for (const o of m.objetos) cel(o.x, o.y, [255, 255, 255], true);
  cel(m.entrada.x, m.entrada.y, [255, 120, 0], true); cel(m.salida.x, m.salida.y, [255, 0, 255], true);
  console.log(`${m.tipo} ${JSON.stringify(m.stats)}`);
});
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, PNG.sync.write(png));
console.log(`Vista previa: ${salida}`);
