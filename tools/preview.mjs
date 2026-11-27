// Vista previa: muchas semillas en una sola hoja PNG para elegir las mejores.
//   node tools/preview.mjs --juego onepiece --bioma nieve --semilla 100 --n 12 [--salida previews/x.png]
// Cada recuadro lleva su semilla abajo; el borde rojo marca un mapa que no pasó la validación.
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { adapters, biomas } from "../src/index.js";
import { pointInPoly, capsuleHit } from "../src/geom.js";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]]] : acc), []));
const juego = args.juego || "onepiece";
const listaBiomas = args.bioma ? [args.bioma] : Object.keys(biomas[juego]);
const base = Number(args.semilla ?? 1);
const n = Number(args.n ?? 8);
const salida = args.salida || `previews/${juego}-${args.bioma || "todos"}-${base}.png`;

const TW = 352, TH = 192, PAD = 8, LABEL = 14, COLS = Math.min(4, n);
const filas = Math.ceil(n / COLS) * listaBiomas.length;
const W = COLS * (TW + PAD) + PAD, H = filas * (TH + LABEL + PAD) + PAD;
const png = new PNG({ width: W, height: H });
png.data.fill(24);
for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const put = (x, y, [r, g, b]) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b;
};

// Fuente 3x5 para números y algunas letras
const FONT = {
  0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001",
  5: "111100111001111", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111",
  "#": "101111101111101", "%": "101001010100101", " ": "000000000000000", "-": "000000111000000",
};
const text = (s, x, y, col = [230, 230, 230]) => {
  for (const ch of String(s)) {
    const g = FONT[ch] || FONT[" "];
    for (let i = 0; i < 15; i++) if (g[i] === "1") for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) put(x + (i % 3) * 2 + sx, y + ((i / 3) | 0) * 2 + sy, col);
    x += 8;
  }
};

let fila = 0;
for (const bioma of listaBiomas) {
  for (let k = 0; k < n; k++) {
    const semilla = base + k;
    const mapa = adapters[juego].isla(semilla, bioma);
    const col = k % COLS, row = fila + Math.floor(k / COLS);
    const ox = PAD + col * (TW + PAD), oy = PAD + row * (TH + LABEL + PAD);
    const { x0, x1, y0, y1 } = adapters[juego].MUNDO;
    const sx = (x1 - x0) / TW, sy = (y1 - y0) / TH;
    const c = mapa.colores;
    const deco = new Map(mapa.decoracion.map((d) => [`${Math.round((d.x - x0) / sx)},${Math.round((d.y - y0) / sy)}`, d.color]));
    for (let py = 0; py < TH; py++) {
      for (let px = 0; px < TW; px++) {
        const wx = x0 + (px + 0.5) * sx, wy = y0 + (py + 0.5) * sy;
        let color = c.mar;
        if (pointInPoly(wx, wy, mapa.walkPoly)) {
          const obs = mapa.obstaculos.find((o) => capsuleHit(o, wx, wy));
          color = obs ? obs.color : deco.get(`${px},${py}`) || c.suelo;
        } else if (pointInPoly(wx, wy, mapa.walkPoly.map(([x, y]) => [x * 1.03, (y - (y0 + y1) / 2) * 1.05 + (y0 + y1) / 2]))) {
          color = c.orilla;
        }
        put(ox + px, oy + py, hex(color));
      }
    }
    // Spawn
    const spx = ox + Math.round(-x0 / sx), spy = oy + Math.round(-y0 / sy);
    for (let d = -3; d <= 3; d++) { put(spx + d, spy, [255, 60, 60]); put(spx, spy + d, [255, 60, 60]); }
    // Borde rojo si no es válido
    if (!mapa.stats.valido) for (let i = 0; i < TW; i++) for (const yy of [oy, oy + TH - 1]) put(ox + i, yy, [255, 0, 0]);
    text(`${semilla}  ${mapa.stats.accesible}%  ${mapa.obstaculos.length}`, ox, oy + TH + 2);
  }
  fila += Math.ceil(n / COLS);
}

fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, PNG.sync.write(png));
console.log(`Vista previa: ${salida}  (${listaBiomas.join(", ")}; semillas ${base}-${base + n - 1})`);
