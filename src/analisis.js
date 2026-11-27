// Análisis de mapas de casillas: distancias y «bolsillos» (zonas que se quedan aisladas al tapar una entrada estrecha).
// Sirve para cualquier juego por casillas: se le pasa una función que dice qué casilla se puede pisar.

/**
 * Distancia en casillas desde una o varias casillas de inicio (4 vecinos).
 * @returns Int32Array con -1 donde no se llega.
 */
export function distancias(w, h, pasa, inicios) {
  const d = new Int32Array(w * h).fill(-1);
  const cola = new Int32Array(w * h);
  let a = 0, b = 0;
  for (const i of inicios) if (i >= 0 && i < w * h && pasa(i) && d[i] < 0) { d[i] = 0; cola[b++] = i; }
  while (a < b) {
    const i = cola[a++], x = i % w;
    const v = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
    for (const j of v) {
      if (j < 0 || j >= w * h || d[j] >= 0 || !pasa(j)) continue;
      d[j] = d[i] + 1;
      cola[b++] = j;
    }
  }
  return d;
}

/**
 * Busca bolsillos: tapando una «puerta» recta de 1 a anchoMax casillas (entre dos paredes), una zona se queda
 * sin acceso desde los inicios. Devuelve los mejores primero (más lejos del inicio y con tamaño cómodo).
 *
 * @param o.w, o.h        tamaño del mapa
 * @param o.pasa(i)       ¿se puede pisar la casilla i?
 * @param o.tapable(i)    ¿se puede poner un tapón en la casilla i? (suelo normal, sin objetos)
 * @param o.inicios       casillas desde las que se juega (spawn); todo lo importante debe seguir alcanzable
 * @param o.importantes   casillas que nunca pueden quedar dentro de un bolsillo (escalera, rescate, tienda…)
 * @param o.min, o.max    tamaño del bolsillo en casillas
 * @param o.anchoMax      ancho máximo de la puerta
 * @returns [{ puerta: [i], celdas: [i], tam, dist, centro: i }]
 */
export function buscarBolsillos({ w, h, pasa, tapable = pasa, inicios, importantes = [], min = 12, max = 90, anchoMax = 3 }) {
  const base = distancias(w, h, pasa, inicios);
  const imp = new Set(importantes);
  const vistos = new Set();
  const res = [];

  const probar = (puerta) => {
    const clave = puerta.join(",");
    if (vistos.has(clave)) return;
    vistos.add(clave);
    // La puerta no puede caer encima ni al lado de algo importante
    for (const p of puerta) for (const m of imp) if (Math.abs((p % w) - (m % w)) + Math.abs(((p / w) | 0) - ((m / w) | 0)) <= 1) return;
    const tapon = new Set(puerta);
    const d = distancias(w, h, (i) => !tapon.has(i) && pasa(i), inicios);
    const celdas = [];
    for (let i = 0; i < w * h; i++) {
      if (base[i] >= 0 && d[i] < 0 && !tapon.has(i)) {
        celdas.push(i);
        if (celdas.length > max) return;
      }
    }
    if (celdas.length < min || celdas.some((i) => imp.has(i))) return;
    // El bolsillo tiene que tocar la puerta (si no, la puerta cortó otra cosa)
    const toca = celdas.some((i) => puerta.some((p) => Math.abs((p % w) - (i % w)) + Math.abs(((p / w) | 0) - ((i / w) | 0)) === 1));
    if (!toca) return;
    let suma = 0;
    for (const i of celdas) suma += base[i];
    const cx = celdas.reduce((s, i) => s + (i % w), 0) / celdas.length, cy = celdas.reduce((s, i) => s + ((i / w) | 0), 0) / celdas.length;
    const centro = celdas.reduce((m, i) => (Math.hypot((i % w) - cx, ((i / w) | 0) - cy) < Math.hypot((m % w) - cx, ((m / w) | 0) - cy) ? i : m), celdas[0]);
    res.push({ puerta, celdas, tam: celdas.length, dist: Math.round(suma / celdas.length), centro });
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (base[i] < 0 || !tapable(i)) continue;
      // Puerta horizontal: tramo de casillas tapables con pared a izquierda y derecha
      if (!pasa(i - 1)) {
        const p = [];
        for (let k = 0; k < anchoMax && x + k < w - 1 && tapable(i + k); k++) {
          p.push(i + k);
          if (!pasa(i + k + 1)) { probar([...p]); break; }
        }
      }
      // Puerta vertical: con pared arriba y abajo
      if (!pasa(i - w)) {
        const p = [];
        for (let k = 0; k < anchoMax && y + k < h - 1 && tapable(i + k * w); k++) {
          p.push(i + k * w);
          if (!pasa(i + (k + 1) * w)) { probar([...p]); break; }
        }
      }
    }
  }
  // Un mismo bolsillo puede salir con varias puertas: se queda la más estrecha
  const porZona = new Map();
  for (const r of res) {
    const k = r.celdas[0] + ":" + r.tam;
    const o = porZona.get(k);
    if (!o || r.puerta.length < o.puerta.length) porZona.set(k, r);
  }
  return [...porZona.values()].sort((a, b) => b.dist - a.dist);
}
