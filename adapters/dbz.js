// Adaptador de DBZ Survivor (juego dbzsurvivor de la colección, rama apk-coleccion). Sus mapas son temas en
// THEMES (js/draw.js y js/maps.js): colores + funciones opcionales ground(wx, wy) → 0 arena / 1 tierra / 2 pasto,
// pixel(wx, wy, tipo, borde) → [r, g, b], blocked(x, y) y keepProp(p). worldgen arma esas funciones para escenarios
// nuevos: lagos y mesetas que no se pisan, cráteres, manchas de pasto, cuadrícula de calles (ciudad) y un ring en
// el centro (torneo). Al conectar: THEMES[id] = { ...THEMES[base], ...WorldGen.adapters.dbz.tema(semilla, escenario) }.
// Coordenadas en píxeles de mundo, con el inicio en (0, 0).
import { createNoise } from "../src/noise.js";
import { hashSeed } from "../src/rng.js";
import { distancias } from "../src/analisis.js";

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const INICIO_LIBRE = 320; // radio sin obstáculos alrededor del inicio

/**
 * @param semilla
 * @param e  escenario (biomas/dbz/*.json): lagos, mesetas, crateres, pasto (0-1), cuadricula, ring, colores
 * @returns { ground, blocked, agua, meseta, pixelExtra, keepProp, nombre, id, base }
 */
export function tema(semilla, e) {
  const n = createNoise(`${semilla}|dbz`);
  const sn = hashSeed(`${semilla}|dbz`);
  const lagos = e.lagos ?? 0.3, mesetas = e.mesetas ?? 0.3, crateres = e.crateres ?? 0.3, pasto = e.pasto ?? 0.4;
  const CR = 520; // celda de cráteres
  const crater = (wx, wy) => {
    const gx = Math.floor(wx / CR), gy = Math.floor(wy / CR);
    let best = 1e9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const h = hash(gx + i, gy + j, sn);
      if (h > crateres) continue;
      const cx = (gx + i + 0.2 + hash(gx + i, gy + j, sn + 1) * 0.6) * CR, cy = (gy + j + 0.2 + hash(gx + i, gy + j, sn + 2) * 0.6) * CR;
      const r = 60 + hash(gx + i, gy + j, sn + 3) * 90;
      best = Math.min(best, Math.hypot(wx - cx, wy - cy) / r);
    }
    return best; // < 1 dentro del cráter
  };
  const lejos = (wx, wy) => Math.min(1, Math.max(0, (Math.hypot(wx, wy) - INICIO_LIBRE) / 400));
  const agua = (wx, wy) => {
    if (e.ring) { // isla del torneo: agua alrededor de una isla grande con el ring en medio
      const d = Math.hypot(wx, wy) / 1500 + n.fbm(wx / 500, wy / 500) * 0.25;
      if (d > 1) return true;
    }
    return lejos(wx, wy) > 0 && n.fbm(wx / 700 + 31, wy / 700 - 17, { octaves: 3 }) < -0.6 + lagos * 0.5 * lejos(wx, wy);
  };
  const meseta = (wx, wy) => {
    if (e.ring && Math.max(Math.abs(wx), Math.abs(wy)) < 140 && Math.max(Math.abs(wx), Math.abs(wy)) > 110) return false;
    if (e.cuadricula) { // ciudad: manzanas de edificios en ruinas separadas por calles
      const bx = ((wx % 420) + 420) % 420, by = ((wy % 420) + 420) % 420;
      if (bx < 90 || by < 90) return false;
      return lejos(wx, wy) > 0.3 && hash(Math.floor(wx / 420), Math.floor(wy / 420), sn + 9) < mesetas;
    }
    return lejos(wx, wy) > 0.2 && n.fbm(wx / 260 - 50, wy / 260 + 80, { octaves: 3 }) > 0.6 - mesetas * 0.45 * lejos(wx, wy);
  };
  const blocked = (wx, wy) => agua(wx, wy) || meseta(wx, wy);
  const ground = (wx, wy) => {
    if (e.ring && Math.max(Math.abs(wx), Math.abs(wy)) <= 140) return 1; // piedra del ring
    const c = crater(wx, wy);
    if (c < 0.75) return 0;
    if (c < 1) return 1;
    if (e.cuadricula) { const bx = ((wx % 420) + 420) % 420, by = ((wy % 420) + 420) % 420; if (bx < 90 || by < 90) return 1; }
    if (n.fbm(wx / 160 + 77, wy / 160 - 31) > 0.6 - pasto * 0.6) return 2;
    if (n.fbm(wx / 95, wy / 95) > 0.5) return 1;
    return 0;
  };
  const L = e.liquido.map(hex), M = e.meseta.map(hex), luz = hex(e.mesetaLuz), orilla = hex(e.orilla);
  /** Color de lo que no se pisa (agua o meseta), o null para dejar el del tema. */
  const pixelExtra = (wx, wy) => {
    if (agua(wx, wy)) {
      const near = !agua(wx + 10, wy) || !agua(wx - 10, wy) || !agua(wx, wy + 10) || !agua(wx, wy - 10);
      if (near) return orilla;
      return L[(n.simplex(wx / 40, wy / 40) > 0.3 ? 0 : n.simplex(wx / 90, wy / 90) > 0 ? 1 : 2)];
    }
    if (meseta(wx, wy)) {
      if (!meseta(wx, wy - 8)) return luz;               // borde de arriba iluminado
      if (!meseta(wx, wy + 14)) return M[2];             // cara de abajo en sombra
      return M[n.simplex(wx / 30, wy / 30) > 0.2 ? 0 : 1];
    }
    return null;
  };
  const keepProp = (p) => !blocked(p.x, p.y) && !(p.solid && Math.hypot(p.x, p.y) < INICIO_LIBRE);
  return { id: e.id, nombre: e.nombre, base: e.base, ground, blocked, agua, meseta, pixelExtra, keepProp };
}

/** ¿Se llega a casi todo lo que se pisa desde el inicio? (celdas de 32 px en un cuadrado de ±radio) */
export function validar(t, radio = 2400, celda = 32) {
  const w = Math.ceil((radio * 2) / celda), x0 = -radio;
  const pasa = (i) => !t.blocked(x0 + (i % w) * celda + celda / 2, x0 + Math.floor(i / w) * celda + celda / 2);
  const ini = Math.floor(w / 2) * w + Math.floor(w / 2);
  const d = distancias(w, w, pasa, [ini]);
  let libres = 0, alc = 0;
  for (let i = 0; i < w * w; i++) if (pasa(i)) { libres++; if (d[i] >= 0) alc++; }
  return { accesible: +((100 * alc) / libres).toFixed(1), libre: +((100 * libres) / (w * w)).toFixed(1) };
}

function hash(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
