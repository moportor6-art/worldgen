// Adaptador de One Piece Survivor: devuelve una isla en el formato de maps.js
// (polígono caminable como WALK_POLYS y cápsulas { ax, ay, bx, by, r } como MAP_OBSTACLES).
import { createRng } from "../src/rng.js";
import { island } from "../src/shapes.js";
import { poissonDisk } from "../src/place.js";
import { pointInPoly, distToPolyEdge, capsuleHit, polyBounds, polyArea, roundPoly } from "../src/geom.js";
import { checkReachable, firstValid } from "../src/validate.js";

// Mundo del juego: imagen lógica 1408x768 a MAP_SCALE 2, x=0 en el centro, y=0 en el píxel 446.
export const MUNDO = { x0: -1408, x1: 1408, y0: -892, y1: 644 };
const SPAWN = [0, 0];          // ui.js: player.x = 0; player.y = 0
const RADIO_JUGADOR = 14;
const ZONA_SPAWN = 260;        // sin obstáculos alrededor del inicio
const MARGEN_COSTA = 70;       // sin obstáculos pegados al borde

/**
 * Genera una isla jugable.
 * @param semilla  número o texto
 * @param bioma    objeto de biomas/onepiece/*.json
 * @returns { id, semilla, semillaReal, intentos, bioma, enemigosDe, walkPoly, obstaculos, decoracion, colores, stats }
 */
export function generarIsla(semilla, bioma, opciones = {}) {
  const res = firstValid(semilla, (s) => intento(s, bioma, opciones), opciones.maxIntentos ?? 30);
  const { mapa, check } = res;
  return {
    ...mapa,
    id: `gen_${bioma.id}_${String(semilla).replace(/[^\w-]/g, "")}`,
    semilla,
    semillaReal: res.semillaReal,
    intentos: res.intentos,
    stats: { valido: check.ok, motivo: check.motivo, accesible: +(check.ratio * 100).toFixed(1), area: Math.round(check.area) },
  };
}

function intento(semilla, bioma, { escala = 1 } = {}) {
  const rng = createRng(semilla);
  const cy = (MUNDO.y0 + MUNDO.y1) / 2;
  const rx = (MUNDO.x1 - MUNDO.x0) / 2 - 60, ry = (MUNDO.y1 - MUNDO.y0) / 2 - 50;
  const forma = island(`${semilla}|isla`, {
    cx: 0, cy, rx: rx * escala, ry: ry * escala,
    rugosidad: bioma.isla?.rugosidad ?? 0.35,
    detalle: bioma.isla?.detalle ?? 1.6,
    puntos: 96,
    suavizado: 3,
  });
  // El spawn (0,0) está algo por debajo del centro; garantizamos que quede tierra a su alrededor
  const walkPoly = roundPoly(forma);
  const b = polyBounds(walkPoly);

  // Obstáculos
  const rObs = rng.fork("obstaculos");
  const lejosDeTodo = (x, y) =>
    pointInPoly(x, y, walkPoly) && distToPolyEdge(x, y, walkPoly) > MARGEN_COSTA && Math.hypot(x - SPAWN[0], y - SPAWN[1]) > ZONA_SPAWN;
  const puntos = poissonDisk(rObs, b, bioma.separacion ?? 220, lejosDeTodo);
  const obstaculos = [];
  for (const [x, y] of puntos) {
    const t = rObs.weighted(bioma.obstaculos);
    const r = Math.round(rObs.range(t.r[0], t.r[1]));
    const largo = rObs.range(t.largo[0], t.largo[1]);
    const ang = rObs.range(0, Math.PI);
    const dx = (Math.cos(ang) * largo) / 2, dy = (Math.sin(ang) * largo) / 2;
    const c = { ax: +(x - dx).toFixed(1), ay: +(y - dy).toFixed(1), bx: +(x + dx).toFixed(1), by: +(y + dy).toFixed(1), r, tipo: t.tipo, color: t.color };
    // Las cápsulas largas no pueden salirse de la isla ni invadir la zona de inicio
    const extremosOk = [[c.ax, c.ay], [c.bx, c.by]].every(([px, py]) => pointInPoly(px, py, walkPoly) && distToPolyEdge(px, py, walkPoly) > r);
    if (extremosOk && !capsuleHit(c, SPAWN[0], SPAWN[1], ZONA_SPAWN * 0.6)) obstaculos.push(c);
  }

  // Decoración (no bloquea; la usa el pintado del fondo)
  const rDec = rng.fork("decoracion");
  const decoracion = [];
  for (const d of bioma.decoracion || []) {
    const pts = poissonDisk(rDec.fork(d.tipo), b, d.separacion, (x, y) =>
      pointInPoly(x, y, walkPoly) && !obstaculos.some((o) => capsuleHit(o, x, y, 8)));
    for (const [x, y] of pts) decoracion.push({ tipo: d.tipo, color: d.color, x: Math.round(x), y: Math.round(y) });
  }

  const check = checkReachable({
    bounds: b,
    celda: 16,
    spawn: SPAWN,
    walkable: (x, y) => pointInPoly(x, y, walkPoly) && !obstaculos.some((o) => capsuleHit(o, x, y, RADIO_JUGADOR)),
    minRatio: 0.97,
    minArea: polyArea(walkPoly) * 0.5,
  });

  return {
    mapa: { bioma: bioma.id, nombre: bioma.nombre, enemigosDe: bioma.enemigosDe, colores: bioma.colores, walkPoly, obstaculos, decoracion },
    check,
  };
}
