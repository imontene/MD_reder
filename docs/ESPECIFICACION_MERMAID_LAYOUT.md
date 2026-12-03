---
title: Especificación técnica — Diagramación compositiva de Mermaid (modo smart)
subtitle: Motor reintérprete determinista para los diagramas de flujo de mdrender
author: Antigravity · Especificación para MD_reder (revisada)
date: 2026-11-27
---

> **Revisión (2026-11-27).** Esta versión reemplaza la especificación recibida (commit
> `de16d9e`), tras revisarla contra el código de mdrender 2.18.0 y Mermaid 12.1.0. Los cambios
> y sus motivos están en el §11. Decisiones del autor del proyecto:
>
> 1. **Arquitectura A:** los motores de mdrender calculan las posiciones y **Mermaid dibuja**,
>    mediante un algoritmo de diagramación propio registrado con `mermaid.registerLayoutLoaders`.
>    Ya no se escribe un serializador de SVG propio.
> 2. **Solo `flowchart`/`graph`.** Los diagramas de estados quedan como trabajo posterior.
> 3. **El modo `ai` (antigua Fase 3) queda aplazado.** No se crea en esta fase. Al terminar el
>    modo `smart` se evaluará si basta con la interpretación determinista o si conviene alguna
>    opción con IA (§10).
> 4. **Se elige el mejor entre `classic` y `smart`** con un criterio medible (§5.3), calibrado
>    con los juicios del autor en una galería ciega (§5.4). Tras la primera calibración es una
>    regla escalonada: condiciones obligatorias, luego el más compacto, luego el mejor centrado.
>    El autor puede decidir en cada diagrama con `%% @layout:` (§4.3).
>
> **Prueba de concepto (paso 7.1): el contrato se sostiene.** Resultados y ajustes en el §12.
>
> La ideación que dio origen a esta especificación está en
> [`IDEACION_DIAGRAMACION_MERMAID.md`](IDEACION_DIAGRAMACION_MERMAID.md). Los pasos de
> implementación están en la Fase 7 de [`PLAN_MAESTRO.md`](PLAN_MAESTRO.md).

## 1. Objetivo, alcance y garantías de diseño

Agregar a `mdrender` un modo de diagramación espacial para los bloques ` ```mermaid ` de tipo
diagrama de flujo. El modo reinterpreta la topología del grafo (espina dorsal, ciclos, nodos
transversales, subgrafos) y coloca los nodos con motores especializados en lugar del layout
jerárquico de un solo eje. El acabado visual actual y el modo de funcionamiento existente no
cambian.

### 1.1 Modos de operación

| Modo (`--mermaid-layout`) | Descripción                                                                                                                                                         | Por defecto | Red   |
| :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------: | :---- |
| `classic`                 | El flujo vigente en 2.18.0: `mermaid.render()` + autofit (`mermaid-fit.ts`) + acabado (`mermaid-style.ts`). Sin ningún cambio.                                      |   **Sí**    | Nunca |
| `smart`                   | Motor reintérprete determinista y local: análisis del grafo, motores **serpentina**, **ciclo**, **hub bilateral**, **bento** y **ELK con puertos**; dibuja Mermaid. |     No      | Nunca |

### 1.2 Invariantes no negociables

1. **Retrocompatibilidad estricta.** Sin `--mermaid-layout`, o con `classic`, todas las salidas
   HTML y PDF y todas las pruebas actuales (`mermaid.test.ts`, `mermaid-autofit.test.ts`,
   `mermaid-style.test.ts`, `pdf.test.ts`…) dan exactamente el mismo resultado que hoy.
   Excepción decidida por el autor (2.24.0): en los temas con tarjeta (`tech_magazine`), el
   diagrama se dibuja para el interior de la tarjeta en los dos modos (§10, punto 5).
2. **Sin opciones a medio implementar.** `--mermaid-layout` acepta solo `classic` y `smart`. No
   aparece ninguna opción del modo `ai` en `--help`, en `VALIDATORS` ni en la documentación.
3. **PDF vectorial y tipografía incrustada.** Un diagrama dibujado en `smart` no introduce
   imágenes rasterizadas (en un PDF de prueba que solo tenga diagramas, `/Subtype /Image` = 0)
   ni filtros o sombras que obliguen a Chromium a rasterizar. Los textos usan la familia
   incrustada del documento (Manrope o Inter).
4. **Identidad visual unificada.** Como dibuja Mermaid con la misma configuración de tema, los
   diagramas en `smart` conservan formas, colores de todos los temas, estilos `classDef`,
   `style` y `linkStyle` del autor, y el acabado de `finishDiagram` (esquinas redondeadas,
   degradados con la opacidad en los `<stop>`, bandas de subgrafo). No se duplica ese código.
5. **Sin red.** El modo `smart` no hace ninguna petición. La página de Mermaid sigue con la red
   bloqueada (`restrictNetwork(page, false)`).
6. **`classic` siempre compite.** Cada diagrama se dibuja también con `classic`, y ese dibujo es
   un candidato más. El modo `smart` solo se usa si gana por un margen con el criterio del
   §5.3. Si falla por cualquier motivo, el diagrama se dibuja con `classic`, sin interrumpir el
   documento.
7. **Ejecutable independiente.** Todo el código se empaqueta en `mdrender(.exe)` mediante
   `scripts/build-sea.mjs`, y sus licencias aparecen en `THIRD-PARTY-NOTICES.txt`.

### 1.3 Tipos de diagrama cubiertos

| Diagrama                                                                         | En modo `smart`       | Motivo                                                                                  |
| :------------------------------------------------------------------------------- | :-------------------- | :-------------------------------------------------------------------------------------- |
| `flowchart` / `graph` (`TB`, `TD`, `BT`, `LR`, `RL`)                             | **Reinterpretado**    | Núcleo del problema: 17 de los 20 casos de `tests/fixtures/mermaid-autofit.md`.         |
| `stateDiagram-v2`, `stateDiagram`                                                | `classic` (por ahora) | Sin corpus para calibrarlo; queda como trabajo posterior (§10).                         |
| `sequenceDiagram`, `classDiagram`, `erDiagram`, `gantt`, `pie`, `mindmap`, otros | `classic`             | Tienen una gramática visual posicional propia.                                          |
| Diagrama con `%%{init: …}%%` o `config:` del autor                               | `classic`             | Se respeta `authorConfigured()`, como hace hoy el autofit. Excepción: `%% @archetype:`. |
| Diagrama con elementos que el modo `smart` no sabe colocar                       | `classic`             | P. ej. subgrafos anidados a 32 niveles o más (§4.2); la medición lo detecta y delega.   |

## 2. Interfaz de línea de comandos, configuración y diagnósticos

### 2.1 Nueva opción

Se registra en `src/cli.ts` (`DOCUMENT_FLAGS` y `addDocumentOptions`, para `mdrender` y para
`mdrender preview`), en `src/options.ts` (`DocumentOptions`, `DEFAULT_OPTIONS`, `VALIDATORS`,
`OPTION_KEYS`) y en `mdrender.config.json`:

| Opción CLI                | Front matter / JSON                | Valores            | Por defecto | Descripción                                              |
| :------------------------ | :--------------------------------- | :----------------- | :---------: | :------------------------------------------------------- |
| `--mermaid-layout <mode>` | `mermaid-layout` / `mermaidLayout` | `classic`, `smart` |  `classic`  | Motor de composición espacial de los diagramas de flujo. |

### 2.2 Precedencia e interacción con las opciones existentes

1. **Prioridad:** la de siempre, `CLI > front matter > mdrender.config.json > THEME_DEFAULTS >
DEFAULT_OPTIONS`. Como `smart` no usa la red, no hace falta ninguna compuerta especial.
2. **`--no-mermaid-autofit`:** en `classic`, como hoy. En `smart`, una sola pasada del
   arquetipo elegido con el ancho de ajuste por defecto de Mermaid, sin búsqueda de candidatos.
3. **`--mermaid-flip never`:** en `smart`, los motores no cambian el eje global escrito por el
   autor (no transponen un `bento` o un `layered` de `LR` a `TB`). Sí pueden plegar una cadena
   `LR` en serpentina, que sigue leyéndose de izquierda a derecha.
4. **`--mermaid-theme` y los temas de página:** sin cambios; el modo `smart` usa la misma
   configuración de Mermaid que `classic` (tema, variables, `themeCSS`, fuente).
5. **`--verbose`** (`describeLayout` en `src/convert.ts`):
   - `classic`: sin cambios (`Mermaid autofit: wrap 300, turned LR→TB, scale 0.33 → 1.00…`).
   - `smart`: `Mermaid smart layout: archetype serpentine (3×3), sidecars [DB], scale 0.37 → 1.00, height 81 → 312 px (4 candidates tried)`.
   - Diagrama que vuelve a `classic`: `Mermaid smart layout: kept classic (<motivo>)`.
6. **`mdrender doctor`** (`src/doctor.ts`): en el check `Settings`, agregar
   `, mermaid layout smart` cuando la configuración efectiva no sea `classic`.

## 3. Arquitectura

### 3.1 Idea central: Mermaid dibuja, mdrender coloca

Mermaid 12 permite registrar algoritmos de diagramación propios con
`mermaid.registerLayoutLoaders([{ name, loader }])` y elegirlos con la opción `layout`. Mermaid
analiza el diagrama, prepara los nodos y aristas (`LayoutData`) y llama a la función `render`
del algoritmo con funciones de dibujo: `insertNode`, `insertCluster`, `insertEdge`,
`insertEdgeLabel`, `positionEdgeLabel`, `insertMarkers`. El algoritmo decide las coordenadas y
usa esas funciones para dibujar. Después Mermaid ajusta el `viewBox` como siempre.

Se comprobó en Chromium con Mermaid 12.1.0: una cadena de 8 pasos plegada en serpentina,
dibujada por Mermaid con el tema Anti-Gravity, flechas incluidas, y con `finishDiagram`
aplicado sin cambios. Pasó de 1512×103 px a 572×386 px.

Los motores se escriben en TypeScript y corren **en Node**, como funciones puras que se prueban
sin navegador. La página solo mide y dibuja. Por eso cada diagrama pasa por la página dos
veces:

```mermaid
flowchart LR
  subgraph Pagina1["Página de Mermaid: medición"]
    M["layout mdr-measure: insertNode e insertEdgeLabel miden cada caja"]
  end
  subgraph Node["Node: composición"]
    A["analyze.ts: roles y arquetipo"] --> E["engines/: posiciones por candidato"]
    E --> S["score.ts: elige el candidato"]
  end
  subgraph Pagina2["Página de Mermaid: dibujo"]
    P["layout mdr-place: dibuja con las posiciones del plan"] --> F["FILL_PROBE y finishDiagram"]
  end
  M -->|"grafo medido"| A
  S -->|"plan de posiciones"| P
