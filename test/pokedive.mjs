// Prueba con el generador real de PokéDive (opcional): POKEDIVE_TOWNART=/ruta/townArt-xxxx.js node test/pokedive.mjs
import assert from "node:assert/strict";
import { adapters, core } from "../src/index.js";
const ruta = process.env.POKEDIVE_TOWNART;
if (!ruta) { console.log("sin POKEDIVE_TOWNART: se salta"); process.exit(0); }
const M = await import(ruta);
const P = adapters.pokedive;
const RUTAS = ["forest", "desert", "swamp", "ruins", "lava", "shroom", "ice", "storm", "sea"];
let total = 0, con = 0, secretas = 0, t0 = Date.now(), peor = 0;
for (const route of RUTAS) {
  for (let seed = 1; seed <= 60; seed++) {
    const floor = 2 + (seed % 22);
    if (floor % 5 === 0) continue;
    const L = M.$a({ route, floor, seed, mode: "normal", roster: "" });
    total++;
    for (const abre of [{ fuego: true }, {}]) {
      const t1 = Date.now();
      const s = P.planearSala(L, seed, { abre });
      peor = Math.max(peor, Date.now() - t1);
      if (!s) continue;
      if (abre.fuego) { con++; if (s.tipo === "secreta") secretas++; }
      // Aplicar y comprobar
      const tiles = L.tiles.map((r) => r.slice());
      for (const [i, t] of s.mods) tiles[(i / L.width) | 0][i % L.width] = t;
      const w = L.width, pasa = (i) => !P.solida(tiles[(i / w) | 0][i % w]);
      const ini = L.spawns.map((p) => Math.floor(p.y / 16) * w + Math.floor(p.x / 16));
      const d = core.analisis.distancias(w, L.height, pasa, ini);
      const c = (p) => Math.floor(p.y / 16) * w + Math.floor(p.x / 16);
      assert.ok(d[c(L.stairs)] >= 0, `${route}/${seed}: escalera aislada`);
      assert.ok(d[c(L.rescue)] >= 0, `${route}/${seed}: rescate aislado`);
      for (const k of s.cofres) {
        const i = c(k);
        assert.ok(s.celdas.includes(i), `${route}/${seed}: cofre fuera de la sala`);
        assert.ok(s.tipo === "secreta" ? d[i] < 0 : d[i] >= 0, `${route}/${seed}: el sello no aísla (${s.tipo})`);
      }
    }
  }
}
console.log(`pisos ${total} · con sala ${con} (${Math.round((100 * con) / total)} %) · secretas ${secretas} · peor ${peor} ms · total ${Date.now() - t0} ms`);
console.log("✓ PokéDive: las salas nunca aíslan escalera ni rescate y el sello cierra la sala");
