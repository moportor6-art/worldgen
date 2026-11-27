// Adaptador de PokéBonk (Lite): zonas de bloques en el mismo formato que zona(n) de site/paleta.js
// (Pueblo Paleta / Ruta 1 / Ciudad Verde). paleta.js ya sabe buscar un claro en el terreno, aplanarlo y levantar
// los bloques con texturas del Voxel Pack de Kenney; aquí solo se inventa la zona.
//
// Salida: { R, V: [[x, y, z, bloque]], suelo: [[x, z, textura]], cruces: [[x, 0, z, sprite]], vallas: [[x, z, eje]],
//           col: [{ x, z, r, h }], puertas: [{ xp, zp, sur, que }], puntos: [], cubos: [], ini: { x, z }, tipo }
// «bloque» es una clave de T en paleta.js (pared, techoR, tronco, hojas…); al conectar se traduce con T[bloque].
import { createRng } from "../src/rng.js";
import { createNoise } from "../src/noise.js";
import { distancias } from "../src/analisis.js";

const TECHOS = ["techoR", "techoA", "techoV", "techoL"];

function lienzo(R) {
  const V = new Map(), suelo = new Map(), cruces = [], vallas = [], col = [], puertas = [];
  const W = R.x1 - R.x0 + 1, D = R.z1 - R.z0 + 1;
  const ocupado = new Uint8Array(W * D); // 1 = bloque sólido o reservado (para no encimar cosas)
  const oc = (x, z) => (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1 ? 1 : ocupado[(z - R.z0) * W + (x - R.x0)]);
  const marca = (x, z, v = 1) => { if (x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1) ocupado[(z - R.z0) * W + (x - R.x0)] = v; };
  const libreRect = (x0, x1, z0, z1) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (oc(x, z)) return false; return true; };
  const pon = (x, y, z, b) => V.set(`${x},${y},${z}`, b);
  const c = {
    R, V, suelo, cruces, vallas, col, puertas, W, D, oc, marca, libreRect, pon,
    camino(x0, x1, z0, z1, t = "gravel_dirt") { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) { suelo.set(`${x},${z}`, t); if (oc(x, z) === 0) marca(x, z, 2); } },
    arbol(x, z, alto = 4) {
      for (let i = 0; i < alto; i++) pon(x, i, z, "tronco");
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = alto - 1; dy <= alto; dy++) if (dx || dz || dy === alto) pon(x + dx, dy, z + dz, "hojas");
      pon(x, alto + 1, z, "hojas");
      col.push({ x: x + 0.5, z: z + 0.5, r: 0.7, h: alto + 2 });
      marca(x, z);
    },
    poste(x, z, arriba, alto = 1, base = "madera", r = 0.45) {
      for (let y = 0; y < alto; y++) pon(x, y, z, base);
      pon(x, alto, z, arriba);
      col.push({ x: x + 0.5, z: z + 0.5, r, h: alto + 1.2 });
      marca(x, z);
    },
    valla(x0, z0, x1, z1) {
      const dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0), L = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
      for (let i = 0; i <= L; i++) {
        const x = x0 + dx * i, z = z0 + dz * i;
        if (oc(x, z) === 2) continue; // no corta caminos
        vallas.push([x, z, dx !== 0]); col.push({ x: x + 0.5, z: z + 0.5, r: 0.45, h: 1.3 }); marca(x, z);
      }
    },
    // Casa de dos aguas como casa() de paleta.js, con la puerta al sur o al norte
    casa({ x0, z0, w = 7, d = 6, alt = 4, techo = "techoR", pared = "pared", puertaSur = true, chimenea = false, que = "casa" }) {
      const x1 = x0 + w - 1, z1 = z0 + d - 1, zp = puertaSur ? z1 : z0, xp = x0 + Math.floor(w / 2);
      for (let y = 0; y < alt; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
        let b = y === 0 ? "borde" : pared;
        if (y === 2 && (((z === z0 || z === z1) && (x === x0 + 1 || x === x1 - 1)) || ((x === x0 || x === x1) && (z - z0) % 3 === 1))) b = "ventana";
        if (z === zp && x === xp && y < 2) b = "puerta";
        pon(x, y, z, b);
      }
      const nt = Math.ceil(d / 2) + 1;
      for (let i = 0; i < nt; i++) for (let x = x0 - 1; x <= x1 + 1; x++) { pon(x, alt + i, z0 - 1 + i, techo); pon(x, alt + i, z1 + 1 - i, techo); }
      for (let i = 0; i < nt - 1; i++) for (let z = z0 + i; z <= z1 - i; z++) { pon(x0, alt + i, z, pared); pon(x1, alt + i, z, pared); }
      if (chimenea) for (let y = alt; y < alt + nt + 1; y++) pon(x1 - 1, y, z0 + 1, "ladrillo");
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1) col.push({ x: x + 0.5, z: z + 0.5, r: 0.75, h: alt + nt + 1 });
      for (let x = x0 - 1; x <= x1 + 1; x++) for (let z = z0 - 1; z <= z1 + 1; z++) marca(x, z);
      const p = { xp, zp: puertaSur ? z1 + 1 : z0 - 1, sur: puertaSur, que };
      puertas.push(p);
      return p;
    },
    flores(rng, x0, x1, z0, z1, d = 2) {
      const k = rng.int(0, d - 1);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (!c.oc(x, z) && (((x * 3 + z * 5 + k) % d) + d) % d === 0) cruces.push([x, 0, z, rng.chance(0.3) ? "mushroom_red" : "grass2"]);
    },
    hierba(rng, x0, x1, z0, z1, p = 0.85) {
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (!c.oc(x, z) && rng.chance(p)) cruces.push([x, 0, z, rng.chance(0.5) ? "grass3" : "grass4"]);
    },
  };
  return c;
}

