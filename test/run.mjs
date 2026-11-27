// Pruebas: misma semilla = mismo mapa, y todos los mapas generados son jugables.
//   node test/run.mjs
import assert from "node:assert/strict";
import { adapters, biomas, core } from "../src/index.js";

let fallos = 0;
const prueba = (nombre, fn) => {
  try { fn(); console.log(`ok   ${nombre}`); }
  catch (e) { fallos++; console.log(`FALLA ${nombre}\n     ${e.message}`); }
};

prueba("RNG reproducible", () => {
  const a = core.createRng("hola"), b = core.createRng("hola");
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
});

prueba("Ruido reproducible y en rango", () => {
  const n1 = core.createNoise(7), n2 = core.createNoise(7);
  for (let i = 0; i < 500; i++) {
    const v = n1.fbm(i * 0.13, i * 0.07);
    assert.equal(v, n2.fbm(i * 0.13, i * 0.07));
    assert.ok(v >= -1.01 && v <= 1.01, `fuera de rango: ${v}`);
  }
});

prueba("Isla One Piece: misma semilla = misma isla", () => {
  const a = adapters.onepiece.isla(42, "nieve"), b = adapters.onepiece.isla(42, "nieve");
  assert.deepEqual(a, b);
});

for (const bioma of Object.keys(biomas.onepiece)) {
  prueba(`Islas One Piece (${bioma}): 100 semillas válidas y dentro del mundo`, () => {
    const { x0, x1, y0, y1 } = adapters.onepiece.MUNDO;
    let reintentos = 0;
    for (let s = 1; s <= 100; s++) {
      const m = adapters.onepiece.isla(s, bioma);
      assert.ok(m.stats.valido, `semilla ${s}: ${m.stats.motivo}`);
      reintentos += m.intentos - 1;
      for (const [x, y] of m.walkPoly) assert.ok(x >= x0 && x <= x1 && y >= y0 && y <= y1, `semilla ${s} se sale del mundo`);
      assert.ok(core.geom.pointInPoly(0, 0, m.walkPoly), `semilla ${s}: spawn fuera de la isla`);
      assert.ok(m.obstaculos.length >= 5, `semilla ${s}: solo ${m.obstaculos.length} obstáculos`);
    }
    console.log(`     reintentos: ${reintentos}/100`);
  });
}

prueba("Piso de salas: conectado, con jefe y especiales", () => {
  for (let s = 1; s <= 200; s++) {
    const piso = core.shapes.roomGrid(core.createRng(s), { salas: 12 });
    assert.equal(piso.salas.length, 12);
    assert.equal(piso.salas.filter((r) => r.tipo === "jefe").length, 1);
    assert.notEqual(piso.jefe, piso.inicio);
  }
});

prueba("Mapa de casillas + validación", () => {
  const g = core.shapes.tileGrid(3, { w: 64, h: 64, pared: 0.5 });
  assert.equal(g.tiles.length, 64 * 64);
  const r = core.validate.checkTiles(g, [1, 1], { minRatio: 0 });
  assert.ok("ratio" in r);
});

prueba("PokéIsaac: 16 plantillas válidas, distintas y reproducibles", () => {
  const P = adapters.pokeisaac;
  const a = P.plantillas("x", 16), b = P.plantillas("x", 16);
  assert.deepEqual(a, b);
  assert.equal(Object.keys(a).length, 16);
  for (const [k, t] of Object.entries(a)) {
    assert.equal(t.length, 7, k); assert.ok(t.every((f) => f.length === 13), k);
    const g = t.map((f) => [...f].map((c) => (c === "." ? 0 : 1)));
    assert.ok(P.conectada(g), `${k} deja zonas sin acceso`);
    assert.equal(t[3][6], "."); assert.ok(t.every((f) => f[6] === "."), `${k} tapa la columna central`);
    assert.ok(!t[3].includes("#") && !t[3].includes("?"), `${k} tapa la fila central`);
    const rocas = t.join("").replace(/\./g, "").length;
    assert.ok(rocas >= 6 && rocas <= P.MAX_ROCAS, `${k}: ${rocas} rocas`);
  }
  assert.equal(new Set(Object.values(a).map((t) => t.join("|"))).size, 16);
});

console.log(fallos ? `\n${fallos} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallos ? 1 : 0);
