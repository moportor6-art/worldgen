// worldgen: núcleo común + adaptadores de cada port.
// En los juegos se usa el archivo dist/worldgen.js, que deja todo en window.WorldGen.
import { createRng, hashSeed } from "./rng.js";
import { createNoise } from "./noise.js";
import * as geom from "./geom.js";
import * as shapes from "./shapes.js";
import { poissonDisk } from "./place.js";
import * as validate from "./validate.js";
import * as analisis from "./analisis.js";
import * as onepiece from "../adapters/onepiece.js";
import * as pokedive from "../adapters/pokedive.js";
import * as pokeisaac from "../adapters/pokeisaac.js";
import * as pokebonk from "../adapters/pokebonk.js";
import * as pokesurvivor from "../adapters/pokesurvivor.js";
import * as dbz from "../adapters/dbz.js";
import * as overlord from "../adapters/overlord.js";

import desierto from "../biomas/onepiece/desierto.json" with { type: "json" };
import nieve from "../biomas/onepiece/nieve.json" with { type: "json" };
import bosque from "../biomas/onepiece/bosque.json" with { type: "json" };
import ciudad from "../biomas/onepiece/ciudad.json" with { type: "json" };
import psPlaya from "../biomas/pokesurvivor/playa.json" with { type: "json" };
import psPantano from "../biomas/pokesurvivor/pantano.json" with { type: "json" };
import psDesierto from "../biomas/pokesurvivor/desierto.json" with { type: "json" };
import psTundra from "../biomas/pokesurvivor/tundra.json" with { type: "json" };
import dbzNamek from "../biomas/dbz/namek.json" with { type: "json" };
import dbzBaldia from "../biomas/dbz/baldia.json" with { type: "json" };
import dbzCiudad from "../biomas/dbz/ciudad.json" with { type: "json" };
import dbzTorneo from "../biomas/dbz/torneo.json" with { type: "json" };

export const version = "0.5";

export const core = { createRng, hashSeed, createNoise, geom, shapes, poissonDisk, validate, analisis };

export const biomas = {
  onepiece: { desierto, nieve, bosque, ciudad },
  pokesurvivor: { playa: psPlaya, pantano: psPantano, desierto: psDesierto, tundra: psTundra },
  dbz: { namek: dbzNamek, baldia: dbzBaldia, ciudad: dbzCiudad, torneo: dbzTorneo },
};

export const adapters = {
  onepiece: {
    ...onepiece,
    /** Atajo: generarIsla(semilla, "nieve") */
    isla: (semilla, bioma = "desierto", opciones) =>
      onepiece.generarIsla(semilla, typeof bioma === "string" ? biomas.onepiece[bioma] : bioma, opciones),
  },
  pokedive,
  pokeisaac,
  pokebonk,
  pokesurvivor,
  dbz,
  overlord,
};
