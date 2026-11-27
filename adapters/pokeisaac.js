// Adaptador de PokéIsaac: plantillas de sala nuevas en el formato del juego (Room.TEMPLATES).
// Una plantilla son 7 filas de 13 caracteres: "#" roca, "?" roca la mitad de las veces, "." suelo.
// El juego deja libre la cruz central (columna 6 y fila 3, por donde van las puertas) y el 3×3 del centro,
// voltea la plantilla al azar y rellena con roca lo que quede sin acceso. Aquí se respetan esas reglas antes,
// para que la sala salga tal como se ve en la vista previa.
import { createRng } from "../src/rng.js";
import { createNoise } from "../src/noise.js";

export const COLS = 13, ROWS = 7;
export const MAX_ROCAS = 12; // Room.MAX_ROCKS: por encima, el juego quita rocas al azar
const libre = (x, y) => x === 6 || y === 3 || (Math.abs(x - 6) <= 1 && Math.abs(y - 3) <= 1);

/** Estrategias de dibujo. Cada una recibe (rng, noise) y devuelve una rejilla ROWS×COLS de 0/1/2 (2 = "?"). */
const ESTRATEGIAS = {
  // Cuadrante dibujado al azar y copiado en espejo a los 4 lados
  espejo4(rng) {
    const g = vacia();
    const n = rng.int(2, 3);
    for (let k = 0; k < n; k++) {
      const x = rng.int(0, 5), y = rng.int(0, 2);
      const largo = rng.int(1, 3), dx = rng.chance(0.5) ? 1 : 0;
      for (let i = 0; i < largo; i++) espejo(g, x + (dx ? i : 0), y + (dx ? 0 : i), 1, 4);
    }
    return g;
  },
  // Manchas de ruido, en espejo izquierda-derecha
  manchas(rng, noise) {
    const g = vacia(), ox = rng.range(0, 50), oy = rng.range(0, 50), umbral = rng.range(0.25, 0.42);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x <= 6; x++) {
      if (noise.fbm(ox + x * 0.45, oy + y * 0.45, { octaves: 2 }) > umbral) espejo(g, x, y, 1, 2);
    }
    return g;
  },
  // Muros cortos que forman pasillos (diagonales o en L), en espejo diagonal (giro de 180°)
  pasillos(rng) {
    const g = vacia();
    const n = rng.int(2, 3);
    for (let k = 0; k < n; k++) {
      let x = rng.int(0, 5), y = rng.int(0, 6);
      const [dx, dy] = rng.pick([[1, 0], [0, 1], [1, 1], [1, -1]]);
      for (let i = rng.int(2, 3); i > 0; i--) {
        poner(g, x, y, 1); poner(g, COLS - 1 - x, ROWS - 1 - y, 1);
        x += dx; y += dy;
      }
    }
    return g;
  },
  // Columnas sueltas con algunas "?" (cambian cada vez que sale la sala)
  columnas(rng) {
    const g = vacia();
    const paso = rng.pick([2, 3]);
    for (let x = rng.int(0, 1); x <= 5; x += paso) for (let y = rng.int(0, 1); y <= 2; y += 2) espejo(g, x, y, rng.chance(0.3) ? 2 : 1, 4);
    return g;
  },
  // Anillos o marcos alrededor de un punto del cuadrante
  anillo(rng) {
    const g = vacia();
    const cx = rng.int(1, 4), cy = rng.int(1, 1);
    for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
      if (rng.chance(0.75)) espejo(g, cx + dx, cy + dy, 1, 2);
    }
    return g;
  },
};

function vacia() { return Array.from({ length: ROWS }, () => new Array(COLS).fill(0)); }
function poner(g, x, y, v) { if (x >= 0 && y >= 0 && x < COLS && y < ROWS && !libre(x, y)) g[y][x] = Math.max(g[y][x], v); }
function espejo(g, x, y, v, modo) {
  poner(g, x, y, v); poner(g, COLS - 1 - x, y, v);
  if (modo === 4) { poner(g, x, ROWS - 1 - y, v); poner(g, COLS - 1 - x, ROWS - 1 - y, v); }
}

/** ¿Todo el suelo se alcanza desde el centro contando "?" como roca? Así vale en cualquier tirada. */
export function conectada(g) {
  const vis = vacia(), pila = [[6, 3]];
  vis[3][6] = 1;
  while (pila.length) {
    const [x, y] = pila.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = y + dy;
      if (a < 0 || b < 0 || a >= COLS || b >= ROWS || vis[b][a] || g[b][a]) continue;
      vis[b][a] = 1;
      pila.push([a, b]);
    }
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!g[y][x] && !vis[y][x]) return false;
  return true;
}

const aTexto = (g) => g.map((f) => f.map((v) => (v === 1 ? "#" : v === 2 ? "?" : ".")).join(""));

/**
 * Crea una biblioteca de plantillas nuevas, distintas entre sí y de las del juego.
 * @param semilla   misma semilla = misma biblioteca (importante para el cooperativo: todos deben tener las mismas)
 * @param n         cuántas
 * @param existentes  plantillas del juego (Room.TEMPLATES) para no repetirlas
 * @returns { nombre: [7 filas] }
 */
export function plantillas(semilla = "pokeisaac", n = 16, existentes = {}) {
  const rng = createRng(`${semilla}|plantillas`);
  const noise = createNoise(`${semilla}|ruido`);
  const vistas = new Set(Object.values(existentes).map((t) => t.join("|")));
  const out = {};
  const nombres = Object.keys(ESTRATEGIAS);
  let k = 0;
  for (let intento = 0; intento < 4000 && k < n; intento++) {
    const estr = nombres[intento % nombres.length];
    const g = ESTRATEGIAS[estr](rng, noise);
    const rocas = g.flat().filter((v) => v === 1).length, dudosas = g.flat().filter((v) => v === 2).length;
    if (rocas + dudosas < 6 || rocas + dudosas > MAX_ROCAS || !conectada(g)) continue;
    const t = aTexto(g);
    // Tampoco valen sus versiones volteadas (el juego voltea al azar)
    const vars = [t, [...t].reverse(), t.map((f) => [...f].reverse().join("")), [...t].reverse().map((f) => [...f].reverse().join(""))];
    if (vars.some((v) => vistas.has(v.join("|")))) continue;
    vars.forEach((v) => vistas.add(v.join("|")));
    out[`wg_${estr}_${++k}`] = t;
  }
  return out;
}