```

1. **Medición** (`mdr-measure`). En la página que ya abre `renderMermaid`, con las fuentes del
   documento cargadas, se renderiza el diagrama con el layout `mdr-measure`. Su `render` llama
   a `insertNode` para cada nodo, a `insertEdgeLabel` para cada etiqueta de arista y a
   `insertCluster` para cada subgrafo. Así obtiene los tamaños reales que Mermaid dará a cada
   forma, guarda el grafo medido en una variable global de la página y no dibuja nada útil. Se
   repite una vez por ancho de ajuste candidato.
2. **Composición** (Node). El grafo medido se convierte en el IR (§4.1). `analyze.ts` le asigna
   roles y arquetipo, los motores calculan las posiciones de cada candidato y `score.ts` los
   puntúa con las dimensiones calculadas, **sin volver a dibujar**.
3. **Dibujo** (`mdr-place`). El plan ganador (centros de nodos, rectángulos de subgrafos,
   puntos de cada arista) se pasa a la página como datos, como argumento de `page.evaluate`
   (nunca concatenado en código). El layout `mdr-place` dibuja con las funciones de Mermaid en
   esas posiciones. El SVG resultante sigue el camino de hoy: `FILL_PROBE` y `finishDiagram`.

El código de los dos layouts de página se pasa como texto fuente, igual que hoy `FILL_PROBE`,
sin paso de compilación. Debe ser corto: medir y dibujar, nada más. La prueba de concepto fijó
las reglas que el plan debe cumplir para que Mermaid lo dibuje tal cual (§12.2).

### 3.2 Bifurcación en `renderMermaid`

Para cada bloque, `src/render/mermaid.ts` hace lo de hoy y, si corresponde, prueba `smart`:

1. Renderiza con `classic`, con autofit si está activo, como hoy. Ese resultado es siempre un
   candidato.
2. Si el modo es `smart`, el diagrama es un `flowchart`/`graph` y no está configurado por el
   autor (o trae `%% @archetype:` o `%% @layout: smart`), llama a `composeDiagram()`, que
   devuelve sus mejores candidatos ya dibujados.
3. Elige entre todos con el criterio del §5.3 y anota en `--verbose` cuál ganó y por qué
   (`Mermaid smart layout: serpentine 3×3 (more compact), …` o
   `kept classic (layered (ELK TB): no clear gain)`). Si el autor pide `smart`
   (`%% @layout: smart`, `%% @archetype:`), gana `smart` sin medir. (Desde el paso 7.7; antes
   regía una regla provisional por escala y alto.)

Los dos layouts se registran una sola vez por página. Los nombres `mdr-measure` y `mdr-place`
no chocan con los de Mermaid (`dagre`, `elk`, `swimlane`…).

### 3.3 Mapa de archivos

| Archivo                                                           | Tipo       | Responsabilidad                                                                                                            |
| :---------------------------------------------------------------- | :--------- | :------------------------------------------------------------------------------------------------------------------------- |
| `src/options.ts`, `src/cli.ts`, `src/convert.ts`, `src/doctor.ts` | Modificado | Opción `--mermaid-layout <classic\|smart>`, trazas de `--verbose` y `doctor`.                                              |
| `src/render/mermaid.ts`                                           | Modificado | Registro de los layouts de página y bifurcación por bloque (§3.2).                                                         |
| `src/render/mermaid-compose/types.ts`                             | Nuevo      | Tipos puros: `MeasuredGraph`, `AnalyzedGraph`, `LayoutPlan`.                                                               |
| `src/render/mermaid-compose/directives.ts`                        | Nuevo      | Lectura de las pistas `%% @archetype:`, `%% @sidecar:`, `%% @spine:` del texto del diagrama.                               |
| `src/render/mermaid-compose/page-layouts.ts`                      | Nuevo      | Texto fuente de los layouts `mdr-measure` y `mdr-place` que corren en la página.                                           |
| `src/render/mermaid-compose/analyze.ts`                           | Nuevo      | Ciclos (Tarjan), espina dorsal, nodos transversales, polaridad de decisiones y elección de arquetipo.                      |
| `src/render/mermaid-compose/engines/serpentine.ts`                | Nuevo      | Plegado en S con conectores en U.                                                                                          |
| `src/render/mermaid-compose/engines/flywheel.ts`                  | Nuevo      | Ciclos cerrados de 3 a 8 nodos sobre una elipse.                                                                           |
| `src/render/mermaid-compose/engines/hub.ts`                       | Nuevo      | Hub con dos alas equilibradas (oeste y este).                                                                              |
| `src/render/mermaid-compose/engines/bento.ts`                     | Nuevo      | Subgrafos en retícula con anchos y altos igualados.                                                                        |
| `src/render/mermaid-compose/engines/layered.ts`                   | Nuevo      | Caso general: `elkjs` en Node con puertos fijos y zócalo para los nodos transversales.                                     |
| `src/render/mermaid-compose/routing.ts`                           | Nuevo      | Puntos de cada arista (rutas ortogonales, arcos del ciclo, retornos por un canal lateral).                                 |
| `src/render/mermaid-compose/polish.ts`                            | Nuevo      | Ajuste a una retícula de 8 px y centrado.                                                                                  |
| `src/render/mermaid-compose/score.ts`                             | Nuevo      | Puntuación de candidatos (§5.2).                                                                                           |
| `src/render/mermaid-compose/index.ts`                             | Nuevo      | `composeDiagram()`: medición, análisis, motores, puntuación y dibujo; devuelve el SVG o el motivo para volver a `classic`. |

### 3.4 Dependencias y licencias

- **`elkjs` (0.9.3, EPL-2.0)** se agrega como dependencia directa para `engines/layered.ts`, con
  `elkjs/lib/elk.bundled.js` (JavaScript puro, sin Web Workers; se comprobó que corre en Node).
  Ya está en `package-lock.json` como dependencia de `mermaid` y ya aparece en
  `THIRD-PARTY-NOTICES.txt`. La copia de ELK que trae `mermaid.min.js` no está expuesta y no se
  puede usar desde el layout propio.
- **Versión de Mermaid.** Los layouts propios dependen de las funciones de dibujo que Mermaid
  pasa al algoritmo, que no tienen garantía de estabilidad. `package.json` declara hoy
  `"mermaid": "^12.1.0"`, que acepta versiones menores nuevas. Se fija la versión exacta y se
  agregan pruebas de contrato (`mermaid-layout-contract.test.ts`, §7.1); toda actualización de Mermaid pasa por ellas.
  Después de la 3.1.0 pasó de 12.1.0 a 12.4.1: las pruebas de contrato siguieron en verde, y solo cambió el
  círculo de un signo corto en la disposición clásica (punto 2 de §5.8).

### 3.5 Compatibilidad con estilos futuros

Como Mermaid dibuja, el modo `smart` funciona también con los aspectos `look: handDrawn` y
`neo`, y con los estilos de diagrama propuestos en
[`IDEAS_ESTILOS_MERMAID.md`](IDEAS_ESTILOS_MERMAID.md). Los tamaños de las formas cambian con el
aspecto; como se miden en la misma página, el plan sigue siendo correcto.

## 4. Grafo medido, pistas y análisis

### 4.1 Grafo medido (`types.ts`)

El layout `mdr-measure` devuelve, a partir del `LayoutData` de Mermaid:

```ts
export interface MeasuredNode {
  id: string; // id de Mermaid
  label: string; // texto, para las reglas léxicas
  shape: string; // nombre de forma de Mermaid: "squareRect", "diamond", "cylinder", "cyl", "stadium"…
  parentId?: string; // subgrafo que lo contiene
  order: number; // orden de aparición en la fuente
  width: number; // tamaño que le da insertNode, en px
  height: number;
}

export interface MeasuredEdge {
  id: string; // "L_A_B_0"
  from: string;
  to: string;
  label?: string;
  labelSize?: { width: number; height: number };
  pattern: "normal" | "dotted" | "thick" | "invisible";
  minlen: number; // 1 para -->, 2 para --->, …
  order: number;
}

export interface MeasuredCluster {
  id: string;
  title: string;
  titleSize: { width: number; height: number };
  parentId?: string;
  dir?: "TB" | "BT" | "LR" | "RL";
  order: number;
}

