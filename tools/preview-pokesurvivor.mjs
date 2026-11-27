// Vista del mundo de Pokesurvivor (terreno parecido al del juego + estructuras de worldgen) con los biomas nuevos.
//   node tools/preview-pokesurvivor.mjs --semilla 1 [--radio 100]
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { adapters, biomas } from "../src/index.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const semilla = Number(args.semilla || 1), RAD = Number(args.radio || 100);
const salida = args.salida || `previews/pokesurvivor-${semilla}.png`;
const P = adapters.pokesurvivor, lista = Object.entries(biomas.pokesurvivor);
const S = 2, PAD = 6, T = RAD * 2;
const W = lista.length * (T * S + PAD) + PAD, H = T * S + PAD * 2;
const png = new PNG({ width: W, height: H });
png.data.fill(20); for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const put = (x, y, c) => { const i = (y * W + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; };
lista.forEach(([k, b], n) => {
  const m = P.mundo(semilla, b);
  const enEst = new Set();
  for (const e of m.estructuras) for (let y = 0; y < e.h; y++) for (let x = 0; x < e.w; x++) if (e.filas[y][x] !== " ") enEst.add(`${e.tx + x},${e.ty + y}`);
  const ox = PAD + n * (T * S + PAD);
  for (let ty = -RAD; ty < RAD; ty++) for (let tx = -RAD; tx < RAD; tx++) {
    const t = m.terrain(tx, ty);
    let c = hex(t === P.WALL ? b.wallFace[0] : t === P.LIQUID ? b.liq : b.floor[(tx * 7 + ty * 3) & 1 ? 0 : 1]);
    if (t === P.WALL) c = hex(b.wallTop[0]);
    if (enEst.has(`${tx},${ty}`) && t === P.FLOOR) c = c.map((v) => Math.min(255, v + 25));
    for (let a = 0; a < S; a++) for (let d = 0; d < S; d++) put(ox + (tx + RAD) * S + a, PAD + (ty + RAD) * S + d, c);
  }
  for (let a = -2; a <= 2; a++) { put(ox + RAD * S + a, PAD + RAD * S, [255, 40, 40]); put(ox + RAD * S, PAD + RAD * S + a, [255, 40, 40]); }
  console.log(`${b.name}: ${m.estructuras.map((e) => e.tipo).join(", ")}`);
});
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, PNG.sync.write(png));
console.log(`Vista previa: ${salida}`);
