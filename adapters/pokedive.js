// Adaptador de PokéDive. El piso lo genera el propio juego (townArt: $a / ju) y lo repite el cliente con la misma
// semilla, así que aquí no se crean pisos: se planea una capa encima, hecha solo con lo que el servidor puede
// cambiar y el cliente ya dibuja (state.mods): Hierba alta (3), Roca grande (7) y Matorral (8).
import { createRng } from "../src/rng.js";
import { distancias, buscarBolsillos } from "../src/analisis.js";

/** Casillas del juego (enum fi de townArt). */
export const T = {
  Floor: 0, Wall: 1, Water: 2, Grass: 3, Rock: 4, Lava: 5, Deep: 6, Boulder: 7, Thicket: 8, Quicksand: 9,
  CurrentE: 10, CurrentW: 11, CurrentS: 12, CurrentN: 13, Fire: 14, Ice: 15,
};
/** Igual que Ys(t) del juego (sin volar): lo que no se puede pisar. */
export const solida = (t) => t === T.Wall || t === T.Rock || t === T.Lava || t === T.Deep || t === T.Boulder || t === T.Thicket;

const TS = 16;
const casilla = (L, p) => Math.floor(p.y / TS) * L.width + Math.floor(p.x / TS);
const centroPx = (L, i) => ({ x: (i % L.width) * TS + TS / 2, y: Math.floor(i / L.width) * TS + TS / 2 });

/** Datos básicos de un piso: tamaño, forma, casillas caminables y distancia de la salida a la escalera. */
export function analizarPiso(L) {
  const w = L.width, h = L.height, tile = (i) => L.tiles[(i / w) | 0][i % w];
  const pasa = (i) => !solida(tile(i));
  const d = distancias(w, h, pasa, L.spawns.map((s) => casilla(L, s)));
  let caminables = 0, alcanzables = 0;
  for (let i = 0; i < w * h; i++) if (pasa(i)) { caminables++; if (d[i] >= 0) alcanzables++; }
  return {
    forma: L.shape, ancho: w, alto: h, caminables, alcanzables,
    hastaEscalera: d[casilla(L, L.stairs)], hastaRescate: d[casilla(L, L.rescue)],
    cofres: (L.chests || []).length, jefe: !!L.boss,
  };
}

/**
 * Planea una sala especial en un piso ya generado.
 * @param L        layout del juego ($a)
 * @param semilla  para que el mismo piso dé la misma sala
 * @param o.abre   qué puede abrir el grupo: { fuego: bool, golpeRoca: bool }
 * @param o.ocupado  puntos {x,y} en px que no pueden quedar dentro (tienda, cofres sellados…)
 * @param o.distMin  distancia mínima (en casillas) entre la salida y la sala
 * @returns null o { tipo: "secreta"|"guardian", mods: [[i, t]], cofres: [{x,y}], guardia: {x,y}|null, puerta: [i], celdas: [i], aviso }
 */
export function planearSala(L, semilla, { abre = {}, ocupado = [], distMin = 12 } = {}) {
  if (L.boss || L.arena) return null;
  const rng = createRng(`${semilla}|sala`);
  const w = L.width, h = L.height, tile = (i) => L.tiles[(i / w) | 0][i % w];
  const pasa = (i) => !solida(tile(i));
  const tapable = (i) => tile(i) === T.Floor || tile(i) === T.Grass;
  const inicios = L.spawns.map((s) => casilla(L, s));
  const importantes = [L.stairs, L.rescue, ...L.spawns, ...ocupado, L.camp?.bag, L.camp?.rope, L.landmark]
    .filter(Boolean).map((p) => casilla(L, p));
  const bolsillos = buscarBolsillos({ w, h, pasa, tapable, inicios, importantes, min: 10, max: 70, anchoMax: 3 });
  // Que no quede pegado a la salida
  const buenos = bolsillos.filter((b) => b.dist >= distMin);
  if (!buenos.length) return null;
  const b = buenos[Math.min(buenos.length - 1, rng.int(0, Math.min(2, buenos.length - 1)))];

  // Con qué se tapa: lo que el grupo pueda abrir; si no puede nada, sala abierta con guardián
  const material = abre.fuego && abre.golpeRoca ? rng.pick([T.Thicket, T.Boulder]) : abre.fuego ? T.Thicket : abre.golpeRoca ? T.Boulder : null;
  const mods = material === null ? [] : b.puerta.map((i) => [i, material]);

  // Cofres: dentro, lo más lejos posible de la puerta y separados entre sí
  const dPuerta = distancias(w, h, (i) => pasa(i) && (b.celdas.includes(i) || b.puerta.includes(i)), b.puerta);
  const libres = b.celdas.filter((i) => tile(i) === T.Floor || tile(i) === T.Grass).sort((x, y) => dPuerta[y] - dPuerta[x]);
  const n = b.tam >= 30 ? 3 : 2;
  const cofres = [];
  for (const i of libres) {
    if (cofres.length >= n) break;
    if (cofres.every((c) => Math.abs((c % w) - (i % w)) + Math.abs(((c / w) | 0) - ((i / w) | 0)) >= 3)) cofres.push(i);
  }
  if (!cofres.length) return null;

  // Hierba alta alrededor de los cofres (adorno y escondite), sin tapar nada
  for (const c of cofres) {
    for (const j of [c - 1, c + 1, c - w, c + w]) {
      if (b.celdas.includes(j) && tile(j) === T.Floor && !cofres.includes(j) && rng.chance(0.6)) mods.push([j, T.Grass]);
    }
  }
  const tipo = material === null ? "guardian" : "secreta";
  const guardia = tipo === "guardian" ? centroPx(L, b.centro) : null;
  const aviso = tipo === "secreta"
    ? material === T.Thicket
      ? { es: "Hay algo tras unos matorrales…", en: "Something hides behind the thickets…", sub: { es: "Un ataque de Fuego los quema", en: "A Fire attack burns them" } }
      : { es: "Hay algo tras unas rocas…", en: "Something hides behind the boulders…", sub: { es: "Golpe Roca las rompe", en: "Rock Smash breaks them" } }
    : { es: "Un alfa guarda un tesoro en este piso", en: "An alpha guards a treasure on this floor", sub: { es: "Véncelo para llevarte sus cofres", en: "Beat it to claim its chests" } };
  return { tipo, mods, cofres: cofres.map((i) => centroPx(L, i)), guardia, puerta: b.puerta, celdas: b.celdas, aviso };
}