/** Revisa que todas las puertas se alcancen caminando desde el inicio (colisiones de 1 casilla). */
function validar(c, ini) {
  const { R, W, D } = c;
  const bloq = new Uint8Array(W * D);
  for (const k of c.col) {
    const x = Math.floor(k.x), z = Math.floor(k.z);
    if (x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1) bloq[(z - R.z0) * W + (x - R.x0)] = 1;
  }
  for (const [k, t] of c.suelo) if (t === "water") { const [x, z] = k.split(",").map(Number); bloq[(z - R.z0) * W + (x - R.x0)] = 1; }
  const idx = (x, z) => (z - R.z0) * W + (x - R.x0);
  const d = distancias(W, D, (i) => !bloq[i], [idx(ini.x, ini.z)]);
  const sinAcceso = c.puertas.filter((p) => d[idx(p.xp, p.zp)] < 0).length;
  let libres = 0, alcanzadas = 0;
  for (let i = 0; i < W * D; i++) if (!bloq[i]) { libres++; if (d[i] >= 0) alcanzadas++; }
  return { ok: sinAcceso === 0 && alcanzadas / libres > 0.9, sinAcceso, accesible: +((100 * alcanzadas) / libres).toFixed(1) };
}

function salida(c, ini, tipo, extra = {}) {
  const v = validar(c, ini);
  return {
    tipo, R: c.R, ini,
    V: [...c.V].map(([k, b]) => [...k.split(",").map(Number), b]),
    suelo: [...c.suelo].map(([k, t]) => [...k.split(",").map(Number), t]),
    cruces: c.cruces, vallas: c.vallas, col: c.col, puertas: c.puertas, puntos: [], cubos: [],
    stats: { valido: v.ok, accesible: v.accesible, puertasSinAcceso: v.sinAcceso, bloques: c.V.size, casas: c.puertas.length },
    ...extra,
  };
}

/** Pueblo: calle principal norte-sur, una o dos transversales, casas a los lados con la puerta a la calle. */
export function pueblo(semilla, { ancho = 56, largo = 64, casas = 6, estanque = true } = {}) {
  const rng = createRng(`${semilla}|pueblo`);
  const R = { x0: -ancho / 2, x1: ancho / 2, z0: -largo / 2, z1: largo / 2 };
  const c = lienzo(R);
  // Calles
  c.camino(-1, 1, R.z0, R.z1 - 10);
  const cruces = rng.shuffle([-14, -2, 10]).slice(0, rng.int(1, 2));
  for (const z of cruces) c.camino(R.x0 + 6, R.x1 - 6, z - 1, z + 1);
  // Estanque al sur
  if (estanque) {
    for (let x = R.x0 + 4; x <= R.x1 - 4; x++) for (let z = R.z1 - 8; z <= R.z1 - 1; z++) {
      c.suelo.set(`${x},${z}`, z === R.z1 - 8 ? "sand" : "water");
      c.marca(x, z);
    }
    for (let z = R.z1 - 10; z <= R.z1 - 4; z++) for (let x = -1; x <= 1; x++) { c.suelo.set(`${x},${z}`, "wood"); c.marca(x, z, 2); }
  }
  // Árboles en el borde (salvo donde entra la calle)
  for (let x = R.x0 + 1; x <= R.x1 - 1; x += 3) if (Math.abs(x) > 4) c.arbol(x, R.z0 + 2, rng.int(3, 5));
  for (let z = R.z0 + 5; z <= R.z1 - (estanque ? 11 : 3); z += 3) { c.arbol(R.x0 + 1, z, rng.int(3, 5)); c.arbol(R.x1 - 1, z, rng.int(3, 5)); }
  // Casas: se prueban sitios a los lados de las calles
  const ztodas = [...cruces];
  let puestas = 0;
  for (let intento = 0; intento < 400 && puestas < casas; intento++) {
    const w = rng.pick([7, 7, 9, 11]), d = rng.pick([6, 6, 8]);
    const zc = rng.pick(ztodas), sur = rng.chance(0.5); // casa al norte de la calle (puerta al sur) o al sur (puerta al norte)
    const x0 = rng.int(R.x0 + 4, R.x1 - 4 - w);
    const z0 = sur ? zc - 2 - d - rng.int(1, 3) : zc + 2 + rng.int(1, 3);
    if (Math.abs(x0 + w / 2) < w / 2 + 3) continue; // deja libre la calle principal
    if (!c.libreRect(x0 - 2, x0 + w + 1, z0 - 2, z0 + d + 1)) continue;
    const p = c.casa({ x0, z0, w, d, alt: w >= 11 ? 5 : 4, techo: rng.pick(TECHOS), pared: rng.chance(0.25) ? "blanco" : "pared", puertaSur: sur, chimenea: rng.chance(0.5), que: `casa-${puestas + 1}` });
    // Sendero de la puerta a la calle, buzón y cartel
    c.camino(p.xp, p.xp, Math.min(p.zp, zc), Math.max(p.zp, zc));
    const dz = sur ? 1 : -1;
    if (!c.oc(p.xp - 2, p.zp)) c.poste(p.xp - 2, p.zp, "buzon", 1, "madera", 0.4);
    if (!c.oc(p.xp + 2, p.zp)) c.poste(p.xp + 2, p.zp, "cartel");
    c.flores(rng, x0, x0 + w - 1, p.zp + dz, p.zp + dz, 3);
    puestas++;
  }
  // Faroles en la calle principal y algún jardín vallado
  for (let z = R.z0 + 8; z <= R.z1 - 12; z += 9) for (const x of [-3, 3]) if (!c.oc(x, z)) c.poste(x, z, "luz", 3, "piedra", 0.4);
  for (let k = 0; k < 2; k++) {
    const x0 = rng.int(R.x0 + 4, R.x1 - 14), z0 = rng.int(R.z0 + 6, R.z1 - 20);
    if (Math.abs(x0 + 5) < 9 || !c.libreRect(x0, x0 + 9, z0, z0 + 7)) continue;
    c.valla(x0, z0, x0 + 9, z0); c.valla(x0, z0 + 7, x0 + 9, z0 + 7); c.valla(x0, z0 + 1, x0, z0 + 6); c.valla(x0 + 9, z0 + 1, x0 + 9, z0 + 2); c.valla(x0 + 9, z0 + 5, x0 + 9, z0 + 6);
    c.flores(rng, x0 + 1, x0 + 8, z0 + 1, z0 + 6, 2);
  }
  // Se empieza al sur de la calle principal, mirando al pueblo (la cámara mira al norte)
  return salida(c, { x: 0, z: R.z1 - (estanque ? 13 : 4) }, "pueblo");
}

