# worldgen

Generador de mapas para los ports: un núcleo común, un adaptador por juego y una vista previa para elegir semillas.

**Versión actual: 0.2** (núcleo + adaptador de One Piece, ya jugable en el port)

## Cómo se usa en un port

Copia `dist/worldgen.js` al juego y cárgalo antes que los scripts del juego:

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
| `src/` | Núcleo: `rng` (semillas), `noise` (simplex + fbm), `geom`, `shapes` (islas, casillas, salas), `place` (Poisson disk), `validate` (relleno por inundación) |
| `adapters/` | Un archivo por juego que traduce al formato del port |
| `biomas/<juego>/` | Biomas en JSON: colores, forma, obstáculos, decoración y de qué mapa salen los enemigos |
| `tools/preview.mjs` | Hoja PNG con muchas semillas |
| `test/run.mjs` | Comprueba que todo es reproducible y jugable |
| `dist/worldgen.js` | Archivo listo para los juegos (`window.WorldGen`) |

## Comandos

```sh
npm install
npm test                       # 400 islas + salas + casillas
npm run build                  # genera dist/worldgen.js
npm run preview -- --bioma nieve --semilla 100 --n 12
```

En la hoja, cada recuadro muestra `semilla  % accesible  nº de obstáculos`, la cruz roja es el punto de inicio y un borde rojo marca un mapa que no pasó la validación.

## Crear un bioma nuevo

Copia un JSON de `biomas/onepiece/`, cambia colores, `isla.rugosidad` (0.2 = costa lisa, 0.5 = muy recortada), `separacion` (más alto = menos obstáculos) y la lista de `obstaculos` y `decoracion`. Añádelo en `src/index.js` y genera una vista previa.

## Versiones

- **0.2** · Costa de las islas de One Piece más suave (96 puntos, 3 pasadas de suavizado). Primera versión usada en el juego (port 0.5, «Isla desconocida»).
- **0.1** · Núcleo común, adaptador de One Piece con 4 biomas (desierto, nieve, bosque, ciudad), piso de salas y mapa de casillas en el núcleo, vista previa y pruebas.
