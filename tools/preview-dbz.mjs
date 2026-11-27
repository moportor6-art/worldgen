// Vista de los escenarios nuevos de DBZ Survivor (colores base de los temas del juego).
//   node tools/preview-dbz.mjs --semilla 1 [--radio 2400]
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { adapters, biomas } from "../src/index.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const semilla = Number(args.semilla || 1), RAD = Number(args.radio || 2400);
const salida = args.salida || `previews/dbz-${semilla}.png`;
// sand / dirt / grass de THEMES en js/draw.js
const BASE = {
  saiyan: ["#dcbb84", "#c39a62", "#a6b45c"], namek: ["#9fd88a", "#7fc2a0", "#4fc7c9"],
  rocky: ["#b9b3a4", "#a08e6c", "#8f9a72"], buu: ["#d49a7a", "#b5765a", "#c4a466"],
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lista = Object.values(biomas.dbz), PX = 300, ST = (RAD * 2) / PX, PAD = 6;
const W = lista.length * (PX + PAD) + PAD, H = PX + PAD * 2;
const png = new PNG({ width: W, height: H });
png.data.fill(20); for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
const put = (x, y, c) => { const i = (y * W + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; };
lista.forEach((e, k) => {
  const t = adapters.dbz.tema(semilla, e), col = BASE[e.base].map(hex), ox = PAD + k * (PX + PAD);
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    const wx = -RAD + x * ST, wy = -RAD + y * ST;
    put(ox + x, PAD + y, t.pixelExtra(wx, wy) || col[t.ground(wx, wy)]);
  }
  for (let a = -3; a <= 3; a++) { put(ox + PX / 2 + a, PAD + PX / 2, [255, 0, 0]); put(ox + PX / 2, PAD + PX / 2 + a, [255, 0, 0]); }
  console.log(`${e.nombre}: ${JSON.stringify(adapters.dbz.validar(t))}`);
});
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, PNG.sync.write(png));
console.log(`Vista previa: ${salida}`);