export interface MeasuredGraph {
  direction: "TB" | "BT" | "LR" | "RL";
  wrap: number | undefined; // ancho de ajuste con que se midió
  nodes: MeasuredNode[];
  edges: MeasuredEdge[];
  clusters: MeasuredCluster[];
}
```

Las formas se agrupan con funciones auxiliares, porque Mermaid tiene alias (por ejemplo,
`[(…)]` da `cylinder` y `@{ shape: cyl }` da `cyl`): `isDecisionShape`, `isStorageShape`.

`LayoutPlan` es lo que vuelve a la página: el centro de cada nodo; el rectángulo de cada
subgrafo; los puntos de cada arista, con su interpolación; la dirección efectiva.

### 4.2 Lo que no se reinterpreta

La medición devuelve `fallback` (y el diagrama se dibuja con `classic`) si encuentra:

- subgrafos anidados a 32 niveles o más (o una cadena de padres que no termina), señal de datos
  inesperados. Hasta 2.23 también se delegaban las aristas a un subgrafo anidado y el
  anidamiento a más de dos niveles; desde 2.24.0 los coloca `bento` (§5.1);
- más de 60 nodos (límite inicial, ajustable con `bench:mermaid`);
- cualquier dato que no tenga la forma esperada (señal de un cambio en Mermaid).

### 4.3 Pistas opcionales en comentarios (`directives.ts`)

Comentarios de Mermaid, ignorados por cualquier otro visor:

- `%% @archetype: serpentine | flywheel | hub | bento | layered`
- `%% @sidecar: ID1, ID2`
- `%% @spine: A -> B -> C -> D`
- `%% @layout: classic | smart`: fuerza el modo para ese diagrama, sin comparar. Con `smart` se
  aplican igual las condiciones obligatorias del §5.3; si ningún candidato `smart` las cumple,
  se usa `classic` con un aviso.
- `%% @boxes: equal | natural`: cajas de un mismo tamaño (por omisión) o cada una del tamaño
  que pide su texto (§5.5).

Si están presentes, mandan sobre la heurística y sobre el criterio. `%% @archetype:` fuerza el
motor, y el diagrama sale `smart` mientras cumpla las condiciones obligatorias. Los IDs que no existan en el grafo se ignoran,
con un aviso en `--verbose`.

### 4.4 Analizador (`analyze.ts`)

Sobre el grafo medido, ignorando las aristas `invisible` para la conectividad pero conservando
su orden, cinco pasos puros. Todos los umbrales de esta sección son **valores iniciales**: se
calibran con el corpus (§7) y quedan como constantes con nombre, como en `mermaid-fit.ts`.

1. **Ciclos.** Tarjan para las componentes fuertemente conexas, y DFS desde las entradas
   (grado de entrada 0, o el nodo de menor `order` si todo el grafo es cíclico) para marcar
   como `feedback` las aristas de retorno.
2. **Nodos transversales (`sidecar`).** Con la profundidad topológica sobre el grafo sin
   aristas `feedback`, un nodo es `sidecar` si cumple las dos condiciones:
   - recibe aristas de al menos 3 nodos situados en al menos 2 profundidades distintas;
   - es un sumidero, o solo alimenta a un nodo hoja (como `LOG --> DASH` en el caso 15 de
     `mermaid-autofit.md`), o tiene forma de almacenamiento, o su etiqueta coincide (sin
     distinguir mayúsculas ni acentos) con el vocabulario de infraestructura: `db`, `database`,
     `postgres`, `sql`, `redis`, `cache`, `buffer`, `log`, `logs`, `metricas`, `metrics`,
     `telemetria`, `audit`, `storage`, `s3`, `bus`, `queue`, `checkpoint`, `checkpoints`.

   Nunca es `sidecar` un vértice de articulación cuya eliminación desconecte las fuentes de
   los sumideros principales. Las aristas que llegan a un `sidecar` se marcan `infra`.

3. **Espina dorsal.** Sin los `sidecar` ni las aristas `feedback`, el camino dirigido más largo
   de una fuente a un sumidero, desempatando por aristas no negativas y por menor `order`. Sus
   nodos son `spine` (los extremos, `entry` y `sink`) y sus aristas, `primary`.
4. **Decisiones y excepciones.** Son `decision` los nodos con forma de rombo, los que terminan
   en `?`, y los de grado de salida ≥ 2 cuyas aristas tienen etiquetas cortas (≤ 18
   caracteres). Sus salidas se clasifican por la etiqueta:
   - `positive`: `/^(s[ií]|yes|ok|true|v[aá]lido|éxito|pass|1|gana|promover)\b/i`
   - `negative`: `/^(no|error|fail|fallo|false|inv[aá]lido|reject|timeout|0|descartar)\b/i`

   Las hojas a las que solo llegan aristas `negative` o punteadas (como
   `R -. desactivación .-> X` en `examples/articulo-academico.md`) son `error`.

5. **Arquetipo.** Sea _N_ el número de nodos sin los `sidecar` y _K_ el de subgrafos de primer
   nivel:

   | Prioridad | Arquetipo        | Regla                                                                                                                                              |
   | :-------: | :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
   |     1     | _(Pista)_        | `%% @archetype: <nombre>` en el bloque.                                                                                                            |
   |     2     | **`bento`**      | _K_ ≥ 2 subgrafos de primer nivel que reúnen al menos el 60 % de los nodos.                                                                        |
   |     3     | **`flywheel`**   | Una sola componente cíclica de 3 a 8 nodos con al menos el 65 % de los nodos y grado medio interno ≤ 2,4 (admite una entrada previa y una salida). |
   |     4     | **`serpentine`** | _K_ = 0, _N_ ≥ 8 (decisión del autor, §5.4), espina dorsal ≥ 0,75·_N_, a lo sumo una hoja lateral por nodo y sin ciclos de más de 2 pasos.         |
   |     5     | **`hub`**        | _K_ = 0, _N_ ≥ 5 y un nodo con grado ≥ máx(4, ⌈0,55·(_N_ − 1)⌉) cuya eliminación deja ≥ 4 componentes de ≤ 2 nodos.                                |
   |     6     | **`layered`**    | Cualquier otro grafo (DAG general, árboles profundos, ciclos acoplados como MCTS o Gumbel).                                                        |

**Precisiones de la implementación (paso 7.4).**

- Un nodo que es el único sumidero del diagrama nunca es `sidecar`: es el resultado, no una
  infraestructura (caso del bloque residual R4).
- Las palabras de polaridad terminan donde termina la palabra también tras letras acentuadas
  («Sí»); `\b` de JavaScript no lo hace.
- En `flywheel`, «admite una entrada previa y una salida» se lee como permiso, no como límite: lo
  limita la regla del 65 %. El ciclo de entrenamiento R3 tiene dos entradas y es un anillo.

## 5. Motores, rutas y elección

### 5.1 Motores (`engines/`)

Todos son funciones puras `(grafo analizado, opciones) => LayoutPlan`. Las posiciones son
centros de nodo; los tamaños vienen medidos y no se cambian.

1. **`serpentine`.** Solo para cadenas de 8 pasos o más. Prueba 2 a 5 columnas por fila (menos
   que la longitud de la espina). **Todas las filas se leen de izquierda a derecha**, aunque la
   cadena esté escrita en otra dirección (`RL`, `BT`). El cambio de fila es un retorno de carro:
   la arista baja desde el último nodo de la fila, vuelve hacia la izquierda por el hueco entre
   filas y entra por arriba al primero de la fila siguiente. Alinea los centros por columna y
   por fila. Las hojas laterales (`branch`, `error`) van debajo de su nodo padre. (Decisión del
   autor tras la galería, §5.4: perdió en cadenas de 6–7 pasos y la lectura en zigzag le
   resultó contraintuitiva.)
2. **`flywheel`.** Los _k_ nodos del ciclo, en sentido horario desde las 12:
   θᵢ = −π/2 + 2πi/_k_; xᵢ = cₓ + Rₓ·cos θᵢ; yᵢ = c_y + R_y·sen θᵢ. Rₓ y R_y se calculan para
   dejar al menos 36 px entre cajas vecinas, con Rₓ/R_y entre 0,55 y 1,45. Se queda la
   proporción que imprime la letra más grande: un anillo alto en una página vertical, uno ancho
   en una apaisada. Las aristas del anillo son arcos (varios puntos sobre la elipse); la entrada
   y la salida externas, horizontales.

   _Revisado tras pruebas del autor con material real (28-nov-2026):_ la letra del anillo
   quedaba pequeña.
   - **Por qué.** El tamaño del anillo lo fijan las etiquetas de las flechas entre caja y caja y
     su forma, no el ancho de las cajas. Un anillo redondo o ancho no aprovechaba el alto de
     una columna vertical.
   - **Proporciones altas.** Se agregan las proporciones 0,55 a 0,85.
   - **Cajas angostas.** Las cajas se miden con el ancho de ajuste propio de Mermaid, en dos o
     tres renglones, en lugar del ancho que autofit eligió para `classic`. De los dos dibujos,
     queda el que imprime más grande.
   - **Resultado en A4.** El ciclo de entrenamiento del autor (R3) pasa del 58 % al 80 % y el
     del ejemplo, del 78 % al 97 %. Ocupan más alto de página, pero R3 sigue siendo más
     compacto que `classic`.

3. **`hub`.** El hub en el centro. Las ramas se reparten en un ala oeste y un ala este de altura
   parecida: entradas al oeste y salidas al este cuando hay de las dos; mitad y mitad cuando
   todas van en el mismo sentido (como las 6 aperturas del caso 9 de `mermaid-autofit.md`).

   _Revisado con las descripciones del autor de sus 92 diagramas reales (30-nov-2026,
   [ideación §2.7](IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md))._ Tres correcciones:
   - **Serpentina y hub, solo si no cabe.** Los dos reordenan el flujo que el autor escribió.
     Donde el analizador los proponía, el autor describió una columna, una fila o un árbol con
     el padre centrado (serpentina 0 de 7, hub 0 de 4). Ahora se usan solo cuando el diagrama,
     dispuesto en capas tal como está escrito, imprimiría por debajo de `FITS_AS_WRITTEN` =
     0,75; si cabe, lo dibujan las capas. La directiva `%% @archetype:` sigue mandando. Las
     cadenas horizontales largas del banco de pruebas, que imprimían al 37 %, siguen yendo en
     serpentina, como votó el autor en la galería.
   - **Ciclo de cuatro, en rectángulo.** Los cuatro nodos van en las esquinas, en sentido
     horario desde arriba a la izquierda, unidos por lados rectos, con los rótulos por fuera.
   - **Bucle con salida, sin anillo.** Si una decisión del ciclo tiene además una salida fuera
     de él (un «mientras»), no es un anillo: lo dibujan las capas, con el retorno por un canal
     lateral.

4. **`bento`.** Primero el layout interno de cada subgrafo (con su `direction` o la global) y
   luego la retícula de subgrafos: los apilados en una columna igualan su ancho exterior al
   mayor; los que están en una misma fila igualan su alto. Cada subgrafo reserva arriba el
   alto de su título más `SUBGRAPH_TITLE_MARGIN`, para la banda de `addClusterHeads()`. Los
   subgrafos sin aristas entre sí (caso 7 de `mermaid-autofit.md`) se reparten en una
   retícula según la proporción disponible; ponerlos todos en una fila los encoge (§12).

   _Subgrafos anidados (2.24.0)._ Cada subgrafo se compone con lo que contiene, a cualquier
   profundidad: sus nodos y las cajas de sus subgrafos hijos, en capas, con las aristas de
   dentro llevadas al hijo que contiene cada extremo. Los subgrafos hermanos siguen el orden
   del texto. Una arista que sale de un subgrafo o llega a él empieza y termina en su borde, no
   en su centro: `mdr-place` no le da a Mermaid el `clusterDb` con que recortaría, así que el
   plan la entrega ya recortada (`exact`). Una ruta que atravesaría una caja que no une la
   rodea por el hueco de al lado, por el lado más corto, saliendo del marco exterior de cada
   extremo; y un rótulo que caería sobre el marco de un subgrafo en el que solo está un
   extremo (sobre su título, por ejemplo) pasa al tramo libre más largo.

5. **`layered`.** `elkjs` en Node sobre el grafo sin los `sidecar`, con
   `elk.portConstraints: FIXED_SIDE`. En `TB`, el flujo principal entra por el norte y sale por
   el sur. Las ramas `negative` salen por el este. Las aristas `feedback` salen por el oeste y
   vuelven por un canal lateral de ese lado, para no compartir lado con las negativas. En `LR`,
   lo mismo girado. Después se colocan los `sidecar` en un zócalo inferior (flujo `LR`) o en un
   carril derecho (flujo `TB`), alineados con el baricentro de los nodos que los usan. Cada
   arista `infra` llega por su propia vía y a su propio punto. (Revisado tras la segunda
   galería: el autor prefiere flechas separadas a flechas agrupadas, §5.4.)

   _Implementación (paso 7.6):_
   - **Retornos.** Las aristas `feedback` se le pasan a ELK al revés, con los dos puertos en el
     costado, y luego se da vuelta la ruta. Así ELK rompe el ciclo ahí y no en una arista del
     flujo; si no, puede invertir el dibujo, como pasaba con un `Sí` que subía.
   - **Centrado.** Colocación Brandes–Köpf equilibrada
     (`elk.layered.nodePlacement.bk.fixedAlignment: BALANCED`).
   - **Contacto.** ELK termina cada ruta en el rectángulo que envuelve la forma. El último tramo,
     que es recto, se prolonga hasta el borde real: rombo, círculo, estadio, hexágono y tapas
     del cilindro. Cada arista tiene su propio puerto, también en un rombo: compartir uno por
     lado fusionaba las flechas, que el autor señaló en la segunda galería.
   - **Etiquetas.** Van sobre la línea, como en `classic`: `elk.edgeLabels.inline` en cada
     etiqueta, porque en la raíz ELK lo ignora.
   - **Aristas de los transversales.** Salen del lado del nodo que mira al carril, por un punto
     que no usa otra arista: casi todo el lado si es recto, la mitad central si es curvo. Si hay
     un nodo en el medio, salen por debajo de su capa, a una altura libre.
     - **Vías.** Cada arista tiene su propia vía vertical entre el dibujo y el carril,
       separada por `TRACK_GAP` = 10 px; el hueco se ensancha según cuántas haya.
     - **Entradas.** Cada arista entra al transversal por su propio punto, en el tramo central
       de su lado.
     - **Orden.** Cuanto más cerca de su entrada sale una arista, más cerca del dibujo va su
       vía. Así las vías no se cruzan.
   - **Eje.** Se prueba el transpuesto con la misma regla de `classic` (`FLIP_BELOW`,
     `FLIP_GAIN`), salvo con `--mermaid-flip never`.
   - **Respaldo.** ELK también reemplaza a los motores de arquetipo cuando no pueden con el
     grafo, con la regla estricta. El motor provisional queda solo para cuando ELK falla.

### 5.2 Rutas (`routing.ts`) y pulido (`polish.ts`)

- **Rutas.** Cada arista es una lista de puntos que Mermaid recorta contra el borde de cada
  forma y dibuja con su flecha. Rutas ortogonales con esquinas suavizadas: interpolación
  `rounded` de Mermaid. Los arcos del ciclo, con varios puntos y una interpolación suave. Cada
  arista lleva su propia interpolación en `edge.curve`, que Mermaid respeta (confirmado, §12).
- **Etiquetas de arista.** Su posición la da el plan (`edge.x`, `edge.y`): Mermaid no la
  calcula. El router la pone en un tramo recto libre de la ruta y, si choca con un nodo,
  desplaza el tramo.
- **Pulido.** Centros alineados a múltiplos de 8 px y centrado del conjunto.
- **Puentes en los cruces** (_line hops_): hechos en 2.24.0 como retoque del SVG (§5.8,
  punto 4). Igualar el tamaño de las cajas se
  descartó aquí porque Mermaid no respeta un tamaño dado (§12.3). Desde 2.20.0 se hace por
  otra vía: el tamaño mínimo de la etiqueta (§5.5).

### 5.3 Elección: el mejor entre `classic` y `smart` (`score.ts`)

No se elige con una sola regla, sino con un criterio que mide el dibujo. Su objetivo es
coincidir con el juicio del autor; sus pesos se calibran con la galería ciega del §5.4.

**Candidatos.** Compiten todos con el mismo criterio:

- `classic` tal como hoy, con autofit;
- `classic` con el eje transpuesto, si autofit no lo eligió ya (un diagrama vertical muy alto
  puede leerse mejor en horizontal, y al revés);
- cada motor `smart` cuyo arquetipo aplique, con sus variantes: anchos de ajuste (inicialmente
  el de Mermaid, 200 y 300 px), eje escrito y transpuesto, proporciones del anillo. Las
  variantes se puntúan primero en Node con las dimensiones del plan y solo se dibujan las dos
  mejores.

**Condiciones obligatorias.** Un candidato que no las cumple queda fuera:

1. letra impresa no menor que `MIN_SCALE` = 0,5 (calibrado: en la galería el autor eligió
   dibujos de hasta 0,54 por compactos; el valor inicial de 0,7 los habría descartado);
2. sin solapes entre cajas, etiquetas de arista y cajas de subgrafo;
3. ninguna arista atraviesa una caja que no sea su origen o su destino;
4. cada arista toca la forma de su origen y de su destino (una flecha que se queda corta de un
   rombo fue el defecto que el autor más señaló en la galería).

Si ningún candidato las cumple, se usa el de mayor escala impresa, como hoy, con el aviso de
diagrama pequeño que ya existe.

**Medidas.** Se calculan sobre el SVG final, igual para `classic` y para `smart`, en px impresos.
Cada una se normaliza para que 0 sea lo ideal y los valores negativos, peores:

| Medida            | Definición inicial                                                                                                               | Origen                         |
| :---------------- | :------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- |
| Legibilidad       | ln(escala impresa)                                                                                                               | R1                             |
| Economía          | −alto impreso / alto útil de la página                                                                                           | R5                             |
| Proporción        | −\|ln((ancho/alto) / (ancho de columna/alto útil))\|                                                                             | Verticales muy altos           |
| Equilibrio        | −media, por cada nodo con hijos, de la distancia entre su centro y el centro de sus hijos en el eje transversal, / su ancho      | R2 y R5: «más centrado»        |
| Salidas limpias   | −(pares de aristas que salen del mismo punto o comparten el primer tramo + etiquetas que tocan otra etiqueta o una arista ajena) | R2: flechas del rombo          |
| Retornos          | −suma de la longitud de las aristas que van contra el sentido principal / diagonal del dibujo                                    | R3: ciclos cerrados            |
| Cruces y quiebres | −(cruces de aristas + 0,25 × codos por arista)                                                                                   | Literatura de dibujo de grafos |
| Cajas iguales     | −(variación de los anchos de los rectángulos + variación media de los altos en cada fila), como coeficientes de variación        | Ronda 3 (§5.6)                 |
| Retícula          | −(columnas + filas de centros distintas − 2) / (2 × (nodos − 1))                                                                 | Ronda 3 (§5.6)                 |
| Aristas rectas    | −proporción de aristas cuyos extremos no están alineados en ningún eje                                                           | Ronda 3 (§5.6)                 |

Q(c) = Σ wᵢ·mᵢ(c).

**Decisión: regla escalonada (adoptada tras la primera calibración, §5.4; con el paso de forma
desde 2.21.0, §5.6, y el de letra desde 2.24.0).** Entre los candidatos que cumplen las
condiciones obligatorias:

1. gana el que imprime la letra claramente más grande, si su escala impresa supera a la del
   otro por más de `LEGIBILITY_MARGIN` = 0,3 (2.24.0, decisión del autor: «que prefiera la
   letra grande»). En el corpus cambia 9 ganadores, todos a una letra de 0,91–1,00, y la media
   sube de 0,88 a 0,92. Los anillos redondos quedan fuera de este paso, como del siguiente:
   el autor los prefirió aunque imprimieran más pequeño (§5.4);
2. si no, gana el que está claramente mejor en retícula, si su medida de retícula es mejor por
   más de `GRID_MARGIN` = 0,15, aunque sea menos compacto. Un anillo redondo queda fuera de
   este paso: sus cajas nunca están en filas y columnas, y el autor lo prefirió igual (§5.4);
3. si no, gana el más compacto si su alto impreso es menor por más de `UMBRAL_ECONOMIA` = 0,02
   del alto útil de la página (unos 19 px en A4);
4. si no, gana el mejor centrado si su equilibrio es mejor por más de `UMBRAL_EQUILIBRIO` = 0,02;
5. si no, empatan, y en el empate gana `classic`, que es lo conocido.

Con más de dos candidatos se aplica por pares hasta quedar uno. El mejor `classic` (escrito o
transpuesto) también sale de esta regla.

**Medidas y pesos.** Las demás medidas de la tabla se siguen calculando y se informan en
`--verbose`, pero no deciden: con los votos actuales, sumarlas con pesos coincide menos con el
autor que la regla escalonada (§5.4). La suma ponderada Q(c) = Σ wᵢ·mᵢ(c) queda como
alternativa para recalibrar cuando haya más votos.

**Implementación (paso 7.7).** `src/render/mermaid-score.ts`.

- **Medidas.** Las de la tabla, sobre el SVG terminado (con `finishDiagram`), en la misma
  página de Mermaid (`MEASURE_DRAWING`, portada de `medidas.mts`). Sin páginas (HTML), el alto
  no limita la escala, y economía y proporción valen 0.
- **Competencia.** En `renderMermaid`, por pares y en este orden:
  1. `classic`, tal como lo eligió autofit;
  2. `classic` girado, si autofit no lo giró, solo con autofit y `--mermaid-flip auto`;
  3. el dibujo del motor `smart`.
- **Variantes de `smart`.** Por ahora, una por diagrama: la del motor de su arquetipo, al ancho
  de ajuste que eligió autofit; `layered` prueba además el eje transpuesto. Puntuar varias
  variantes en Node queda para cuando la galería muestre que hace falta.
- **Margen de economía.** Sin páginas, se toma sobre el alto impreso del dibujo vigente.

### 5.4 Calibración con una galería ciega

Lo subjetivo se trata como datos:

1. **Galería.** Una página con pares de dibujos del mismo diagrama (A y B), en orden al azar y
   sin decir cuál es `classic` y cuál `smart`. Para cada par, el autor marca «A», «B» o «iguales»,
   y opcionalmente motivos (legibilidad, espacio, centrado, flechas, forma) y un comentario.
   Los votos se guardan en la base de datos de la página. La correspondencia entre A/B y los
   candidatos queda fuera de la página, en `docs/prototipos/galeria_ciega/`.
2. **Pares.** Para cada diagrama: `classic` frente al mejor `smart`, `classic` frente a
   `classic` transpuesto y, cuando hay otro motor aplicable, `smart` frente a `smart`.
   Diagramas: el banco de pruebas, los casos reales y más diagramas reales del autor. Meta
   inicial: 40 pares o más.
3. **Ajuste.** Con las diferencias de medidas entre A y B, se ajustan los pesos para predecir
   el voto (regresión logística, o a mano si los datos son pocos). Un 25 % de los pares se
   reserva para comprobar. «Iguales» cuenta como acierto si |ΔQ| < `MARGEN`.
4. **Meta.** Que el criterio coincida con el autor en al menos el 75 % de los pares reservados.
   El resultado y los pesos se anotan en esta especificación.

La galería se vuelve a generar cuando cambian los motores; los votos anteriores siguen
sirviendo para los pares cuyos dibujos no cambiaron.

**Primera galería (27-nov-2026).** 49 pares de los 25 diagramas del banco de pruebas y de los
casos reales: 25 `classic` frente a `smart`, 13 `classic` frente a `classic` girado y 11 entre
dos variantes de `smart`. Se omiten los candidatos con escala impresa menor que 0,5, que son
peores a simple vista. Publicada como página privada del autor:
<https://claude.ai/artifact/TVjphFGrVF8EDUwycsTkRC>. Los votos quedan en su base de datos
(colección `votos`, un documento por par: `voto`, `motivos`, `comentario`, `fecha`). La clave
de cada par está en [`clave.json`](prototipos/galeria_ciega/clave.json). Para regenerarla:

```bash
npx tsx docs/prototipos/mermaid_layout/poc.mts --dump
npx tsx docs/prototipos/mermaid_layout/poc.mts docs/prototipos/mermaid_layout/casos-reales.md --dump
npx tsx docs/prototipos/galeria_ciega/generar.mts
```

Una galería regenerada cambia los pares; antes de republicarla hay que guardar los votos y la
clave de la anterior.

**Primera calibración (28-nov-2026).** 49 votos: 43 con preferencia y 6 «iguales». Copia de los
votos en [`votos/`](prototipos/galeria_ciega/votos/), medidas de cada dibujo tal como se votó en
`medidas.json` (`medidas.mts`), ajuste en `calibrar.mts`, resultados en
[`calibracion.md`](prototipos/galeria_ciega/calibracion.md) y regla adoptada en
[`criterio.json`](prototipos/galeria_ciega/criterio.json).

| Tipo de par                         | Lo que eligió el autor              |
| :---------------------------------- | :---------------------------------- |
| `classic` frente a `smart`          | `classic` 17, `smart` 5, iguales 3  |
| `classic` frente a `classic` girado | girado 11, `classic` 1, iguales 1   |
| `smart` frente a su alternativa     | alternativa 6, `smart` 3, iguales 2 |

Motivos marcados: espacio (24 votos), centrado (8), forma (8), legibilidad (5) y flechas (3); en
los comentarios, «falta centrado» aparece en 8 pares y «flechas que no tocan el nodo», en 4.
Coincidencia con el autor, dejando cada par fuera al ajustar:

| Criterio                                                            | Coincidencia |
| :------------------------------------------------------------------ | :----------: |
| **Regla escalonada** (condiciones, luego compacto, luego centrado)  |   **71 %**   |
| Suma ponderada, solo economía                                       |     69 %     |
| Suma ponderada, todas las medidas                                   |     63 %     |
| Referencia: siempre `classic` (solo pares `classic`–`smart`)        |     68 %     |
| Referencia: gana el más bajo                                        |     57 %     |
| Referencia: gana la letra más grande (el piso por escala que había) |     20 %     |

Las condiciones obligatorias deciden 6 pares y aciertan los 6. La meta del 75 % **no se alcanza
todavía**. Los fallos tienen causas identificables:

- **Serpentina en cadenas de 6–7 pasos** (4 pares): la regla la elige por compacta y el autor
  prefirió la torre o las dio por iguales; en las cadenas de 8 y 12 pasos sí la eligió. Comentario
  del autor sobre la cadena RL: «la lectura de izquierda a derecha es contraintuitiva».
- **Motor desechable de subgrafos** (2 pares): no representa al motor `bento`. Sin los 6 pares
  de diagramas con subgrafos, la coincidencia ronda el 74 %.
- **Centrado** (4 pares): la medida de equilibrio no capta del todo lo que el autor ve como
  «centrado».
- **Votos difíciles de predecir** (3 pares): por ejemplo, la misma comparación torre/tira en dos
  cadenas casi iguales recibió «girado» en una e «iguales» en la otra.

Lo que deja para los motores, más allá del criterio:

1. **Contacto de las flechas** con rombos y otras formas no rectangulares en `layered` (ELK).
   Es un defecto del motor (§12.5): las rutas de ELK terminan en el rectángulo que envuelve la
   forma.
2. **Centrado.** Fue la queja más repetida, también sobre `classic`: padres centrados sobre sus
   hijos y raíz centrada en el dibujo. Afecta a la medida de equilibrio y a los motores
   (`layered`, `hub`).
3. **Girar al eje transversal es un candidato valioso:** ganó en 11 de 13 pares, aun con la letra
   más pequeña. Confirma incluir `classic` girado entre los candidatos.
4. **El anillo para ciclos** ganó en los dos pares en que apareció.
5. **La serpentina:** decisión del autor (28-nov-2026), las dos cosas: solo para cadenas de 8
   pasos o más, y con todas las filas de izquierda a derecha, unidas por un retorno de carro
   (§4.4 y §5.1). Ya está en `poc.mts`: las cadenas de 6–7 pasos quedan en `layered` y la de 8
   pasos se imprime igual de compacta (656 → 349 px de alto, escala 1,00).

Se recalibra con una galería nueva cuando los motores reales de los pasos 7.5 y 7.6 estén listos.

**Segunda galería (28-nov-2026).** 36 pares con los motores reales, tomados de los mismos
dibujos que pesa `renderMermaid` (`onContenders`), en A4 con el tema `antigravity`:

- 27 pares de `classic` frente a `smart`;
- 3 de `classic` girado frente a `smart`, cuando el girado le gana a `classic`;
- 6 del motor propio del arquetipo (anillo, serpentina, hub, bento) frente a `layered` (ELK).

Los diagramas son los del banco de pruebas, los casos reales, los ejemplos, `mermaid.md` y la
ideación. No se repiten `classic` frente a `classic` girado: esos dibujos no cambiaron y ya
tienen votos de la primera ronda.

- Página privada del autor: <https://claude.ai/artifact/UyyVf3EipGzmWj1abwNkJv> (colección
  `votos`, ids `q01`…).
- Clave, con las medidas de cada dibujo:
  [`ronda2/clave.json`](prototipos/galeria_ciega/ronda2/clave.json).
- Para regenerarla: `npx tsx docs/prototipos/galeria_ciega/ronda2/generar.mts`.

**Segunda calibración (28-nov-2026).** Usa los votos de las dos rondas.

- **Votos útiles: 78** (62 con preferencia, 16 «iguales»).
- **Pares omitidos: 7** de la segunda ronda, porque sus dos dibujos salieron iguales.
  - 2 por un desliz del generador: un bento frente a sí mismo, porque `layered` no dibuja
    subgrafos. Ya está corregido.
  - 5 en que `classic` y ELK dan la misma geometría, en cadenas cortas.
- **Resultados.** Los mismos archivos que la primera vez:
  [`calibracion.md`](prototipos/galeria_ciega/calibracion.md) y
  [`criterio.json`](prototipos/galeria_ciega/criterio.json).

| Criterio                                                     | Coincidencia, dejando cada par fuera |
| :----------------------------------------------------------- | :----------------------------------: |
| **Regla escalonada, umbrales 0,02 y 0,02** (adoptada)        |               **72 %**               |
| La misma regla con los umbrales anteriores (0,05 y 0,2)      |      69 % (62 % en la ronda 2)       |
| Con un tercer paso: proporción, o salidas limpias            |              69 a 72 %               |
| Suma ponderada (economía, legibilidad, equilibrio, retornos) |                 67 %                 |

**La meta del 75 % no se alcanza.** La regla adoptada coincide en el 72 %: 71 % en la ronda 1 y
72 % en la ronda 2. Los pares que no acierta son sobre todo de dos clases:

- **Juicios que el autor ata al uso.** Hub contra capas: «depende de si las derivaciones tienen
  un orden estricto». Bento con pocos elementos.
- **Proporción.** «Queda más proporcionada.» Como paso de la regla no mejora la coincidencia
  dejando cada par fuera, así que no se agrega.

**Hallazgos para los motores, de los comentarios.** No los mide el criterio, pero se repiten:

1. **Flechas fusionadas.** «Las flechas fusionadas se entienden menos», «las flechas
   independientes son mejor», «las flechas deberían separarse» (tres pares). En `layered`, las
   salidas de un rombo compartían un puerto por lado, un retorno podía entrar por el mismo lado
   por el que salía el «no», y las aristas hacia un transversal llegaban por un solo bus.
   **Corregido:** cada arista tiene su propio puerto, los retornos van por el lado opuesto al
   de las salidas negativas, y cada arista hacia un transversal tiene su propia vía y su
   propio punto de entrada.
2. **Ciclos en anillo.** El anillo para ciclos se prefiere aun con la letra más chica (dos
   pares).
3. **Serpentinas.** Se prefieren por el espacio.
4. **Con pocos elementos, `classic`.** Se prefiere a `bento`.

### 5.5 Cajas de un mismo tamaño (`mermaid-equal.ts`, 2.20.0)

En la ronda 3 de la galería (docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md, §3.5) el comentario
más repetido del autor, en 14 de 28, fue que las cajas deberían tener el mismo tamaño. Desde
2.20.0, en `smart`, cada dibujo que compite (`classic`, `classic` girado y el del motor) se
dibuja otra vez con cajas iguales:

- **Ancho:** todas las cajas rectangulares, tan anchas como la más ancha.
- **Alto:** las cajas de una misma fila (mismo centro vertical), tan altas como la más alta.

**Cómo.** Mermaid dimensiona cada caja por su etiqueta, así que crece la etiqueta:

1. Cada caja recibe una clase propia (`class A mdrSize0`, al final del texto del diagrama).
2. Una regla CSS le da a su etiqueta un tamaño mínimo y la centra (`display: inline-flex`).
   La regla va a Mermaid como `themeCSS`.
3. Así actúa mientras Mermaid mide, tanto en `classic` (dagre) como en `mdr-measure`, y queda
   en el SVG, donde el texto conserva su lugar.

Los tamaños salen de un dibujo previo del mismo diagrama, leído en la página (`READ_BOXES`):

- los anchos, de cualquier dibujo;
- las filas, del dibujo que se iguala, tal como lo dispuso su motor.

**Rombos, círculos y demás formas** se dimensionan de otra manera y quedan como están. Una
etiqueta nunca pide más que el ancho de ajuste de Mermaid, porque desbordaría su caja. En el
anillo, el tope es el ancho propio de Mermaid, porque el anillo puede medir sus etiquetas con él.

**Costo de impresión.** Igualar no puede achicar la letra más de `EQUAL_BOXES_LOSS` = 0,05, ni
sumar condiciones obligatorias que no se cumplan. Si cuesta más, se prueba un alcance menor,
hasta quedarse con el dibujo sin igualar:

1. todas las cajas;
2. las que están en línea (misma fila o misma columna);
3. solo las de una misma fila;
4. ningún ancho, solo los altos de cada fila.

Después compiten como siempre (§5.3). `--verbose` añade «equal boxes» al nombre del dibujo.

**En los 92 diagramas reales del autor:**

- 66 salen con cajas iguales. De los demás, varios ya las tenían porque el autor equilibró los
  rótulos a mano.
- En 8 la letra baja; como mucho, 0,05.
- El ganador sigue siendo el mismo dibujo, salvo en uno, donde ganó `classic` igualado en
  lugar de `layered`.
- El tiempo por diagrama sube un 14 %: tres dibujos más como máximo por cada candidato.

### 5.6 Medida de forma: la retícula (2.21.0)

**Por qué.** En la ronda 3 (el boceto de la descripción del autor frente a `smart`) el boceto
ganó el 72 % de los pares con preferencia, a menudo con letra más chica. El motivo que más
marcó el autor fue la forma, y la regla escalonada no la veía: con ella, la ronda 3 coincidía
solo en el 51 %.

**Tres medidas nuevas** (tabla del §5.3), en `MEASURE_DRAWING`:

- cajas iguales;
- retícula: pocas columnas y filas de centros distintas;
- aristas rectas.

**Qué dijeron los votos** (`docs/prototipos/galeria_ciega/forma.mts` remide los 177 dibujos
votados de las tres rondas, tal como se votaron):

| Medida         | Coincide con el voto, rondas 1 y 2 | Coincide con el voto, ronda 3 |
| :------------- | :--------------------------------- | :---------------------------- |
| Retícula       | 22 de 30                           | 34 de 48                      |
| Aristas rectas | 9 de 17                            | 22 de 28                      |
| Cajas iguales  | 6 de 25                            | 31 de 58                      |
| Economía       | 36 de 47                           | 35 de 65                      |

(Pares con preferencia, sin condiciones obligatorias que decidan y con una diferencia mayor que
0,01 en la medida.) La retícula es la única que coincide en las tres rondas. Las cajas iguales
no coinciden en las rondas 1 y 2: el autor eligió allí por espacio. Desde 2.20.0, además, se
igualan en todos los candidatos (§5.5), así que ya no distinguen.

**Calibración** (`calibrar.mts`, 170 votos, umbrales elegidos dejando cada par fuera):

| Regla                                       | Dejando cada par fuera | Ronda 1 | Ronda 2 | Ronda 3 |
| :------------------------------------------ | :--------------------- | :------ | :------ | :------ |
| Compacto → centrado (la de 2.19)            | 61 %                   | —       | —       | 51 %    |
| **Retícula (> 0,15) → compacto → centrado** | **67 %**               | 71 %    | 72 %    | 63 %    |
| Retícula → aristas rectas → compacto        | 65 %                   |         |         |         |
| Compacto → retícula → centrado              | 60 %                   |         |         |         |
| Aristas rectas → compacto → centrado        | 61 %                   |         |         |         |

En las rondas 1 y 2 la regla nueva acierta lo mismo que la anterior. Cambia 15 respuestas: 13
pasan a coincidir con el autor y 2 dejan de coincidir. Con un umbral de economía como tope
(«la retícula gana si no es más de X menos compacta») no mejora: el autor eligió la forma aun
con el dibujo bastante más alto.

**En los 92 diagramas reales** el ganador cambia en 6, y en ninguno baja la letra:

- dos filas largas de letra al 55 % pasan a `classic` al 100 %;
- dos subgrafos pasan a `bento`;
- dos ciclos de cuatro pasan al rectángulo.

La escala media pasa de 0,866 a 0,883. Sin la excepción del anillo, un ciclo de siete pasaba de
anillo a columna; esa excepción mantiene lo que el autor votó en la ronda 2.

### 5.7 Subgrafos como un solo bloque (`mermaid-frames.ts`, 2.22.0)

En las rondas 3 y 4 de la galería el autor pidió, en varios diagramas (d48, d56, d61, d72), que
los subgrafos vecinos tuvieran la misma altura, y en algunos también el mismo ancho. Mermaid
dimensiona cada subgrafo según sus propios nodos.

En `smart`, después de que Mermaid dibuja cada candidato y antes de los degradados
(`EQUAL_FRAMES`, en la página):

- **Lado a lado.** Los subgrafos hermanos que se solapan en más de la mitad de su alto toman el
  mismo borde superior y el mismo inferior. Son hermanos los que tienen el mismo subgrafo
  contenedor, o ninguno.
- **Apilados.** Los que se solapan en más de la mitad de su ancho toman el mismo borde
  izquierdo y el mismo derecho.
- **El título** queda arriba y centrado.

**Límites.** Un marco solo crece hacia espacio libre:

- sin otro nodo, otro marco ni la etiqueta de otra arista;
- sin aristas que no entren a él;
- dentro del marco que lo contiene.

Si algún hermano del grupo no puede crecer, el grupo queda como estaba. Los nodos no se
mueven, y el tamaño del dibujo no cambia, así que la elección (§5.3) no se altera.

**En los 92 diagramas del autor**, de los 24 con subgrafos cambian 5:

- tres con subgrafos lado a lado, que quedan de la misma altura;
- dos con subgrafos apilados, que quedan del mismo ancho.

Ningún diagrama cambia de ganador ni de escala.

### 5.8 Retoques del dibujo (`mermaid-retouch.ts`, 2.23.0)

Tres retoques que el autor pidió en las rondas 4 y 5 de la galería, y un cuarto del trabajo
aplazado (2.24.0). Corren en `smart`, en la página, sobre el dibujo de Mermaid de cada
candidato, antes de los marcos (§5.7) y de los degradados.

1. **Orden de lectura** (`READING_ORDER`). Las islas no siguen el orden en que se escribieron.
   Son las cajas a las que no llega ninguna arista y los subgrafos que ninguna arista cruza, y
   dagre las coloca en un orden propio. El autor lo comentó cinco veces («Orden»).

   **Qué hace.** Las islas de un mismo contenedor toman los huecos que ya ocupan, en el orden
   del texto, leído de arriba abajo y de izquierda a derecha:

   - **en una fila o una columna**, con los mismos huecos entre ellas;
   - **en una cuadrícula**, solo si todas miden lo mismo;
   - **un subgrafo** se mueve con todo lo que contiene.

   El orden del texto es el número que Mermaid da a cada nodo (`flowchart-<id>-<n>`); el de un
   subgrafo, el de su primer nodo.

2. **Signos pequeños** (`SMALL_SIGNS`). Mermaid 12.1 daba a toda etiqueta un ancho mínimo de
   120 px (`flowchart.minNodeWidth`), y un «+» quedaba en un círculo de 186 px. Desde la 12.2 el
   círculo se ajusta a la etiqueta, pero con más aire: 54 px para un «+», 40 px con el retoque.

   **Qué hace.** Un círculo con un signo corto (hasta tres caracteres) se reduce al tamaño de
   su signo:

   - el radio es la mitad de la diagonal de los glifos más 10 px, con 20 px como mínimo;
   - la etiqueta se ajusta al ancho del signo;
   - las aristas que llegaban al borde anterior se prolongan hasta el nuevo, con el mismo
     ángulo, y su patrón de trazo se recalcula para que la punta conserve su hueco.

   Poner `minNodeWidth` en 0 para todo el diagrama se descartó: estrecha las cajas y cambia la
   elección en filas largas (en d89 el autor había preferido la versión girada).

3. **Rótulos libres** (`CLEAR_LABELS`). Si el rótulo de una arista pisa un nodo, otro rótulo o
   la punta de una flecha, se mueve al lugar libre más cercano al centro de su arista: sobre
   ella o justo al lado, dentro del dibujo. En el corpus solo pasaba en d47, donde el motor de
   capas dejaba el rótulo de tres renglones de un retorno sobre una caja.

4. **Puentes** (`BRIDGES`, 2.24.0). Donde dos aristas se cruzan, la más horizontal salta sobre
   la otra con un arco de `BRIDGE_RADIUS` = 6 px; si las dos lo son tanto, salta la que se
   dibuja después. El arco sube en un tramo horizontal y va a la izquierda en uno vertical.

   **Solo donde se lee como cruce:** en un tramo recto de la arista que salta (si ahí es curva,
   salta la otra, y si las dos son curvas no hay puente), con un ángulo de al menos 30°, lejos
   de los extremos de ambas aristas y fuera de los nodos. Las aristas que solo se juntan en un
   nodo no saltan. El patrón de trazo se recalcula, como en los signos pequeños, para que la
   punta conserve su hueco.

**En los 92 diagramas** los tres primeros cambian el dibujo de unos diez (orden, signos y un
rótulo), sin cambiar el ganador ni la escala en ninguno. Los puentes aparecen en dos (d17 y
d32): los cruces de los ganadores casi siempre caen en curvas de `classic`. Ninguno cambia el
ganador, y el tiempo queda en 1,82 × `classic` en el banco.

## 6. Contrato con el resto del pipeline

El SVG de `smart` lo produce `mermaid.render()`, así que ya cumple lo que esperan `theme.css`,
`FIGURE_FIT` (`src/render/browser.ts`), `measureSvg()` (`src/render/mermaid-fit.ts`) y
`finishDiagram()` (`src/render/mermaid-style.ts`): raíz `<svg>` con `viewBox`, `width="100%"`
y `max-width`; nodos con `.label-container`; subgrafos `g.cluster` con su `rect` y su
`.cluster-label`. La prueba de concepto y las pruebas de integración lo verifican; no hace
falta reproducirlo a mano.

## 7. Pruebas y criterios de aceptación

### 7.1 Pruebas

| Archivo de prueba                                                    | Qué verifica                                                                                                                                                                                                                                                                                | Navegador |
| :------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------: |
| `tests/options.test.ts`, `tests/cli.test.ts`, `tests/doctor.test.ts` | `--mermaid-layout <classic\|smart>`: validación, prioridad de capas, rechazo de valores desconocidos con código 1, sugerencia ante errores de tipeo, línea en `doctor`.                                                                                                                     |    No     |
| `tests/mermaid-analyze.test.ts` _(nuevo)_                            | Ciclos, espina dorsal, `sidecar` (incluida la exclusión de vértices de articulación), polaridad, los cinco arquetipos y las pistas `%% @…`.                                                                                                                                                 |    No     |
| `tests/mermaid-engines.test.ts` _(nuevo)_                            | Sin solapes de cajas ni de etiquetas en los cinco motores; anchos iguales en `bento`; alas equilibradas en `hub`; retícula de 8 px.                                                                                                                                                         |    No     |
| `tests/mermaid-layout-contract.test.ts` _(nuevo)_                    | Contrato con Mermaid: `registerLayoutLoaders` existe; `mdr-measure` devuelve tamaños para todas las formas del corpus; `mdr-place` dibuja nodos, subgrafos, aristas y marcadores donde dice el plan. Falla si una versión nueva de Mermaid lo rompe.                                        |    Sí     |
| `tests/mermaid-smart.test.ts` _(nuevo)_                              | Conversión a HTML y PDF con `--mermaid-layout smart` en `antigravity`, `antigravity-dark`, `academic_basic` y `tech_magazine`: texto extraíble, sin imágenes, degradados y `cluster-head` presentes, vuelta a `classic` para `sequenceDiagram`, `pie`, `stateDiagram` y los casos del §4.2. |    Sí     |

### 7.2 Criterios de aceptación

1. Sin `--mermaid-layout`, `npm run check` pasa sin tocar ninguna aserción existente, con la
   cobertura que exige `vitest.config.ts` (líneas, funciones y sentencias ≥ 80 %; ramas ≥ 70 %).
2. Con `--mermaid-layout smart`, sobre `tests/fixtures/mermaid-autofit.md` y el nuevo
   `tests/fixtures/mermaid-smart.md`:
   - el criterio del §5.3 coincide con el autor en al menos el 75 % de los pares reservados de
     la galería ciega (§5.4);
   - ningún diagrama queda por debajo de `MIN_SCALE`, salvo que `classic` también lo esté;
   - las cadenas lineales de 6 o más pasos se pliegan en serpentina y ocupan menos alto
     impreso que en `classic` (el objetivo inicial, a confirmar en la prueba de concepto, es
     un 35 % menos);
   - los subgrafos apilados en `bento` tienen exactamente el mismo ancho en el SVG;
   - los nodos `sidecar` (`DB`, `LOG`) quedan en su zócalo sin atravesar nodos del flujo
     principal.
3. Un documento con 50 diagramas en `smart` tarda como mucho el doble que en `classic`.
4. `npm run build:exe` empaqueta `mdrender(.exe)` con `elkjs` y convierte un `.md` con
   `--mermaid-layout smart` fuera del repositorio, en Windows y en Linux (CI).

## 8. Plan de ejecución

Los pasos, con su tamaño y dependencias, están en la **Fase 7** de
[`PLAN_MAESTRO.md`](PLAN_MAESTRO.md). Resumen:

| Paso | Contenido                                                                                     |
| :--: | :-------------------------------------------------------------------------------------------- |
| 7.1  | Prueba de concepto de los layouts de página: contrato con Mermaid y puntos abiertos del §5.2. |
| 7.2  | Opción `--mermaid-layout`, versión fija de Mermaid y `elkjs`.                                 |
| 7.3  | Medición, IR, pistas y dibujo (`mdr-measure`, `mdr-place`), con vuelta a `classic`.           |
| 7.4  | Analizador.                                                                                   |
| 7.5  | Motores `serpentine`, `flywheel`, `hub`, `bento` y pulido.                                    |
| 7.6  | Motor `layered` con `elkjs` y rutas.                                                          |
| 7.7  | Criterio de elección: medidas, galería ciega, calibración, `--verbose` y `doctor`.            |
| 7.8  | Corpus, pruebas de integración, banco de pruebas, documentación, ejecutable y versión.        |
| 7.9  | Evaluación de cierre y decisiones sobre el trabajo aplazado (§10).                            |

## 9. Riesgos y mitigaciones

| Riesgo                                                                                      | Impacto | Mitigación                                                                                                                                                      |
| :------------------------------------------------------------------------------------------ | :-----: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Una versión nueva de Mermaid cambia las funciones que reciben los layouts o el `LayoutData` |  Medio  | Versión exacta en `package.json`, pruebas de contrato (`mermaid-layout-contract.test.ts`, §7.1) y vuelta automática a `classic` ante cualquier dato inesperado. |
| Mermaid dibuja una arista o etiqueta distinta de lo que el plan supone (recortes, curvas)   |  Medio  | La prueba de concepto (paso 7.1 del plan) fija qué controla el plan y qué no; las pruebas de integración miden el SVG real.                                     |
| Un arquetipo rinde peor que `classic` en un grafo atípico                                   |  Bajo   | `classic` siempre compite y gana en la duda (`MARGEN`, §5.3).                                                                                                   |
| El criterio se ajusta al gusto de una sola persona o a pocos casos                          |  Medio  | Pocas medidas, pares reservados para comprobar, galería reutilizable con más votantes o más diagramas, y `%% @layout:` para decidir a mano.                     |
| El tiempo de conversión crece (medición por ancho de ajuste + `classic` como piso)          |  Bajo   | La puntuación se hace en Node sin dibujar; solo se dibuja el ganador. Límite de tiempo en el criterio 3 del §7.2.                                               |
| Etiquetas con código o palabras muy largas                                                  |  Bajo   | Las mide Mermaid en la misma página y con las mismas fuentes que el PDF; el plan usa esos tamaños tal cual.                                                     |

## 10. Trabajo aplazado

Se registró para decidirlo al cerrar la Fase 7 (paso 7.9). Las decisiones están en el
§10 bis.

1. **Modo `ai` (antigua Fase 3).** La especificación recibida proponía un planificador con un
   modelo de texto ligero que devolviera roles y arquetipo en JSON, cacheado por SHA-256 en la
   carpeta de caché de mdrender, con vuelta a `smart` ante cualquier fallo. **Al terminar el
   modo `smart` se analizará si basta con la interpretación determinista o si conviene alguna
   opción con IA.** Preguntas abiertas para ese momento:
   - proveedor y modelo (la propuesta usaba Gemini con un modelo cuya vigencia hay que
     comprobar, y una `MDRENDER_AI_BASE_URL` «compatible» sin definir con qué API);
   - autorización de red: la propuesta también la habilitaba con `--allow-remote`, que hoy solo
     permite al navegador descargar imágenes y estilos remotos. Enviar las etiquetas de los
     diagramas (contenido del documento) a un tercero es otro permiso y debería pedirse aparte;
   - privacidad: qué se envía y cómo se informa al usuario.
2. **Diagramas de estados** (`stateDiagram-v2`), con su propio corpus.
3. ~~**Aristas a subgrafos anidados** y anidamiento profundo (§4.2).~~ Hecho en 2.24.0
   (§5.1, `bento`). En el corpus, d69 pasa de `classic` a `bento`; d48 y d61 (listas sin
   aristas en subgrafos anidados) siguen en `classic`, porque `bento` las tiende en una fila.
4. ~~**Puentes en los cruces** (§5.2).~~ Hecho en 2.24.0 (§5.8, punto 4).
5. ~~**Marco de los temas con tarjeta.**~~ Hecho en 2.24.0, en los dos modos. En
   `tech_magazine` el diagrama se dibujaba al ancho de la columna, pero se imprime dentro de
   una tarjeta con relleno (`padding: 1.4em`) y su marco (`--diagram-frame`), así que se reducía. Ahora
   se dibuja para el interior de la tarjeta (`DIAGRAM_CARD_EM` en `magazine.ts`, reflejo del
   CSS del tema), y la escala que informa `-v` es la real. Cambia la salida de `classic` en ese
   tema (excepción al invariante 1, decidida por el autor).
6. **Enfoque 1 de la ideación** (Skill que genera Mermaid ya compuesto): está fuera de mdrender.
   Si se hace, que deje sus pistas en comentarios `%% @…` y no en `config:`.

## 10 bis. Cierre de la Fase 7 (paso 7.9, 1-dic-2026)

### Qué quedó en el producto

| Versión | Qué añadió al modo `smart`                                                           |
| :------ | :----------------------------------------------------------------------------------- |
| 2.19.0  | Medir, colocar y dibujar con Mermaid; analizador; cinco motores; criterio calibrado. |
| 2.19.1  | Anillo más alto, con etiquetas en varios renglones.                                  |
| 2.19.2  | Serpentina y hub solo si el diagrama no cabe; ciclos de cuatro en rectángulo.        |
| 2.20.0  | Cajas de un mismo tamaño (§5.5).                                                     |
| 2.21.0  | Paso de forma en el criterio: la retícula (§5.6).                                    |
| 2.22.0  | Subgrafos vecinos como un solo bloque (§5.7).                                        |
| 2.23.0  | Orden de lectura, signos pequeños y rótulos libres (§5.8).                           |

### Cómo se evaluó: cinco rondas de galería ciega

| Ronda | Pares | Qué se comparó                                                | Resultado                                           |
| :---: | ----: | :------------------------------------------------------------ | :-------------------------------------------------- |
|   1   |    49 | `classic`, girado y `smart` (banco de pruebas y casos reales) | Base de la regla escalonada (§5.4)                  |
|   2   |    36 | Los motores de 7.5 y 7.6 frente a `classic`                   | Recalibración (§5.4)                                |
|   3   |    92 | Boceto de la descripción del autor frente a `smart` 2.19      | El boceto gana el 72 % de los pares con preferencia |
|   4   |    92 | Optimizador B2 frente a `smart` 2.22                          | Gana el actual: 59 a 24 (9 iguales)                 |
|   5   |    92 | Reglas de la vía A, reparadas por B2, frente a `smart` 2.22   | Gana el actual: 56 a 31 (5 iguales)                 |

Las rondas 3 a 5 usaron los 92 diagramas reales del autor, con sus descripciones de cómo
quería cada uno (docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md).

- **La ronda 3 marcó el techo.** El boceto del autor ganaba por la forma: cajas iguales,
  filas y columnas, bloques y orden.
- **Lo que pidió el autor entró al producto,** de 2.20 a 2.23.
- **Las rondas 4 y 5 compararon los prototipos con ese producto,** y el producto ganó.

### Criterios de aceptación (§7.2)

| Criterio                                                        | Estado                                                                                                                                                                       |
| :-------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. `npm run check` sin `--mermaid-layout`, con su cobertura     | Cumple                                                                                                                                                                       |
| 2. El criterio coincide en ≥ 75 % de los pares reservados       | **No se alcanza.** Entre los dibujos que compiten en el producto (rondas 1 y 2), 71–72 %. Con las cinco rondas, 55 %: el criterio no sirve para juzgar los prototipos (§5.6) |
| 2. Ningún diagrama bajo `MIN_SCALE` salvo que `classic` lo esté | Cumple: es una condición obligatoria                                                                                                                                         |
| 2. Cadenas de 6 o más pasos en serpentina                       | Redefinido en 2.19.2: el autor quiere la cadena como está escrita mientras quepa (letra ≥ 0,75); la serpentina solo cuando no cabe                                           |
| 2. Subgrafos apilados en `bento` del mismo ancho                | Cumple, y desde 2.22.0 también en `classic`                                                                                                                                  |
| 2. Transversales en su zócalo                                   | Cumple (`tests/mermaid-smart.test.ts`)                                                                                                                                       |
| 3. 50 diagramas en `smart` ≤ 2 × `classic`                      | Cumple desde 2.23.1: 1,62 × en el banco y 1,61–1,74 × en el corpus del autor (antes, 1,87 × y 2,57 ×). Ver «Tiempo», abajo                                                   |
| 4. Ejecutable en Windows y Linux                                | Cumple (CI)                                                                                                                                                                  |

### Decisiones

1. **Interpretación determinista; el modo `ai` se aparca.**
   - Las reglas de la vía A ya proponen la estructura que el autor describe (0,85 de parecido
     con sus bocetos), y aun así no ganan al `smart` actual (ronda 5). Lo que falta está en la
     ejecución del dibujo, no en entender el diagrama.
   - Por eso un modelo, externo o local, no tiene hoy qué aportar. Además, el modo `ai`
     obligaba a resolver la red, el proveedor y la privacidad (§10, punto 1).
   - **Se reabre si** aparece un tipo de diagrama, o un corpus, donde las reglas no acierten la
     estructura. La introducción a modelos locales pequeños queda en la ideación (§2.5).
2. **Los prototipos A y B2 no entran al producto.** Quedan en `docs/prototipos/` (`reglas/`,
   `optimizador/`, `techo/`). El realizador de bocetos es la pieza reutilizable si se retoman.
3. **El criterio se mantiene** (retícula → compacto → centrado; desde 2.24.0, con la letra
   claramente mayor por delante). Solo decide entre los
   candidatos del producto (`classic`, girado y motores), donde se calibró. No debe usarse
   para elegir dibujos de motores nuevos sin una galería que lo valide.

### Tiempo (2.23.1)

En el corpus del autor, `smart` tardaba 2,57 veces lo que `classic`. Se aceleró sin cambiar
ninguna elección ni ninguna escala en los 92 diagramas:

1. **Igualar solo lo que puede ganar** (`EVEN_REACH` = 0,1). `classic` se iguala siempre. El
   girado y el del motor solo se igualan si, sin igualar, ya ganan o pierden por poco. Si
   pierden por una condición obligatoria, si quedan menos compactos o menos en retícula por
   más de `EVEN_REACH`, o si empatan (el vigente gana un empate), se quedan como están.
2. **Retocar solo lo que se usa.** Los intentos de autofit se dibujan sin retoques, porque no
   cambian ni el tamaño ni la escala con que autofit elige. Se retoca solo el que conserva.
3. **Una sola lectura del SVG.** Los retoques, los marcos y `FILL_PROBE` corren sobre el mismo
   SVG leído una vez (`onSvg`), en lugar de cinco.
4. **El motor en otra pestaña.** El motor `smart` mide, planea y dibuja en una segunda página
   del navegador, mientras en la primera se igualan `classic` y el girado.
5. **Mediciones más rápidas.** Antes de comparar dos aristas punto a punto, o una arista con las
   cajas, se descartan los pares cuyos rectángulos ni se tocan. Los resultados son idénticos.

**Resultado:** 1,61–1,74 × en el corpus (tres corridas) y 1,62 × en el banco. Un recorte se
descartó porque cambiaba la elección: no dibujar el girado cuando `classic` imprime al 100 %
cambiaba 5 diagramas, de un girado al 51–60 % a `classic` al 100 %. Queda como pregunta para
el criterio, no como optimización.

### Pendiente de decisión del autor

1. ~~**El tiempo en documentos reales.**~~ Resuelto en 2.23.1: el autor eligió acelerarlo (ver
   «Tiempo», arriba).

2. **`smart` por omisión en algún tema.** Hoy es opcional en todos (`mermaidLayout: classic`
   por omisión).

   Recomendación: activarlo en `antigravity`, el tema que usa el autor, una vez resuelto el
   tiempo. En el corpus, la letra de `smart` es de 0,88 de media, y ninguno baja de 0,51 (la
   condición obligatoria pide 0,5).

3. **El orden del trabajo aplazado** (§10). Recomendación:
   1. ~~**El tiempo**~~ (hecho en 2.23.1).
   2. ~~**El marco de `tech_magazine`**~~ (hecho en 2.24.0).
   3. ~~**Aristas a subgrafos anidados**~~ (hecho en 2.24.0).
   4. ~~**Puentes en los cruces**~~ (hecho en 2.24.0).
   5. **Diagramas de estados:** necesitan su propio corpus.

## 11. Registro de revisión

Cambios respecto de la especificación recibida (commit `de16d9e`):

| Tema                     | Original                                                                 | Revisado                                                                                                                                 | Motivo                                                                                                           |
| :----------------------- | :----------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| Dibujo                   | SVG propio (`emit-svg.ts`) que imita la estructura de Mermaid            | Layouts propios registrados en Mermaid (`mdr-measure`, `mdr-place`); dibuja Mermaid                                                      | Decisión del autor. Conserva formas, estilos y aspectos sin reimplementarlos; probado en Chromium con 12.1.0.    |
| Extracción               | `getDiagramFromText` y lectura de `diag.db`                              | Datos que Mermaid entrega al layout (`LayoutData`), con tamaños ya medidos                                                               | Es la misma estructura que usan los layouts de Mermaid y trae las medidas; `diag.db` cambia más entre versiones. |
| Medición de texto        | Medición propia y ajuste de líneas balanceado, por forma                 | Tamaños que da `insertNode` por ancho de ajuste                                                                                          | Mermaid ya sabe cuánto ocupa cada forma; repetirlo era duplicar su lógica.                                       |
| `NodeShape`              | Enumeración propia de 11 formas                                          | Nombre de forma de Mermaid + funciones auxiliares                                                                                        | Mermaid 12 tiene más de 40 formas y alias (`cylinder`/`cyl`).                                                    |
| Alcance                  | `flowchart` y `stateDiagram`                                             | Solo `flowchart`/`graph`                                                                                                                 | Decisión del autor; no hay corpus de estados.                                                                    |
| Modo `ai`                | Corte 2 con `--mermaid-ai-model`, caché, credenciales y `--allow-remote` | Aplazado (§10)                                                                                                                           | Decisión del autor. Además, `--allow-remote` no debería autorizar el envío de contenido a un tercero.            |
| `elkjs`                  | Dependencia directa                                                      | Igual, en Node para `layered`                                                                                                            | La copia de ELK dentro de `mermaid.min.js` no está expuesta.                                                     |
| Versión de Mermaid       | Sin mención                                                              | Versión exacta y pruebas de contrato                                                                                                     | `^12.1.0` acepta versiones menores que podrían cambiar las funciones de dibujo.                                  |
| Elección de candidatos   | Se dibuja cada candidato; elección por escala                            | Puntuación en Node; solo se dibujan los mejores; `classic` compite con un criterio de varias medidas calibrado con el autor (§5.3, §5.4) | Más rápido, y «mejor» definido con medidas y no solo con la escala. Decisión del autor.                          |
| Marco de `tech_magazine` | Descontarlo solo en `smart`                                              | Hecho en 2.24.0 para ambos modos (§10)                                                                                                   | Descontarlo solo en `smart` haría que los dos modos midan distinto; corregir `classic` rompe el invariante 1.    |
| Fórmulas                 | LaTeX (`$…$`) en el texto                                                | Texto plano                                                                                                                              | Se lee en GitHub y en cualquier visor; mdrender las dibujaría, pero no hacen falta.                              |
| Referencias a líneas     | «`mermaid-style.ts` línea 306»                                           | Nombres de funciones                                                                                                                     | Los números de línea cambian con cualquier edición.                                                              |
| Criterio de tiempo       | —                                                                        | `smart` ≤ 2 × `classic` en 50 diagramas                                                                                                  | La Fase 6 del plan maestro fija un objetivo de rendimiento; el modo nuevo no debe romperlo sin medirlo.          |
| Rutas y pulido           | Módulos aparte (`routing.ts`, `polish.ts`)                               | Cada motor traza sus rutas; `layered` usa las de ELK, prolongadas hasta el borde de la forma                                             | Las rutas dependen de la geometría de cada motor; un módulo común solo repartía esa lógica (paso 7.6).           |

## 12. Prueba de concepto (paso 7.1)

Script: [`docs/prototipos/mermaid_layout/poc.mts`](prototipos/mermaid_layout/poc.mts).
Resultados por caso: [`resultados.md`](prototipos/mermaid_layout/resultados.md). Galería
`classic` frente a `smart`, tal como se imprimiría:
[`galeria.png`](prototipos/mermaid_layout/galeria.png).

Registra `mdr-measure` y `mdr-place` sobre Mermaid 12.1.0 con un motor desechable (serpentina
para cadenas, capas para el resto). Lo compara con el `renderMermaid` real, autofit incluido, en
los 17 diagramas de flujo de `mermaid-autofit.md` y en tres casos sintéticos: formas y estilos
del autor; aristas de todo tipo y subgrafos; aspecto `handDrawn`.

**Veredicto: el contrato se sostiene.** Se sigue con el paso 7.2.

### 12.1 Confirmado

- **Medición estable.** Dos pasadas de `mdr-measure` dan exactamente el mismo grafo medido en
  los 20 casos.
- **Mermaid dibuja lo que dice el plan.** Cada nodo queda en la posición del plan con el tamaño
  medido, y cada subgrafo con el tamaño del plan. Probado con rectángulos, rombos, estadio,
  paralelogramo, hexágono, subrutina, bandera, círculo, cilindro y `@{ shape: doc }`.
- **Aristas.** Todas se dibujan, también las invisibles. Se recortan contra el borde real de
  cada forma (también las inclinadas y redondas) y contra el borde de los subgrafos. Las que
  tienen flecha la llevan; las `---` no. Mermaid aplica sus estilos: punteada, gruesa,
  `linkStyle`. Respeta la interpolación por arista (`edge.curve = "rounded"`).
- **Etiquetas de arista**, en la posición del plan (7 de 7).
- **Acabado intacto.** `finishDiagram` aplica degradados, redondea los polígonos y pone la banda
  a todos los subgrafos (7 de 7). También se ven `classDef` y `style`.
- **PDF vectorial.** La galería impresa a PDF no tiene ninguna imagen rasterizada.
- **La serpentina cumple el objetivo.** Las cadenas de 6 a 8 pasos se imprimen a la misma
  escala (1,00) con un 47–53 % menos de alto: caso 1, 656 → 349 px; 4, 486 → 247; 5, 486 → 229;
  6, 571 → 261. El objetivo inicial era un 35 %.
- **Tiempo.** Medir dos veces y dibujar cuesta 50–230 ms por diagrama, frente a 1,0–2,1 s de
  `classic` con autofit. No es una comparación exacta: `renderMermaid` abre su página y carga
  Mermaid en cada llamada. Pero el costo de `smart` es chico frente al del piso `classic`.

### 12.2 Reglas que debe cumplir el plan

1. **Cada arista lleva al menos 3 puntos**, y el primero y el último son los centros de sus
   extremos. `insertEdge` descarta esos dos puntos y los reemplaza por la intersección con la
   forma en dirección al segundo y al penúltimo. Con dos puntos falla.
2. **La posición de cada etiqueta va en el plan** (`edge.x`, `edge.y`); Mermaid no la calcula.
   Además le suma a `y` la mitad del margen de título de subgrafo (`subGraphTitleMargin`, arriba
   más abajo), así que el plan se lo resta.
3. **Subgrafos:** `insertCluster` dibuja el rectángulo centrado en `x`, `y` con el ancho y el
   alto dados, pero lo ensancha si el título no cabe. El plan debe darle al menos el ancho del
   título más su relleno.
4. **Medición:** el tamaño del título de un subgrafo se obtiene con `insertCluster` y tamaño
   cero (`labelBBox`); el de las etiquetas de arista, con `insertEdgeLabel` (`edge.width`,
   `edge.height`).
5. **La configuración de Mermaid debe ser la misma en `classic` y en `smart`.** Hoy
   `mermaidConfig` es privada en `src/render/mermaid.ts`; el paso 7.3 la exporta para no
   duplicarla, como hizo la prueba.
6. **Una ruta que ya termina en los bordes se dibuja tal cual** (`insertEdge` con
   `skipIntersect`). Es el caso de las rutas de ELK. Si además se le agregan los centros, el
   recorte de Mermaid repite el punto de borde, el último tramo queda de longitud cero y la
   flecha sale torcida: se vio en la segunda iteración (§12.5). Cada arista del plan dice cuál de
   los dos casos es (`exact`).

### 12.3 Descartado o limitado

- **Igualar el tamaño de nodos con un ancho dado a `insertNode`:** no es fiable. El ancho se
  toma como ancho de ajuste del texto y se le vuelve a sumar el relleno: 3 de 8 nodos salieron
  más anchos de lo pedido. En 2.20.0 se resolvió con un tamaño mínimo para la etiqueta, en CSS
  (§5.5).
- **`handDrawn`:** el modo `smart` funciona, pero con tres diferencias. Son las mismas en
  `classic`, salvo la primera:
  - el trazo agranda unos 4 px la caja de los subgrafos;
  - los nodos usan la clase `rough-node` en lugar de `node`, así que `FILL_PROBE` y
    `finishDiagram` no les ponen degradados;
  - los subgrafos se dibujan como trazos y no como `rect`, así que no reciben la banda de
    título.

  Afecta a los estilos de [`IDEAS_ESTILOS_MERMAID.md`](IDEAS_ESTILOS_MERMAID.md), no a esta
  fase.

- **El motor desechable de capas** imprimió peor que `classic` en los casos 3, 7, 9, 12 y 15, y
  en uno de los sintéticos. Al cambiarlo por ELK (§12.5), solo siguen peor los diagramas con
  subgrafos (casos 7, 8 y 17, y dos sintéticos), que aún usan el motor desechable. Confirma
  dos cosas: el piso `classic` (§5.3) es necesario, y `bento` es parte del grueso del trabajo.
  El caso 7, tres subgrafos sin aristas puestos en una fila, motivó el ajuste de `bento` en el
  §5.1.

### 12.4 Ajustes a los pasos siguientes

- **7.3:** exportar la configuración de Mermaid compartida; los layouts de página y las reglas
  del §12.2 tal como en la prueba, con pruebas de contrato que las cubran (posiciones, tamaños,
  recorte, flechas, etiquetas, bandas).
- **7.5:** `bento` reparte en retícula los subgrafos sin aristas; igualar nodos hermanos queda
  fuera.
- **7.6:** el router calcula la posición de las etiquetas. Con ELK, rutas `exact` (§12.2,
  regla 6), y el motor empieza desde la configuración que se probó en `poc.mts` (§12.5).

### 12.5 Segunda iteración: casos reales y motores más cercanos al plan

A pedido del autor, la prueba se repitió con cinco diagramas de uso real:
[`casos-reales.md`](prototipos/mermaid_layout/casos-reales.md),
[`resultados-casos-reales.md`](prototipos/mermaid_layout/resultados-casos-reales.md) y
[`galeria-casos-reales.png`](prototipos/mermaid_layout/galeria-casos-reales.png). El script acepta
ahora cualquier archivo Markdown (`npx tsx docs/prototipos/mermaid_layout/poc.mts archivo.md`).

Con el motor desechable de capas, ninguno mejoraba. Para que la prueba diga algo útil, se le
agregaron versiones mínimas de los motores del plan:

- **`layered` con `elkjs` en Node** (paso 7.6): rutas ortogonales y posición de etiquetas de
  ELK, para los grafos sin subgrafos.
- **`flywheel`** (paso 7.5), con la regla 3 del §4.4.
- **Búsqueda de candidatos** (§5.3): ancho de ajuste de Mermaid, 200 y 300 px; eje escrito y
  transpuesto en `layered`; proporción del anillo 1,0, 1,25 y 1,5 en `flywheel`. Se puntúa en
  Node y se dibuja solo el mejor.

El contrato se cumple en los cinco casos: posiciones, tamaños, recorte, flechas y etiquetas.
Resultado:

| Caso                                    | Motor elegido   | Escala classic → smart | Alto classic → smart | Con el piso anterior (solo escala) |
| :-------------------------------------- | :-------------- | :--------------------: | :------------------: | :--------------------------------- |
| R1. Plan de bloques con dos decisiones  | `layered` (ELK) |      0,86 → 0,75       |      949 → 949       | `classic`                          |
| R2. Cierre de RG01 con decisión         | `layered` (ELK) |      0,94 → 0,94       |      949 → 949       | Iguales                            |
| R3. Ciclo de entrenamiento              | `flywheel` (6)  |      1,00 → 0,61       |      939 → 406       | `classic`                          |
| R4. Bloque residual con ramas punteadas | `layered` (ELK) |      1,00 → 1,00       |      751 → 751       | Iguales                            |
| R5. Árbol de causas                     | `layered` (ELK) |      0,81 → 0,81       |      498 → 442       | `smart` (−11 % alto)               |

Lo que enseñan:

1. **En los diagramas reales, `classic` ya rinde bien.** Mermaid 12 dibuja con ELK, y el
   autofit elige ancho de ajuste y eje. Con las reglas actuales, el modo `smart` solo mejora R5.
   El potencial está en las cadenas largas (serpentina, −47 a −53 % de alto) y en los ciclos.
2. **El cuello de botella de R1 y R2 no es la topología, sino el tamaño de las cajas.** Las
   etiquetas son largas y los rombos de decisión crecen con el texto en las dos dimensiones. En
   R1 el rombo «Piloto de cobertura del sorteo por tramos» ocupa casi un cuarto del alto.
   Ningún motor de posiciones lo resuelve.
3. **El anillo de R3 muestra el ciclo de entrenamiento como lo que es,** con un 57 % menos de
   alto, pero con la letra al 61 %: las etiquetas largas de las aristas lo ensanchan. El piso del
   §5.3, que solo mira la escala, lo descarta.
4. **ELK en Node funciona como se planeó.** Sus rutas y la posición de sus etiquetas pasan
   directamente al plan. En el banco de pruebas, ningún diagrama de flujo sin subgrafos queda
   por debajo de `classic`; los casos 2 y 15 suben de escala (0,86 → 1,00 y 0,96 → 1,00) y los
   casos 9 y 13 bajan de alto (486 → 426 y 209 → 145 px). R1 queda por debajo de `classic`:
   habrá que comparar la configuración de ELK con la que usa Mermaid (paso 7.6).

Decisiones abiertas que salen de aquí (se resuelven antes del paso 7.5):

- ~~**Piso para los arquetipos que cambian la forma**~~ **Resuelto:** el piso por escala se
  reemplaza por el criterio del §5.3. El anillo compite como cualquier candidato: la medida de
  retornos premia cerrar el ciclo frente a la legibilidad que pierde. Además,
  `%% @archetype: flywheel` lo fuerza con solo las condiciones obligatorias.
- **Rombos de decisión compactos:** una opción para dibujar las decisiones con una forma de
  menor alto, que ataque el problema de R1 y R2. Cambia la forma que eligió el autor, así que
  sería opcional; encaja mejor con los estilos de diagrama
  ([`IDEAS_ESTILOS_MERMAID.md`](IDEAS_ESTILOS_MERMAID.md)) que con este modo.