/** Ruta: camino que serpentea de sur a norte, árboles a los lados, hierba alta, bordillos con hueco y carteles. */
export function ruta(semilla, { ancho = 36, largo = 90 } = {}) {
  const rng = createRng(`${semilla}|ruta`);
  const noise = createNoise(`${semilla}|ruta`);
  const R = { x0: -ancho / 2, x1: ancho / 2, z0: -largo / 2, z1: largo / 2 };
  const c = lienzo(R);
  const centro = (z) => Math.round(noise.fbm(0.3, z * 0.035, { octaves: 2 }) * (ancho / 2 - 8));
  for (let z = R.z0; z <= R.z1; z++) { const x = centro(z); c.camino(x - 1, x + 1, z, z); }
  // Bordillos: una fila de bloques que se salta de un lado (como en la Ruta 1), con hueco junto al camino
  for (let z = R.z0 + 14; z <= R.z1 - 14; z += rng.int(16, 24)) {
    const xc = centro(z);
    for (let x = R.x0 + 2; x <= R.x1 - 2; x++) {
      if (Math.abs(x - xc) <= 3 || c.oc(x, z)) continue;
      c.pon(x, 0, z, "bordillo"); c.col.push({ x: x + 0.5, z: z + 0.5, r: 0.5, h: 1 }); c.marca(x, z);
    }
  }
  // Hierba alta en manchas de ruido, lejos del camino
  for (let x = R.x0 + 2; x <= R.x1 - 2; x++) for (let z = R.z0 + 2; z <= R.z1 - 2; z++) {
    if (Math.abs(x - centro(z)) > 3 && noise.fbm(x * 0.12 + 40, z * 0.12, { octaves: 2 }) > 0.25 && !c.oc(x, z)) c.cruces.push([x, 0, z, rng.chance(0.5) ? "grass3" : "grass4"]);
  }
  // Árboles en los bordes y alguno suelto
  for (let z = R.z0; z <= R.z1; z += 3) { c.arbol(R.x0 + 1, z, rng.int(3, 5)); c.arbol(R.x1 - 1, z, rng.int(3, 5)); }
  for (let k = 0; k < Math.round(largo / 10); k++) {
    const x = rng.int(R.x0 + 4, R.x1 - 4), z = rng.int(R.z0 + 6, R.z1 - 6);
    if (Math.abs(x - centro(z)) > 4 && c.libreRect(x - 1, x + 1, z - 1, z + 1)) c.arbol(x, z, rng.int(3, 5));
  }
  // Carteles a la entrada y a la salida
  c.poste(centro(R.z0 + 4) + 3, R.z0 + 4, "cartel");
  c.poste(centro(R.z1 - 4) - 3, R.z1 - 4, "cartel");
  return salida(c, { x: centro(R.z0 + 2), z: R.z0 + 2 }, "ruta");
}
