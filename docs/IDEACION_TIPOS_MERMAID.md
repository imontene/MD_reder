---
title: Ideación — ¿Está mdrender preparado para todos los tipos de diagrama Mermaid?
subtitle: Revisión de los 34 tipos y 81 ejemplos de la galería oficial, y propuestas de mejora
author: mdrender
date: 2026-12-01
---

> **Estado: ideación abierta.** Nada de esto está decidido ni implementado. Se deja fuera, a
> propósito, la composición de los diagramas de flujo (autofit, modo `smart`, galería ciega), que
> ya se trabajó en [`ESPECIFICACION_MERMAID_LAYOUT.md`](ESPECIFICACION_MERMAID_LAYOUT.md).

## 1. Pregunta y alcance

**Pregunta:** ¿mdrender está preparado para todos los tipos de diagrama Mermaid de la galería
oficial ([mermaid.js.org/syntax/all-examples](https://mermaid.js.org/syntax/all-examples.html):
34 tipos, 81 ejemplos)? ¿Qué se puede mejorar?

«Preparado» tiene aquí tres niveles:

1. **Sintaxis:** el diagrama se dibuja sin error.
2. **Legibilidad:** el texto se imprime a un tamaño que se puede leer en A4/Letter.
3. **Acabado:** el diagrama respeta el tema de página (claro y oscuro), los íconos aparecen y el
   aspecto es coherente con el resto de los diagramas.

## 2. Método

- mdrender 2.24.0 (rama `main` al 1-dic-2026), Mermaid 12.1.0 (versión fijada en `package.json`).
- El Markdown de la galería, tal cual, convertido a HTML y PDF con los temas `antigravity`
  (por defecto), `dark`, `tech_magazine` y `preprint`.
- Cada figura capturada desde el HTML y revisada a ojo en hojas de contacto (claro y oscuro), y
  medida: tamaño natural del SVG frente al impreso.
- Inspección del SVG en los casos dudosos (CSS que Mermaid incrusta en cada tipo).

## 3. Veredicto corto

| Nivel       | Resultado                                                                                                                                                                                                                       |
| :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sintaxis    | **Sí. 81 de 81 se dibujan sin error**, incluidos todos los tipos beta recientes (`ishikawa`, `venn`, `treeView`, `wardley`, `cynefin`, `railroad-*`, `swimlane`, `usecase`, `eventmodeling`). Mermaid 12.1.0 ya los trae todos. |
| Legibilidad | **A medias.** 5 diagramas se imprimen por debajo del 50 % en el tema por defecto, 6 en `tech_magazine` y 10 en `preprint`. Otros (Wardley, Packet) quedan por encima del umbral pero con letra diminuta.                        |
| Acabado     | **No del todo.** Hay fallos claros de color en el tema por defecto (torta, barras), diagramas que desaparecen en tema oscuro (Sankey, TreeView) e íconos que no se cargan (Font Awesome, paquetes Iconify).                     |

En resumen: **mdrender acepta todo lo que Mermaid 12.1 sabe dibujar, pero solo los diagramas de
flujo (y en menor medida secuencia y estados) recibieron trabajo propio.** Los demás pasan «tal
como Mermaid los entrega», y ahí aparecen los problemas.

## 4. Resultado por tipo

✅ bien · ⚠️ funciona con defectos · ❌ defecto que impide leerlo en algún tema.
«Escala» es la del PDF por defecto cuando hay aviso; si no, la del HTML (columna de 796 px).

| #   | Tipo            | Estado | Observaciones                                                                                                      |
| :-- | :-------------- | :----: | :----------------------------------------------------------------------------------------------------------------- |
| 1   | Flowchart       |   ⚠️   | Composición ya trabajada (fuera de alcance). El ícono `fa:fa-car` no aparece: no se carga Font Awesome.            |
| 2   | C4              |   ⚠️   | Contexto al **38 %** en PDF. Colores azules fijos de C4: no sigue el tema de página ni el oscuro.                  |
| 3   | Ishikawa        |   ✅   | Bien en claro y oscuro.                                                                                            |
| 4   | Kanban          |   ✅   | Bien. Los enlaces `ticketBaseUrl` se conservan.                                                                    |
| 5   | Class           |   ⚠️   | `direction LR` → **42 %**. Un giro a `TB` (como el de los flujos) lo resolvería.                                   |
| 6   | Sequence        |   ✅   | Bien (ya tiene `mirrorActors: false` y acabado propio).                                                            |
| 7   | Pie             |   ❌   | En `antigravity` las porciones salen casi blancas y la leyenda es ilegible (ver §5.1). En oscuro se ve.            |
| 8   | User Journey    |   ⚠️   | Muy ancho: **39 %** (compra online) y 61 %. Sin dirección que girar.                                               |
| 9   | Mindmap         |   ⚠️   | Los `::icon(fa …)` no aparecen. Por lo demás bien.                                                                 |
| 10  | Requirement     |   ✅   | Bien.                                                                                                              |
| 11  | Radar           |   ⚠️   | Las curvas salen en tonos casi iguales (derivados del mismo `primaryColor`); cuesta distinguir Alice de Bob.       |
| 12  | State           |   ⚠️   | `direction LR` con estado compuesto → 66 %. Mismo caso que Class.                                                  |
| 13  | ER              |   ✅   | Bien (81 %).                                                                                                       |
| 14  | Git Graph       |   ✅   | Bien.                                                                                                              |
| 15  | Architecture    |   ⚠️   | Íconos en azul fijo. En «Web App» dos servicios quedan superpuestos (`Website`/`Mobile App`): defecto de Mermaid.  |
| 16  | XY Chart        |   ⚠️   | En `antigravity` las barras son de un melocotón muy pálido, casi invisibles sobre blanco (§5.1).                   |
| 17  | Sankey          |   ❌   | **En oscuro los flujos desaparecen** (§5.2). El de energía tiene etiquetas encimadas: lienzo fijo de 600×400.      |
| 18  | Gantt           |   ⚠️   | Bien en claro. En oscuro, `excludes weekends` pinta franjas amarillas muy llamativas.                              |
| 19  | Timeline        |   ⚠️   | Hoja de ruta al **47 %**.                                                                                          |
| 20  | Quadrant        |   ✅   | Bien.                                                                                                              |
| 21  | Packet          |   ⚠️   | 78 % sobre una letra base ya pequeña: números de bit ilegibles en papel.                                           |
| 22  | Block           |   ✅   | Bien.                                                                                                              |
| 23  | Treemap         |   ✅   | Bien.                                                                                                              |
| 24  | Use Case        |   ⚠️   | Bien en claro. En oscuro la etiqueta de la arista «collaborates with» queda en una caja blanca.                    |
| 25  | Event Modeling  |   ⚠️   | **45 %**; texto de las tarjetas ilegible.                                                                          |
| 26  | Venn            |   ⚠️   | Etiquetas de intersección encimadas y título con comillas literales (`"…"`): ambos de Mermaid.                     |
| 27  | TreeView        |   ❌   | **En oscuro el texto es negro sobre negro** (§5.2). Íconos `logos:` y `material-icon-theme` salen como «?» (§5.3). |
| 28  | Wardley         |   ⚠️   | Lienzo fijo 1100×800 → 72 %, con letra base pequeña: casi ilegible. En oscuro, panel gris distinto del fondo.      |
| 29  | Cynefin         |   ✅   | Bien; algunas etiquetas de transición se montan sobre las curvas.                                                  |
| 30  | Railroad (IR)   |   ✅   | Bien. Alternativas largas (dígitos) se apilan muy altas.                                                           |
| 31  | Railroad (EBNF) |   ✅   | Bien.                                                                                                              |
| 32  | Railroad (ABNF) |   ✅   | Bien.                                                                                                              |
| 33  | Railroad (PEG)  |   ✅   | Bien.                                                                                                              |
| 34  | Swimlane        |   ⚠️   | `LR` → 64 %. Es casi un diagrama de flujo, pero el autofit no lo reconoce (solo `flowchart`/`graph`).              |

Cuenta: 14 ✅, 17 ⚠️, 3 ❌ (torta, Sankey, TreeView).

## 5. Hallazgos, agrupados por causa

### 5.1 La paleta Anti-Gravity no cubre los gráficos de datos

`mermaidThemeVariables()` (`src/render/antigravity.ts`) define bien los colores de nodos,
subgrafos, actores y notas, pero nada de las **paletas por serie**: `pie1…pie12`, `cScale0…11`,
`xyChart.plotColorPalette`, `git0…7`, `quadrant*`, ni las de `radar`/`venn`. Con el tema `base`,
Mermaid las deriva de `primaryColor`, que en Anti-Gravity es `accentSoft` (un azul muy claro): el
resultado son porciones casi blancas en la torta, barras melocotón casi invisibles en XY y curvas
de radar del mismo tono.

**Idea:** añadir a los tokens de Anti-Gravity una paleta categórica de 8–12 colores (validada en
claro y oscuro, con contraste suficiente contra `canvas`) y volcarla en todas esas variables. Es el
arreglo más barato y el de más impacto visible: el tema por defecto es justamente el afectado.

### 5.2 CSS fijo de Mermaid que rompe el tema oscuro

Algunos tipos traen colores o mezclas escritos a mano que no dependen de `themeVariables`:

| Tipo     | CSS de Mermaid                                                                  | Efecto en oscuro                                           |
| :------- | :------------------------------------------------------------------------------ | :--------------------------------------------------------- |
| Sankey   | `.link { mix-blend-mode: multiply }`                                            | Los flujos se multiplican con el fondo negro: desaparecen. |
| TreeView | `.treeView-node-label { fill: black }`, `.treeView-node-line { stroke: black }` | Texto y líneas invisibles.                                 |
| Use Case | fondo de etiqueta de arista blanco                                              | Caja blanca suelta.                                        |
| Gantt    | franjas de días excluidos en amarillo                                           | Rayas muy llamativas.                                      |
| Wardley  | fondo de lienzo gris propio                                                     | Recuadro gris sobre la página.                             |

**Idea:** un bloque de `themeCSS` **solo para temas oscuros** (mdrender ya pasa `MERMAID_THEME_CSS`
a Mermaid; bastaría con concatenar otro según `darkMode`): `mix-blend-mode: normal` (o `screen`) en
`.link` de Sankey, `fill`/`stroke` del color de tinta en TreeView, fondo de etiquetas de arista y
de días excluidos tomados de los tokens. Conviene acompañarlo de una prueba de contraste automática
(§5.6).

### 5.3 Íconos: ni Font Awesome ni paquetes Iconify

Tres sintaxis de la galería dependen de íconos y ninguna funciona hoy:

- `fa:fa-car` en flujos y `::icon(fa fa-book)` en mapas mentales: Mermaid escribe
  `<i class="fa fa-car">`, pero la página no carga Font Awesome, así que no se ve nada.
- `icon(logos:react)` y `defaultIconPack: material-icon-theme` en TreeView: salen como «?».
- Los íconos de Architecture sí salen porque son los internos de Mermaid (`cloud`, `database`,
  `server`, `disk`, `internet`), pero nada más allá de esos cinco.

mdrender es una herramienta **sin conexión** (también se distribuye como ejecutable SEA), así que
cargar íconos desde la red no es opción. **Ideas, de menos a más:**

1. Documentar que los íconos no están soportados y avisar con un diagnóstico cuando se usan
   (detectar `fa:`, `::icon(`, `icon(` en la fuente). Coste casi nulo.
2. Empaquetar un subconjunto de Iconify (p. ej. `@iconify-json/fa6-solid` y `logos`, solo los
   íconos usados) y registrarlo con `mermaid.registerIconPacks()` en `openMermaidPage`. Para
   `fa:fa-*` en etiquetas HTML habría que, además, sustituir los `<i class="fa …">` por el SVG del
   paquete (Font Awesome como fuente web no sirve: pesa y su licencia exige atribución).
3. Opción `--mermaid-icons <dir>` para que el autor aporte sus propios JSON de Iconify.

Este punto enlaza con la idea aparcada de `--iconPacks` en
[`IDEAS_ESTILOS_MERMAID.md`](IDEAS_ESTILOS_MERMAID.md) §2.

### 5.4 Legibilidad: el autofit solo mira los diagramas de flujo

`flowchartHeader()` (`src/render/mermaid-fit.ts`) solo reconoce `flowchart`/`graph`. Todo lo
demás se dibuja una vez y se encoge a la columna. Los peores casos:

| Diagrama                                   | PDF (antigravity) | ¿Qué palanca tiene?                                    |
| :----------------------------------------- | :---------------: | :----------------------------------------------------- |
| C4 Context                                 |       38 %        | Ninguna simple (`c4ShapeInRow`, `c4BoundaryInRow`).    |
| Journey (compra online)                    |       39 %        | Ninguna: crece en horizontal con cada tarea.           |
| Class (`direction LR`)                     |       42 %        | **Girar a `TB`**.                                      |
| Event Modeling (cross-system)              |       45 %        | Ninguna simple.                                        |
| Timeline (hoja de ruta)                    |       47 %        | `timeline.disableMulticolor`, ancho de sección.        |
| Swimlane (`LR`)                            |       64 %        | **Girar a `TB`**.                                      |
| State (`direction LR`)                     |       66 %        | **Girar a `TB`**.                                      |
| Wardley, Sankey, XY, Quadrant, Radar, Venn |    lienzo fijo    | **Darles el ancho de la columna en la configuración.** |

**Ideas:**

1. **Extender el giro de eje** (`--mermaid-flip auto`) a `classDiagram`, `stateDiagram-v2`,
   `erDiagram`, `requirementDiagram` (todos aceptan `direction`) y a `swimlane-beta LR|TB`. La
   maquinaria ya existe (`withDirection`, `chooseCandidate`); falta reconocer la cabecera y la línea
   `direction` de cada tipo. Sin modo `smart`, solo el giro y el ancho de ajuste de texto.
2. **Dimensionar los gráficos de lienzo fijo a la columna.** Sankey (600×400), XY (700×500),
   Quadrant (500×500), Radar (700×700), Venn (800×450) y Wardley (1100×800, o el `size` del autor)
   se dibujan a un tamaño fijo en píxeles y luego se escalan, arrastrando el texto. Pasar en la
   configuración `width = widthPx` (y un alto proporcional) haría que el texto salga al tamaño del
   cuerpo. Wardley necesita además subir su tamaño de letra, que es muy pequeño de origen.
3. **Medir la letra impresa, no la escala.** El aviso actual («printed at N % of its size») salta
   por debajo del 50 % de escala, pero un Wardley al 72 % o un Packet al 78 % ya son ilegibles
   porque su letra base es pequeña. Medir el tamaño impreso del texto más pequeño (algo así hace ya
   `mermaid-score.ts` para los flujos) daría un aviso más honesto para todos los tipos.
4. Para lo que no tiene palanca (C4, Journey, Event Modeling), la salida razonable en un PDF es
   **rotar la figura a una página apaisada** cuando no cabe legible en vertical. Es una idea más
   grande (afecta la paginación), pero cubre todos los tipos de una vez.

### 5.5 El acabado de mdrender no llega a los tipos nuevos

`finishDiagram()` y `MERMAID_THEME_CSS` (`src/render/mermaid-style.ts`) redondean esquinas,
aplican transparencia y degradado a `.node …`, `.cluster rect`, `rect.actor` y `rect.note`. Eso
cubre flujos, secuencias, estados y en parte clases, pero no Kanban, Ishikawa, Use Case, Event
Modeling, Swimlane, Cynefin ni Railroad, que usan sus propias clases. El resultado es correcto,
pero dos documentos con un flujo y un swimlane «del mismo estilo» no se ven iguales.

**Idea:** una tabla de selectores por tipo (qué es «caja», qué es «grupo») para extender el
acabado, empezando por Swimlane (que es casi un flujo) y Use Case. Encaja con la arquitectura de
«estilo = paquete» de `IDEAS_ESTILOS_MERMAID.md` §6.

### 5.6 Pruebas y documentación

- **No hay pruebas para los tipos nuevos.** Las pruebas de Mermaid (`tests/mermaid*.test.ts`) se
  centran en flujos. Propuesta: un fixture con los 81 ejemplos de la galería y una prueba de humo
  que verifique que todos se dibujan sin error en `antigravity` y `dark`. Una segunda prueba, más
  ambiciosa, que mida el contraste entre el texto y el fondo de cada SVG en oscuro habría atrapado
  los fallos de §5.2.
- **Actualizar Mermaid es la vía principal de soporte de tipos nuevos.** Mermaid está fijado en
  `12.1.0` exacto. Un fixture como el anterior convertiría cada actualización en algo verificable.
- **El README** dice «flujo, secuencia, clases, estados, ER, Gantt, torta, mapa mental…». Podría
  decir que se soportan los 34 tipos de Mermaid 12.1 y señalar las limitaciones (íconos, tipos
  beta).

### 5.7 Defectos de Mermaid (no de mdrender)

Para no perseguirlos aquí: servicios superpuestos en Architecture, etiquetas encimadas en Venn y
en el Sankey de energía, comillas literales en el título de Venn, etiquetas de Cynefin sobre las
curvas. Se pueden reportar aguas arriba; mdrender, como mucho, puede dar más lienzo (§5.4.2), lo que
alivia el Sankey.

## 6. Hoja de ruta propuesta

De menor a mayor esfuerzo; cada paso es independiente.

| Paso | Qué                                                                             | Arregla                         | Esfuerzo |
| :--: | :------------------------------------------------------------------------------ | :------------------------------ | :------: |
|  1   | Paleta categórica en Anti-Gravity (`pie*`, `cScale*`, `xyChart`, `git*`, radar) | Torta, XY, Radar                |   Bajo   |
|  2   | `themeCSS` para oscuro (Sankey, TreeView, Use Case, Gantt, Wardley)             | 2 de los 3 ❌ en oscuro         |   Bajo   |
|  3   | Fixture con los 81 ejemplos + prueba de humo (claro y oscuro)                   | Regresiones futuras             |   Bajo   |
|  4   | Diagnóstico «este diagrama usa íconos que no se pueden cargar»                  | Silencio actual con los íconos  |   Bajo   |
|  5   | Lienzo al ancho de la columna (Sankey, XY, Quadrant, Radar, Venn, Wardley)      | Letra encogida, Sankey encimado |  Medio   |
|  6   | Giro de eje para Class, State, ER, Requirement y Swimlane                       | 42–66 % → legible               |  Medio   |
|  7   | Aviso por tamaño de letra impresa en vez de escala                              | Wardley, Packet                 |  Medio   |
|  8   | Íconos Iconify empaquetados (+ sustitución de `fa:`)                            | Flujo, Mindmap, TreeView        |   Alto   |
|  9   | Acabado mdrender por tipo (selectores)                                          | Coherencia visual               |   Alto   |
|  10  | Figura en página apaisada cuando no cabe legible                                | C4, Journey, Event Modeling     |   Alto   |

Los pasos 1–4 son «quick wins»: juntos eliminan los tres ❌ (salvo los íconos de TreeView) y dejan
una red de seguridad para lo que venga.

## 7. Preguntas abiertas para el autor

1. **¿Qué temas importan para los tipos nuevos?** Lo revisado a fondo fue `antigravity` y `dark`;
   `tech_magazine` y `preprint` se dibujaron sin error, pero con columnas más estrechas (6 y 10
   avisos de escala). ¿Se revisan también a ojo?
2. **Íconos:** ¿vale la pena el peso y las licencias de empaquetar Iconify, o basta con avisar?
3. **Giro de eje fuera de los flujos:** ¿se activa con el mismo `--mermaid-flip auto`, o con una
   opción aparte para no cambiar diagramas que hoy se ven «como se escribieron»?
4. **C4:** ¿se respeta su paleta propia (es parte de la notación C4) o se adapta al tema?
5. **Tipos beta:** ¿se documentan como soportados o como «funcionan, sin garantías»? Su sintaxis
   puede cambiar entre versiones de Mermaid.

## 8. Cómo reproducir

```bash
npm ci && npm run build
```

```bash
MDRENDER_BROWSER=/ruta/a/chrome node dist/bin.js all-mermaid-examples.md -v -o galeria.pdf
```

```bash
MDRENDER_BROWSER=/ruta/a/chrome node dist/bin.js all-mermaid-examples.md --theme dark -f html -o galeria-oscura.html
```

`all-mermaid-examples.md` es la galería oficial copiada a Markdown (34 tipos, 81 ejemplos); con
`-v`, mdrender lista los avisos de escala y lo que hizo el autofit en cada flujo.
