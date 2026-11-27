// Ruido simplex 2D con octavas (fbm). Sale en [-1, 1] aproximadamente.
import { createRng } from "./rng.js";

const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

export function createNoise(seed) {
  const rng = createRng(seed);
  const p = rng.shuffle(Array.from({ length: 256 }, (_, i) => i));
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

  function simplex(x, y) {
    const s = (x + y) * F2;
    const i = Math.floor(x + s), j = Math.floor(y + s);
    const t = (i + j) * G2;
    const x0 = x - (i - t), y0 = y - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0;
    const corner = (gx, gy, dx, dy) => {
      const tt = 0.5 - dx * dx - dy * dy;
      if (tt < 0) return 0;
      const g = GRAD[perm[gx + perm[gy]] & 7];
      return tt ** 4 * (g[0] * dx + g[1] * dy);
    };
    n += corner(ii, jj, x0, y0);
    n += corner(ii + i1, jj + j1, x1, y1);
    n += corner(ii + 1, jj + 1, x2, y2);
    return 70 * n;
  }

  /** Ruido fractal: octavas sumadas, normalizado a [-1, 1]. */
  function fbm(x, y, { octaves = 4, lacunarity = 2, gain = 0.5 } = {}) {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * simplex(x * freq, y * freq);
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }

  return { simplex, fbm };
}
