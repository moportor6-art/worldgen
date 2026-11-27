# worldgen

Generador de mapas para los ports: un núcleo común, un adaptador por juego y una vista previa para elegir semillas.

**Versión actual: 0.5** — los 7 ports tienen su pieza del generador.

| Port | Pieza | ¿Conectada al juego? |
| --- | --- | --- |
| One Piece | `onepiece.isla` (islas, 4 biomas) | Sí (0.5) |
| PokéDive | `pokedive.planearSala` (salas secretas y de guardián) | Sí (0.18) |
| PokéIsaac | `pokeisaac.plantillas` (salas nuevas) | Sí (0.7) |
| PokéBonk Lite | `pokebonk.pueblo` / `pokebonk.ruta` (zonas de bloques como paleta.js) | Todavía no |
| Pokesurvivor | `pokesurvivor.estructuras` + 4 biomas | Todavía no |
| DBZ Survivor | `dbz.tema` + 4 escenarios | Todavía no |
| Overlord | `overlord.expedicion` (mapas de ruta en JSON) | Todavía no |

## Cómo se usa en un port

Copia `dist/worldgen.js` al juego y cárgalo antes que los scripts del juego (o importa `dist/worldgen.mjs` si el port se compila con esbuild, como PokéDive):

```html
<script src="worldgen.js"></script>
```

```js
const isla = WorldGen.adapters.onepiece.isla(1234, "nieve");
// isla.walkPoly   → polígono caminable (mismo formato que WALK_POLYS)
// isla.obstaculos → cápsulas { ax, ay, bx, by, r } (mismo formato que MAP_OBSTACLES)
// isla.decoracion → puntos que no bloquean, para pintar el fondo
// isla.stats      → { valido, accesible (%), area }
```

La misma semilla siempre da el mismo mapa, en Android, en Windows y en la vista previa.

## Estructura

| Carpeta | Qué hay |
| --- | --- |
| `src/` | Núcleo: `rng` (semillas), `noise` (simplex + fbm), `geom`, `shapes` (islas, casillas, salas), `place` (Poisson disk), `validate` (relleno por inundación), `analisis` (distancias y bolsillos en mapas de casillas) |
| `adapters/` | Un archivo por juego que traduce al formato del port |
| `biomas/<juego>/` | Biomas en JSON: colores, forma, obstáculos, decoración y de qué mapa salen los enemigos |
| `tools/preview.mjs` | Hoja PNG con muchas semillas |
| `tools/preview-pokedive.mjs` | Pisos reales de PokéDive (con su generador) y la sala que planea worldgen |
| `tools/preview-pokebonk.mjs`, `preview-pokesurvivor.mjs`, `preview-dbz.mjs`, `preview-overlord.mjs` | Vistas desde arriba de cada adaptador |
| `test/run.mjs` | Comprueba que todo es reproducible y jugable |
| `dist/worldgen.js` | Archivo listo para los juegos (`window.WorldGen`) |

## Comandos

```sh
npm install
npm test                       # 400 islas + salas + casillas (+ 441 pisos de PokéDive si se da POKEDIVE_TOWNART)
npm run build                  # genera dist/worldgen.js
npm run preview -- --bioma nieve --semilla 100 --n 12
```

En la hoja, cada recuadro muestra `semilla  % accesible  nº de obstáculos`, la cruz roja es el punto de inicio y un borde rojo marca un mapa que no pasó la validación.

## Crear un bioma nuevo

Copia un JSON de `biomas/onepiece/`, cambia colores, `isla.rugosidad` (0.2 = costa lisa, 0.5 = muy recortada), `separacion` (más alto = menos obstáculos) y la lista de `obstaculos` y `decoracion`. Añádelo en `src/index.js` y genera una vista previa.

## PokéDive

El piso lo genera el juego con su semilla y el cliente lo repite igual, así que worldgen no crea pisos: busca
«bolsillos» (rincones que quedan aislados al tapar una entrada de 1-3 casillas) y planea una sala con lo que el
servidor puede cambiar y el cliente ya dibuja: Hierba alta (3), Roca grande (7) y Matorral (8).

```js
const sala = WorldGen.adapters.pokedive.planearSala(layout, semilla, { abre: { fuego: true, golpeRoca: false } });
// sala.mods → [[casilla, tipo]] para state.mods · sala.cofres → [{x,y}] · sala.tipo → "secreta" | "guardian"
```

## PokéIsaac

El juego arma cada sala desde una plantilla de 13×7 (`Room.TEMPLATES`, `#` roca, `?` roca al 50 %) elegida con pesos
(`Room.LAYOUTS_V10`). worldgen crea plantillas nuevas que cumplen sus reglas (cruz central libre, todo conectado
contando `?` como roca, 6-12 rocas, distintas de las del juego aunque se volteen):

```js
const nuevas = WorldGen.adapters.pokeisaac.plantillas("pokeisaac-1", 16, Room.TEMPLATES);
```

## PokéBonk Lite

Zonas de bloques con el formato de `zona(n)` en `site/paleta.js` (V, suelo, cruces, vallas, col, puertas): `pueblo` (calles, casas con la puerta a la calle, buzones, carteles, faroles, jardines vallados y estanque) y `ruta` (camino serpenteante, hierba alta, bordillos con hueco, árboles). Los bloques usan las claves de `T` de paleta.js; paleta.js ya busca un claro, aplana y levanta.

## Pokesurvivor

Biomas nuevos con el esquema de `NORMAL` en `tileworld.gd` (Playa Coral, Pantano Niebla, Ruinas del Desierto, Tundra Helada) y `estructuras`: ruinas, lagos con isla, arenas de jefe y laberintos, como parches de casillas (0 suelo, 1 pared, 2 líquido) repartidos alrededor del inicio. Sirven igual para la web y para Godot.

## DBZ Survivor

`dbz.tema(semilla, escenario)` arma `ground`, `blocked`, `keepProp` y los colores de agua y mesetas para un tema nuevo de `THEMES` (js/draw.js): Namek de los lagos, Tierra baldía, Ciudad destruida (manzanas y calles) e Isla del Torneo (ring en el centro).

## Pokémon Overlord

`overlord.expedicion(semilla, { tipo: "bosque" | "costa" | "cueva" })` da un mapa de ruta en texto (pasto, camino, hierba alta, árboles, agua, rocas) con entrada, salida, entrenadores junto al camino y objetos en los rincones, para un modo Expedición que lo pinte con las casillas del juego (48 px).

## Versiones

- **0.5** · Adaptadores de PokéBonk (pueblo y ruta de bloques), Pokesurvivor (biomas y estructuras), DBZ (escenarios) y Overlord (expediciones), con sus vistas previas y pruebas. Aún sin conectar a esos juegos.
- **0.4** · Adaptador de PokéIsaac: biblioteca de plantillas de sala (espejo, manchas de ruido, pasillos, columnas, anillos). Primera versión usada en PokéIsaac 0.7.
- **0.3** · `analisis` (distancias y bolsillos), adaptador de PokéDive (`analizarPiso`, `planearSala`), vista previa de pisos reales y `dist/worldgen.mjs` para ports con esbuild. Primera versión usada en PokéDive 0.18.
- **0.2** · Costa de las islas de One Piece más suave (96 puntos, 3 pasadas de suavizado). Primera versión usada en el juego (port 0.5, «Isla desconocida»).
- **0.1** · Núcleo común, adaptador de One Piece con 4 biomas (desierto, nieve, bosque, ciudad), piso de salas y mapa de casillas en el núcleo, vista previa y pruebas.
