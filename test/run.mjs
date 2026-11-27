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

prueba("PokéBonk: pueblos y rutas jugables (todas las puertas con acceso)", () => {
  for (let s = 1; s <= 30; s++) {
    for (const tipo of ["pueblo", "ruta"]) {
      const z = adapters.pokebonk[tipo](s);
      assert.ok(z.stats.valido, `${tipo} ${s}: ${JSON.stringify(z.stats)}`);
      assert.deepEqual(z, adapters.pokebonk[tipo](s));
    }
    assert.ok(adapters.pokebonk.pueblo(s).stats.casas >= 3, `pueblo ${s} con pocas casas`);
  }
});

prueba("Pokesurvivor: estructuras abiertas, fuera del claro inicial y sin encimarse", () => {
  for (let s = 1; s <= 30; s++) {
    const e = adapters.pokesurvivor.estructuras(s);
    assert.ok(e.length >= 8, `semilla ${s}: ${e.length}`);
    for (const a of e) {
      assert.ok(Math.hypot(a.tx + a.w / 2, a.ty + a.h / 2) > 12, `semilla ${s}: ${a.tipo} tapa el inicio`);
      for (const b of e) if (a !== b) assert.ok(a.tx >= b.tx + b.w || b.tx >= a.tx + a.w || a.ty >= b.ty + b.h || b.ty >= a.ty + a.h, `semilla ${s}: se enciman`);
    }
  }
});

prueba("DBZ: escenarios con casi todo accesible y el inicio libre", () => {
  for (const [k, e] of Object.entries(biomas.dbz)) for (const s of [1, 2, 3]) {
    const t = adapters.dbz.tema(s, e);
    assert.ok(!t.blocked(0, 0), `${k} ${s}: inicio bloqueado`);
    const v = adapters.dbz.validar(t, 1600);
    assert.ok(v.accesible > 95, `${k} ${s}: ${JSON.stringify(v)}`);
  }
});

prueba("Overlord: expediciones con salida alcanzable, entrenadores y objetos", () => {
  for (const tipo of ["bosque", "costa", "cueva"]) for (let s = 1; s <= 40; s++) {
    const m = adapters.overlord.expedicion(s, { tipo });
    assert.ok(m.stats.valido, `${tipo} ${s}`);
    assert.ok(m.entrenadores.length >= 2 && m.objetos.length >= 2, `${tipo} ${s}: ${m.entrenadores.length} entrenadores, ${m.objetos.length} objetos`);
    assert.ok(m.filas.every((f) => f.length === m.ancho) && m.filas.length === m.alto);
  }
});

console.log(fallos ? `\n${fallos} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallos ? 1 : 0);
