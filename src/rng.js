// Azar reproducible: la misma semilla da el mismo mapa en Android, Windows y en la vista previa.

/** Convierte cualquier semilla (número o texto) en un entero de 32 bits. */
export function hashSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) return seed >>> 0;
  const s = String(seed);
  let h = 2166136261 >>> 0; // FNV-1a
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Generador mulberry32 con ayudas de uso común. */
export function createRng(seed) {
  let a = hashSeed(seed) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    /** Decimal en [a, b). */
    range: (lo, hi) => lo + next() * (hi - lo),
    /** Entero en [a, b]. */
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** Elige por peso: [{peso, ...}] o pares [valor, peso]. */
    weighted(items, key = "peso") {
      const w = items.map((it) => (Array.isArray(it) ? it[1] : it[key] ?? 1));
      let r = next() * w.reduce((s, x) => s + x, 0);
      for (let i = 0; i < items.length; i++) if ((r -= w[i]) < 0) return Array.isArray(items[i]) ? items[i][0] : items[i];
      return Array.isArray(items.at(-1)) ? items.at(-1)[0] : items.at(-1);
    },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    /** Sub-generador independiente (para que añadir una capa no cambie las demás). */
    fork: (tag) => createRng(hashSeed(`${seed}|${tag}`)),
  };
  return rng;
}
