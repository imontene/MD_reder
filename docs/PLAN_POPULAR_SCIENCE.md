---
title: Plan de implementación del tema popular_science
subtitle: Un tema de libro de divulgación ilustrado, con un PDF para pantalla y otro para imprenta
author: mdrender
date: 2026-12-02
---

## 1. Objetivo y alcance

Agregar a mdrender un tema integrado para libros de divulgación ilustrados, que no es el tema por
defecto:

| Tema              | Aspecto                                                                                               | Prototipo                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `popular_science` | Libro ilustrado: aperturas a página completa, columna lateral, recuadros de color, notas por capítulo | [`docs/prototipos/popular_science/`](prototipos/popular_science/) |

Desde un único archivo Markdown, el tema produce tres salidas:

| Salida            | Para qué                          | Formato                                                                       |
| ----------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| PDF para pantalla | Leer en una computadora o tableta | PDF en RGB, con enlaces, marcadores e índice con números de página            |
| PDF para imprenta | Entregar a la imprenta            | PDF/X-4: páginas pares con espejo, sangrado, cajas de corte, perfil de salida |
| HTML              | Leer en el navegador              | Lectura continua, sin paginación                                              |

El diseño es el del prototipo tal como está (`libro.pdf`, `popular_science.css` y `libro.md`).
Este plan no cambia el diseño. Define cómo llevarlo al código, en qué orden, con qué pruebas y
con qué criterios de aceptación, y agrega la versión de imprenta, que el prototipo no tiene.

Decisiones ya tomadas:

1. Dos PDF: uno para pantalla (como los demás temas) y uno para imprenta en PDF/X-4.
2. Las notas van al final de cada capítulo.
3. Un único archivo Markdown por libro.
4. Tipografía: Literata para el texto e Inter para el material de apoyo (leyendas, recuadros,
   rótulos, cabeceras).
5. El prototipo se hizo en tamaño carta. Es el tamaño de la primera versión.
6. El libro se imprime en una imprenta local. Todavía no se sabe qué pide esa imprenta: las
   preguntas para hacerle están en la sección 12.
7. Nombre del tema: `popular_science`, en la misma forma que `preprint` y `open_access`.

Fuera de alcance (posibles versiones futuras):

- La cubierta exterior (tapa, lomo y contratapa), que la imprenta pide como archivo aparte y cuyo
  lomo depende del número de páginas y del papel.
- El índice analítico.
- Las referencias cruzadas calculadas («véase la figura 2.3»).
- Las partes («Parte I»).
- Tamaños de página distintos de carta: la geometría queda en variables para agregarlos después.
- La conversión de color a CMYK dentro de mdrender: la hace el sistema de la imprenta (RIP) con el
  perfil que declara el PDF/X-4.
- La validación automática de PDF/X: no hay un validador libre (veraPDF valida PDF/A y PDF/UA, no
  PDF/X).

## 2. Punto de partida

### 2.1 Lo que ya existe en el código (2.18.0)

| Pieza existente                            | Archivo                                                                                                                           | Uso en el tema nuevo                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Temas integrados y sus valores por defecto | `src/options.ts` (`BUILTIN_THEMES`, `THEME_DEFAULTS`)                                                                             | Registrar `popular_science`                                                 |
| Página dibujada por la hoja de estilos     | `src/render/page-css.ts`, `drawsOwnPage` en `src/convert.ts`                                                                      | Márgenes, cabeceras y folios por CSS; páginas con nombre por capítulo       |
| Figuras desde imágenes solas, `#wide`      | `src/markdown/figures.ts`                                                                                                         | Figuras con leyenda lateral; `#wide` para las que ocupan la columna lateral |
| Leyendas `Table:` y `**Tabla 1.**`         | `src/markdown/captions.ts`                                                                                                        | Leyendas de tablas y diagramas                                              |
| Avisos de GitHub                           | `src/markdown/alerts.ts`                                                                                                          | Recuadros y elementos de la columna lateral (sección 5.2)                   |
| `[[backmatter]]` y secciones               | `src/markdown/sections.ts`                                                                                                        | Capítulos finales sin número                                                |
| Índice `[[toc]]`                           | `src/markdown/toc.ts`                                                                                                             | Índice de capítulos, con números de página (sección 6.4)                    |
| Notas al pie                               | `markdown-it-footnote`                                                                                                            | Base de las notas por capítulo (sección 5.3)                                |
| Partición de palabras y limpieza           | `src/markdown/hyphenate.ts`, `SOFT_HYPHEN_CLEANUP`                                                                                | Texto justificado, como en el prototipo                                     |
| Impresión con Chromium                     | `src/render/browser.ts` (`printPdf`)                                                                                              | Las pasadas de composición (6.4 y 7.2)                                      |
| Color de acento                            | opción `accent` (`open_access`)                                                                                                   | Acento del libro                                                            |
| Inter                                      | Ya está (`inter-ui`): el tema usa 400, 600 y 700 con sus cursivas, todos en `INTER_FACES`, así que Chromium no sintetiza ninguno. |
| Avisos de licencias                        | `scripts/build-sea.mjs`                                                                                                           | Incluir el OFL de Literata (sección 4)                                      |

### 2.2 Lo que enseñó el prototipo

| Hallazgo                                                                                                                | Consecuencia para el código                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `theme.css` limita la altura de las imágenes a la del área de texto                                                     | Las imágenes de apertura necesitan `max-height: none`, o quedan 26 mm cortas                                               |
| Las fuentes variables se incrustan como Type 3, y también los pesos o cursivas sintetizados                             | Literata en instancias estáticas, todos los pesos y cursivas de Inter, y `font-synthesis: none`                            |
| Los paquetes de Fontsource no traen versalitas (`smcp`) ni números de estilo antiguo (`onum`) de Literata               | Las instancias de Literata se generan desde los originales de Google Fonts y se guardan en el repositorio                  |
| Los guiones invisibles que pone `hyphenate.ts` parten mal el texto de la columna lateral y de las leyendas              | `hyphens: none` en todo lo que no es texto corrido                                                                         |
| Chromium no admite `string-set`, `running()` ni `target-counter()` (este último se lee pero no se dibuja)               | Cabeceras por páginas con nombre generadas desde el código; números de página del índice calculados con una segunda pasada |
| `break-before: right` no inserta páginas en blanco, y `counter-reset` de `page` no persiste                             | Páginas en blanco insertadas por el código; folios continuos (sección 6.3)                                                 |
| Las páginas con nombre se combinan con `:left` y `:right` (`@page cap-1:right`)                                         | Cabeceras distintas en páginas pares e impares sin código adicional (comprobado en Chromium 158)                           |
| Chromium escribe en el PDF los destinos con nombre (página y posición) solo de los elementos a los que apunta un enlace | Para ubicar elementos basta con enlaces en una página auxiliar al final, que después se elimina (comprobado)               |
| Lo que sale del área de la página se recorta                                                                            | El sangrado se logra agrandando la hoja (sección 7.1)                                                                      |
| mdrender rechaza las URL `file:` al imprimir                                                                            | Fuentes e imágenes incrustadas como URI `data:`, como en los demás temas                                                   |

## 3. Sintaxis Markdown

El prototipo usa HTML escrito a mano. El tema final usa solo Markdown:

````markdown
---
title: La forma del tiempo
subtitle: Una historia breve de la expansión del universo
author: Autor A
lang: es
publisher: Editorial Ejemplo
edition: Primera edición, 2027
isbn: 978-0-00-000000-0
copyright: © 2027 Autor A
dedication: Para quienes miran el cielo.
---

[[toc]]

# Prólogo {-}

Texto del prólogo, sin número de capítulo.

# Una regla hecha de luz

![Anillos concéntricos sobre fondo verde azulado](img/apertura-1.svg)

> Somos una forma de que el universo se conozca a sí mismo.
>
> — Carl Sagan, _Cosmos_

> [!SIDE] En este capítulo
>
> 1. Cómo se mide la distancia a una galaxia
> 2. Qué es el corrimiento al rojo

En 1912, en un observatorio de Flagstaff, Arizona, Vesto Slipher…[^slipher]

> [!PULL]
> Por primera vez, el universo tenía una regla.

> [!TERM] Megapársec
> Unos 3,26 millones de años luz.

> [!NOTE] En pocas palabras
> El corrimiento al rojo no mide la velocidad de una galaxia…

![El espectro de laboratorio y el de una galaxia lejana](img/espectro.svg)

```mermaid wide
flowchart LR
  A[Paralaje] --> B[Cefeidas] --> C[Supernovas Ia] --> D[Ley de Hubble]
```

Figura: La escalera de distancias: cada método se calibra con el anterior.

Table: Algunos corrimientos al rojo y cuánto tiempo viajó su luz.

| Objeto | Corrimiento z |
| ------ | ------------: |
| Virgo  |         0,004 |

[^slipher]: La medición de Slipher para Andrómeda, unos 300 km/s de acercamiento.

[[backmatter]]

# Agradecimientos

…
````

| Construcción                                    | Resultado                                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `# Título`                                      | Capítulo numerado: apertura a página completa, página con nombre y cabecera propias          |
| `# Título {-}` (o `{.unnumbered}`, como Pandoc) | Capítulo sin número (prólogo, introducción)                                                  |
| Imagen sola justo después de `# Título`         | Fondo de la apertura, a sangre (`object-fit: cover`); su texto alternativo la describe       |
| Cita (`>`) justo después del título o la imagen | Epígrafe; un último párrafo que empieza con «—» es la atribución                             |
| `> [!SIDE] Título opcional`                     | Nota en la columna lateral                                                                   |
| `> [!TERM] Término`                             | Definición en la columna lateral: el término en negrita y debajo la definición               |
| `> [!PULL]`                                     | Cita destacada en la columna lateral                                                         |
| `> [!NOTE] Título` (y los otros cuatro tipos)   | Recuadro de color con título propio; sin título, el rótulo traducido de siempre              |
| Imagen sola en un párrafo                       | «Figura 1.2», numerada por capítulo, con la leyenda en la columna lateral                    |
| Imagen con `#wide`                              | Figura que ocupa también la columna lateral, con la leyenda debajo                           |
| ` ```mermaid wide `                             | Diagrama que ocupa también la columna lateral                                                |
| `Figura: …` (o `Figure: …`) junto a un diagrama | Leyenda numerada del diagrama                                                                |
| `Table: …` junto a una tabla                    | «Tabla 1.1», con la leyenda en la columna lateral                                            |
| `[^id]`                                         | Nota numerada por capítulo, impresa al final del capítulo                                    |
| `---`                                           | Separador de escena «• • •»                                                                  |
| `[[backmatter]]`                                | Los capítulos que siguen no se numeran (agradecimientos, bibliografía, créditos de imágenes) |

En los demás temas, `[!SIDE]`, `[!TERM]` y `[!PULL]` se muestran como avisos normales, con su
título, y `{-}` se quita del título (en `preprint` y `open_access` también deja la sección sin
número). El título propio de los avisos (`> [!NOTE] Título`) vale en todos los temas. Es la
convención de Obsidian; GitHub, que no la conoce, muestra ese bloque como una cita normal.

### 3.1 Front matter nuevo

| Campo              | Tipo      | Uso                                                                      |
| ------------------ | --------- | ------------------------------------------------------------------------ |
| `publisher`        | texto     | Portada y página de créditos                                             |
| `edition`          | texto     | Página de créditos                                                       |
| `isbn`             | texto     | Página de créditos (se muestra tal cual, sin validar el dígito)          |
| `copyright`        | texto     | Página de créditos                                                       |
| `credits`          | texto     | Párrafos libres de la página de créditos (diseño, ilustraciones…)        |
| `dedication`       | texto     | Página de dedicatoria, en impar                                          |
| `running-title`    | texto     | Título abreviado para las cabeceras; por defecto, `title`                |
| `accent`           | color CSS | Ya existe. Por defecto `#0e7c7b`, como el prototipo                      |
| `accent-secondary` | color CSS | Segundo acento (separadores, barra de la portada). Por defecto `#e4572e` |

`title`, `subtitle`, `author`, `date` y `lang` ya existen. En este tema, el título del libro sale
siempre de `title` y nunca del primer `# Título`, que es un capítulo. Sin `title` no hay portada.

## 4. Fase 0: dependencias, fuentes y licencias

| Tarea                 | Detalle                                                                                                                                                                                                                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Literata estática     | Guardar en `src/assets/fonts/literata/` los `woff2` del prototipo: Text 400, 400 cursiva, 600 y 600 cursiva (opsz 12), Small 400 y 400 cursiva (opsz 9), Display 600 (opsz 72) y 400 cursiva (opsz 30). Subconjunto: latín (básico y extendido A y B), griego y símbolos. Unos 465 KB en total.      |
| Script de las fuentes | `scripts/fonts/literata.py`: descarga los originales variables de Google Fonts, crea las instancias con `fontTools.varLib.instancer` y las recorta con `pyftsubset`, conservando todas las funciones tipográficas. Se ejecuta a mano, no en la compilación, y documenta de dónde salen los archivos. |
| Licencia de Literata  | `OFL.txt` junto a las fuentes. Literata no tiene nombre reservado, así que las instancias pueden llamarse Literata.                                                                                                                                                                                  |
| Inter                 | Ya está (`inter-ui`). Agregar al manifiesto las cursivas y los pesos que falten (Medium, SemiBoldItalic, BoldItalic), para que Chromium no los sintetice.                                                                                                                                            |
| Biblioteca PDF        | `pdf-lib` 1.17.1 (MIT) para leer los destinos de la primera pasada y para el posproceso PDF/X-4. Se descartó `@cantoo/pdf-lib`, que trae dependencias que el proyecto no necesita. pdf-lib solo se usa con este tema, así que se carga de forma diferida.                                            |
| Perfil sRGB           | `sRGB-v2-magic.icc` (736 bytes) de Compact-ICC-Profiles, de dominio público (CC0), en `src/assets/icc/` con su licencia, para declarar el color RGB del PDF/X-4.                                                                                                                                     |
| Avisos de licencias   | `scripts/build-sea.mjs`: las fuentes y el perfil guardados en el repositorio no vienen de un paquete npm. Agregar sus avisos a `THIRD-PARTY-NOTICES.txt` desde sus archivos de licencia.                                                                                                             |
| README                | Licencias de Literata y del perfil sRGB.                                                                                                                                                                                                                                                             |

**Aceptación:** `npm run build:exe` incluye las fuentes y el perfil; `THIRD-PARTY-NOTICES.txt`
contiene el OFL de Literata; un PDF de prueba con las ocho variantes de Literata no tiene fuentes
Type 3.

## 5. Fase 1: Markdown

### 5.1 Capítulos (`src/markdown/chapters.ts`, nuevo)

Activo solo con `env.chapters` (este tema):

- Cada `# Título` abre un `<section class="chapter" id="cap-N" data-chapter="N">` que llega hasta
  el próximo `#` o hasta el final. Los capítulos sin número (`{-}` o después de `[[backmatter]]`)
  reciben `class="chapter unnumbered"` y un `id` a partir de su título.
- La apertura es un `<header class="opener">` con: el rótulo «Capítulo» traducido y el número
  (`<p class="chapter-number">Capítulo <b>1</b></p>`), el `h1`, la imagen de fondo si la hay y el
  epígrafe si lo hay, según las reglas de la sección 3.
- `{-}` y `{.unnumbered}` al final de cualquier título se quitan del texto y marcan el título como
  sin número, en todos los temas. `sections.ts` respeta la marca al numerar.
- El texto de cada capítulo queda en `env.chapters` (número, título e `id`), para las páginas con
  nombre, las cabeceras y el índice.
- Lo que hay antes del primer `#` (por ejemplo el `[[toc]]`) queda fuera de los capítulos.
- Diagnóstico si un capítulo con imagen de apertura tiene además texto antes del título (se
  ignora la imagen como apertura y se avisa).

### 5.2 Avisos con título y elementos laterales (`src/markdown/alerts.ts`)

- Marcador ampliado: `[!TIPO]` seguido opcionalmente de un título en la misma línea. Con título,
  ese texto reemplaza al rótulo traducido. El título admite formato en línea (cursiva, código).
- Tipos nuevos `side`, `term` y `pull`, válidos en todos los temas. En este tema se convierten en
  `<aside class="side">`, `<aside class="side term">` y `<aside class="side pull">` en lugar de
  un aviso. En los demás temas son avisos con la clase `markdown-alert-side` y así sucesivamente,
  con un estilo neutro en `theme.css`.
- Los cinco tipos de GitHub se convierten en recuadros `<aside class="box box-note">` y así
  sucesivamente en este tema. El color de cada tipo viene del acento, del segundo acento y de un
  gris.
- Rótulos de `side`, `term` y `pull` sin título: ninguno (no se muestra rótulo).

### 5.3 Notas por capítulo (`src/markdown/chapter-notes.ts`, nuevo)

`markdown-it-footnote` reúne todas las notas al final del documento. Con `env.chapters`, una regla
posterior las reparte:

- Cada nota pertenece al capítulo de su primera llamada. Se numeran desde 1 en cada capítulo, en
  el orden de la primera llamada.
- Al final de cada capítulo, si tiene notas, va `<section class="notes">` con el título «Notas del
  capítulo N» (o «Notas: Título» en los capítulos sin número), traducido.
- Identificadores `nota-N-k` y `ref-N-k`, con enlaces de ida y vuelta (solo en pantalla: el PDF de
  imprenta no lleva enlaces).
- Una nota llamada desde otro capítulo enlaza con su capítulo de origen y produce un aviso.
- Una nota definida y nunca llamada produce un aviso, como hoy.

### 5.4 Figuras, tablas y diagramas

- Numeración por capítulo («Figura 1.2», «Tabla 2.1») con contadores CSS reiniciados en cada
  `.chapter`. En los capítulos sin número, solo el número de la figura («Figura 3»).
- `captions.ts`: aceptar `Figura: …` / `Figure: …` junto a un diagrama, como ya acepta `Table:`
  junto a una tabla.
- `mermaid.ts`: aceptar `wide` en la línea de apertura (` ```mermaid wide `), que pone la clase
  `wide` al diagrama, como `#wide` en las imágenes.
- Ancho de composición de los diagramas: la columna de texto (118 mm) o, con `wide`, la columna de
  texto más la lateral (169 mm), en lugar del ancho de la caja de página que se usa hoy.

**Aceptación de la fase 1:** pruebas unitarias de cada pieza en `markdown.test.ts` y
`captions.test.ts`; los demás temas producen el mismo HTML que antes, salvo `{-}` y los títulos
propios de los avisos (pruebas nuevas para ambos).

## 6. Fase 2: tema para pantalla

### 6.1 Archivos

| Archivo                                           | Contenido                                                                                                                                                                           |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/assets/theme-popular-science.css`            | El CSS del prototipo con las variables de la sección 6.2, sin textos fijos (título del libro y de los capítulos salen de las opciones)                                              |
| `src/render/book.ts` (nuevo)                      | Portada, página de créditos, dedicatoria, reglas `@page` por capítulo (cabeceras), folios y página auxiliar de ubicación (6.4)                                                      |
| `src/render/paginate.ts` (nuevo)                  | Lectura de los destinos de un PDF (página y posición de cada `id`) con pdf-lib                                                                                                      |
| `src/options.ts`                                  | Tema, campos de la sección 3.1 y `THEME_DEFAULTS.popular_science = { pageSize: "Letter", fontSize: "10.25pt", justify: true, font: "inter", tocDepth: 1, mermaidTheme: "neutral" }` |
| `src/convert.ts`                                  | `drawsOwnPage` incluye el tema; figuras, leyendas y capítulos activos; las dos pasadas de 6.4                                                                                       |
| `src/render/template.ts`, `fonts.ts`, `assets.ts` | Hoja del tema y fuentes Literata e Inter                                                                                                                                            |
| `src/i18n.ts`                                     | «Capítulo», «Contenido», «Notas del capítulo», «Figura», «Tabla» en es, en, pt, fr, de                                                                                              |
| `examples/libro-divulgacion.md` y `.pdf`          | El libro del prototipo con la sintaxis final                                                                                                                                        |

### 6.2 Geometría y variables

Las medidas de carta, como en el prototipo, en variables CSS para poder agregar otros tamaños:

| Variable                                          | Carta                             |
| ------------------------------------------------- | --------------------------------- |
| Márgenes (superior, exterior, inferior, interior) | 24 mm, 22,9 mm, 26 mm, 24 mm      |
| `--ps-text-width`                                 | 118 mm                            |
| `--ps-gap`                                        | 7 mm                              |
| `--ps-side-width`                                 | 44 mm                             |
| Cuerpo de texto                                   | Literata 10,25 pt, interlínea 1,5 |

En pantalla, el margen «interior» es siempre el izquierdo y la columna lateral va siempre a la
derecha.

### 6.3 Páginas

- **Portada:** página con nombre `title`, sin cabecera ni folio: barra de acento, título,
  subtítulo, autor y `publisher`.
- **Créditos:** si hay `copyright`, `isbn`, `edition` o `credits`, una página con nombre `credits`
  después de la portada, en letra pequeña al pie.
- **Dedicatoria:** si hay `dedication`, una página centrada.
- **Índice:** página con nombre `contents`, sin cabecera.
- **Aperturas:** página con nombre `opener`, margen 0, sin cabecera ni folio. La imagen se ajusta
  a la hoja entera con `max-height: none`. Sin imagen, el fondo es el color de apertura.
- **Capítulos:** una regla `@page cap-N` por capítulo con su título en la cabecera, generada en
  `book.ts` (el título se escapa con `cssString`). La cabecera muestra `running-title` a la
  izquierda y el título del capítulo a la derecha.
- **Folios:** números arábigos continuos desde la portada, abajo en el margen exterior, en el
  color de acento. No se muestran en la portada, los créditos, la dedicatoria, las aperturas ni
  las páginas en blanco. Numerar en romanos las páginas preliminares no es posible en Chromium,
  porque `counter-reset` de `page` no persiste. Muchos libros de divulgación numeran todo seguido.

### 6.4 Números de página del índice: dos pasadas

1. **Primera pasada:** se imprime el HTML con una página auxiliar al final
   (`<nav class="locator">`, `break-before: page`) que contiene un enlace a cada `id` que se quiere
   ubicar. Con eso, Chromium escribe sus destinos con nombre, con página y posición.
2. `paginate.ts` lee el PDF con pdf-lib: el diccionario `/Dests` del catálogo da, para cada `id`,
   la referencia de su página, y el árbol de páginas da el número.
3. **Segunda pasada:** el índice recibe los números de página como texto, y se imprime sin la
   página auxiliar. El índice ya reserva desde la primera pasada una columna de ancho fijo para los
   números (`000` invisible), para que agregarlos no cambie los saltos de línea ni el largo del
   índice.

La composición de Mermaid y KaTeX se hace una sola vez, antes de las pasadas. La segunda pasada
solo cuesta otra impresión en Chromium: unos segundos para un libro de 200 páginas.

### 6.5 HTML

Lectura continua: aperturas como franjas de ancho completo con la imagen y el título, columna
lateral flotante a la derecha en pantallas anchas y en línea con el texto en pantallas angostas, y
notas al final de cada capítulo. Sin portada paginada, sin páginas en blanco y sin números de
página en el índice.

### 6.6 Pruebas

- `options.test.ts`: valores por defecto del tema y validación de los campos de la sección 3.1.
- `book.test.ts` (nuevo): portada y créditos solo con los campos dados, reglas `@page` por
  capítulo con títulos escapados, página auxiliar con un enlace por `id`.
- `paginate.test.ts` (nuevo): lectura de destinos en un PDF pequeño generado en la prueba.
- `pdf.test.ts`: fuentes Literata e Inter incrustadas como CID y ninguna Type 3; apertura sin
  margen (la imagen llega al borde); números de página correctos en el índice; ninguna página
  auxiliar en el resultado; notas «Notas del capítulo 1» antes de la apertura del capítulo 2.

**Aceptación:** el ejemplo se ve como `docs/prototipos/popular_science/libro.pdf`, sin HTML
escrito a mano en el Markdown, y con los números de página en el índice.

## 7. Fase 3: maquetación para imprenta

### 7.1 Opciones

| Opción (CLI y archivo de configuración) | Valor por defecto | Efecto                                                                                                           |
| --------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| `--target screen\|print\|both`          | `screen`          | `print` produce el PDF de imprenta; `both`, los dos en una sola ejecución (Mermaid se compone una vez)           |
| `--bleed <longitud>`                    | `3mm`             | Sangrado por lado. Las imprentas de Estados Unidos suelen pedir `0.125in` (3,175 mm)                             |
| `--crop-marks`                          | apagado           | Marcas de corte fuera del sangrado                                                                               |
| `--pad-pages <n>`                       | `2`               | Completa con páginas en blanco al final hasta un múltiplo de n (4, 8, 16 o 32 si la imprenta arma pliegos)       |
| `--output-profile <archivo.icc>`        | ninguno           | Perfil CMYK de la imprenta, incrustado como intención de salida del PDF/X-4                                      |
| `--output-condition <texto>`            | nombre del perfil | Identificador de la condición de impresión (por ejemplo `FOGRA39` o `CGATS21_CRPC6`)                             |
| `--pdfx x4\|none`                       | `x4`              | `none` deja el PDF con sangrado y cajas de corte pero sin intención de salida, para imprentas que piden solo eso |

- Nombre de salida: con `print`, `libro.print.pdf` junto al Markdown; con `both`, `libro.pdf` y
  `libro.print.pdf`. Con `-o salida.pdf`, `salida.pdf` y `salida.print.pdf`.
- `--target print` solo vale con `--format pdf` y este tema, y si no, termina con un error de uso.
  Las opciones de imprenta sin `--target print` producen un aviso.
- `--pdfx x4` sin `--output-profile` termina con un error que explica qué perfil pedirle a la
  imprenta. No se incluye un perfil CMYK por defecto: el correcto depende de la imprenta y del
  papel.
- Las opciones de imprenta no se aceptan en el front matter, porque dependen de la imprenta y no
  del libro.

### 7.2 Composición

- **Hoja:** tamaño final más el sangrado por lado (carta con 3 mm: 221,9 × 285,4 mm). Se imprime
  con `width` y `height` explícitos y con `@page { size }` igual. Todos los márgenes suman el
  sangrado.
- **Páginas en espejo:** `@page :right` tiene el margen interior a la izquierda y `@page :left` a
  la derecha. La columna lateral va siempre en el margen exterior.
- **Aperturas en impar:** después de la primera pasada, cada apertura que caería en página par
  recibe antes una página en blanco (`<div class="blank-page">`, página con nombre `blank`, sin
  cabecera ni folio). Lo mismo para la portada (página 1), la dedicatoria y el índice.
- **Lado de cada elemento lateral:** dentro de un capítulo, la paridad de cada página depende solo
  de su distancia a la apertura, que siempre cae en impar. La primera pasada da la página de cada
  `.side`, figura con leyenda lateral, tabla con leyenda lateral y elemento `.wide`. En la segunda
  pasada, los que caen en página par reciben `class="verso"`, que los pasa al margen izquierdo
  (`float: left` y margen negativo a la izquierda; los `.wide` se extienden hacia la izquierda).
- **Estabilidad:** el elemento lateral flota fuera de la columna de texto con el mismo ancho a
  ambos lados, así que cambiarlo de lado no cambia los saltos de línea ni de página. La segunda
  pasada vuelve a incluir la página auxiliar y comprueba que cada elemento quedó en la página
  prevista. Si alguno cambió, se corrige y se repite, hasta tres pasadas. Si aun así no coincide,
  se emite un aviso con el elemento y la página.
- **Cabeceras:** en par, `running-title` arriba a la izquierda; en impar, el título del capítulo
  arriba a la derecha (`@page cap-N:left` y `@page cap-N:right`). Folio en el margen exterior.
- **Aperturas a sangre:** la imagen cubre la hoja entera (tamaño final más sangrado). Los textos de
  la apertura se desplazan hacia adentro lo mismo que el sangrado.
- **Negro de texto:** en imprenta, la tinta del texto (`--ps-ink`, `#1c2329` en pantalla) pasa a
  negro puro, para que el posproceso la convierta en tinta negra sola (7.3). Un gris azulado
  saldría en cuatro tintas, y en letra de 10 pt cualquier desajuste del registro se nota.
- **Resolución de las imágenes:** un paso de medición en la página, como `FIGURE_FIT`, calcula la
  resolución efectiva de cada imagen de mapa de bits a su tamaño impreso. Por debajo de 300 ppp
  emite un aviso con el archivo y la resolución, y por debajo de 150 ppp, un aviso más fuerte. Los
  SVG y los diagramas son vectoriales y no se miden.
- **Páginas de relleno:** al final, páginas en blanco hasta el múltiplo de `--pad-pages`.

### 7.3 Lo que cambió al implementarla

- **Hoja ancha en lugar de márgenes en espejo.** Chromium no aplica los márgenes de
  `@page :left` y `@page :right` al contenido (solo a las cajas de margen) y recorta lo que sale
  del área de la página, así que la columna lateral no puede cambiar de lado con el margen. El
  libro se compone en una hoja más ancha: margen exterior, columna lateral, texto, columna
  lateral, margen exterior, más el sangrado (271,8 × 285,4 mm en carta con 3 mm). Los elementos
  laterales de página par llevan `verso` y flotan a la columna izquierda. Después,
  `src/render/print-pdf.ts` (pdf-lib) recorta cada página de la hoja: la impar desde el margen
  interior antes del texto, la par desde el principio. El recorte mueve las cajas de la página,
  no el contenido: los degradados de Chromium son patrones colocados en la página, que se
  quedaban atrás al mover el contenido (se veía un rectángulo más claro en la apertura). El
  contenido se recorta al sangrado, para que la hoja no asome bajo las marcas de corte.
- **Ubicación de los elementos.** Las pasadas que miden llevan una última página de enlaces a la
  dedicatoria, al índice, a cada capítulo y a cada elemento lateral (`ps-l-1`, `ps-l-2`…), porque
  Chromium solo escribe destinos con nombre para los destinos de un enlace. La página de enlaces
  no está en la pasada final. Se repite hasta que una pasada no pide cambios, con un máximo de
  cuatro pasadas de medición y un aviso si no se estabiliza. En el ejemplo bastan tres.
- **Opciones de imprenta en el front matter:** se ignoran con un aviso, en lugar de un error.
  Las de sangrado, marcas y relleno sin `--target print` o `both` también avisan.
- **Marcas de corte:** a 2 mm del sangrado, de 5 mm, de 0,25 pt y en color de registro
  (`1 1 1 1 k`); la MediaBox crece 8 mm por lado para dejarles sitio.
- **Resolución de las imágenes:** la imagen de una apertura se mide sobre la página con su
  sangrado, porque la cubre (`object-fit: cover`) sea cual sea su tamaño en la maqueta.

## 8. Fase 4: posproceso PDF/X-4 (`src/render/pdfx.ts`, nuevo)

Chromium escribe un PDF 1.4 en RGB sin cajas de corte, sin intención de salida y sin metadatos
XMP. El posproceso, con pdf-lib, convierte el PDF de imprenta así:

| Paso                     | Detalle                                                                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Página auxiliar          | Se eliminan las páginas de ubicación del final.                                                                                                                                                                          |
| Anotaciones y marcadores | Se eliminan todas las anotaciones (enlaces): PDF/X no admite anotaciones dentro del área impresa. También los marcadores y los destinos, que no sirven en papel.                                                         |
| Cajas                    | `TrimBox` = hoja menos el sangrado; `BleedBox` = hoja entera. Con `--crop-marks`, la `MediaBox` se agranda hacia afuera (coordenadas negativas) y las marcas se dibujan fuera de la `BleedBox`.                          |
| Color RGB                | Cada uso de `DeviceRGB` pasa a un espacio `ICCBased` con el perfil sRGB: operadores `rg`/`RG` de los flujos de contenido, imágenes, sombreados (degradados de los SVG) y grupos de transparencia.                        |
| Negro de texto           | El color exacto `0 0 0 rg` de los flujos de contenido pasa a `0 0 0 1 k` (`DeviceCMYK`, solo tinta negra).                                                                                                               |
| Intención de salida      | `/OutputIntents` con `/S /GTS_PDFX`, el perfil de `--output-profile` incrustado, `OutputConditionIdentifier` e `Info`.                                                                                                   |
| Metadatos                | Diccionario `Info` (`Title`, `Trapped /False`, fechas) y flujo XMP coherente con él: `dc:title`, fechas `xmp:`, `pdf:Trapped`, `pdfxid:GTS_PDFXVersion` = `PDF/X-4`, `xmpMM:DocumentID`, `VersionID` y `RenditionClass`. |
| Versión                  | Encabezado `%PDF-1.6` (PDF/X-4 se basa en PDF 1.6; pdf-lib escribe 1.7 por defecto).                                                                                                                                     |
| Lo que se conserva       | Fuentes incrustadas (ya son CID TrueType), transparencias (PDF/X-4 las admite sin aplanar) y la estructura etiquetada.                                                                                                   |

Antes de escribir el paso de color hay que hacer un inventario de los operadores de color que usa
Chromium (`rg`, `g`, `cs`/`scn`, sombreados, imágenes con máscara) en el PDF del ejemplo. El
inventario se guarda como prueba para detectar cambios de Chromium.

### 8.0 Lo que cambió al implementarla

- **Inventario de Chromium** (Chromium 158, PDF del ejemplo): todo el color plano va con
  `rg`/`RG` en DeviceRGB, incluido el negro del texto (`0 0 0 rg`); los degradados son patrones
  de sombreado (tipos 2 y 3) con `/ColorSpace /DeviceRGB`; las máscaras suaves son grupos de
  transparencia con `/CS /DeviceRGB` dentro de patrones de mosaico; las imágenes de mapa de bits
  ya llegan como ICCBased; no hay `g`, `k`, imágenes en línea ni grupo de página. La prueba de
  `pdf.test.ts` comprueba que, tras la conversión, solo quedan los operadores de color
  conocidos.
- **Color:** `r g b rg` pasa a `/PsRGB cs r g b sc` (y `RG` a `CS … SC`), con `PsRGB` =
  `[/ICCBased sRGB]` añadido a los recursos de cada flujo; los espacios DeviceRGB de los objetos
  pasan a ese mismo arreglo. Se convierte cada uso en lugar de declarar `DefaultRGB`, para no
  depender de cómo trate ese atajo cada verificador PDF/X.
- **Versión:** pdf-lib escribe siempre `%PDF-1.7`; el encabezado se cambia por `%PDF-1.6` tras
  guardar (misma longitud, no se mueve ningún desplazamiento).
- **Objetos huérfanos:** pdf-lib escribe todos los objetos que tiene, también los enlaces y
  marcadores ya desconectados. Se quitan las referencias de la estructura etiquetada a los
  enlaces (`OBJR`) y después todo objeto al que no llega nada desde el catálogo o `Info`.
- **Identificadores:** `xmpMM:DocumentID` y el `/ID` del tráiler salen del SHA-256 del PDF de
  Chromium, así que la misma impresión da los mismos identificadores.
- **Sin perfil:** con `--pdfx x4` (el valor por defecto) y sin `--output-profile`, la
  conversión termina con un error de uso que explica qué pedirle a la imprenta y ofrece
  `--pdfx none`. El perfil debe ser de clase `prtr` y CMYK, versión 2 o 4.
- **`--pdfx none`** conserva la conversión de color (sRGB y negro en tinta negra), que sirve a
  cualquier imprenta, y omite la intención de salida, el XMP PDF/X y el cambio de versión.

### 8.1 Pruebas y verificación

- `pdfx.test.ts` (nuevo): sobre un PDF de prueba, cajas correctas en cada página, ninguna
  anotación, intención de salida con el perfil, XMP con `GTS_PDFXVersion`, encabezado 1.6, ningún
  `DeviceRGB` sin convertir y negro de texto como `0 0 0 1 k`.
- `pdf.test.ts`: con `--target print`, todas las aperturas en página impar, páginas en blanco sin
  folio, elementos laterales en el margen exterior (posición x según la paridad), total de páginas
  múltiplo de `--pad-pages`.
- Verificación externa, que no se puede automatizar: enviar el PDF de ejemplo a la imprenta para su
  revisión previa (preflight), o revisarlo con la verificación PDF/X-4 de Acrobat Pro o de callas
  pdfToolbox si se tiene acceso.

**Aceptación de las fases 3 y 4:** el ejemplo en `--target both` produce los dos PDF; el de
imprenta pasa la revisión de la imprenta (o de Acrobat) como PDF/X-4 sin errores, y una prueba
impresa confirma el corte, el sangrado y el color.

## 9. Fase 5: documentación y publicación

| Tarea            | Detalle                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Especificación   | Sección de `popular_science` en `docs/ESPECIFICACION_TEMAS.md`; `{-}`, títulos de avisos y `[!SIDE]`/`[!TERM]`/`[!PULL]` en las reglas comunes |
| Guía de imprenta | Sección del README: qué pedirle a la imprenta (sección 12), cómo usar `--target`, `--bleed` y `--output-profile`                               |
| README           | Tema nuevo en la lista de temas, la tabla de opciones y la sección de temas, con enlace al ejemplo                                             |
| CHANGELOG        | Entrada «Sin publicar» y luego la versión (sección 10)                                                                                         |
| Versión          | Mayor: 3.0.0 para el tema de pantalla y 3.1.0 para la versión de imprenta (sección 10)                                                         |
| `--help` del CLI | Tema y opciones nuevas                                                                                                                         |
| Verificación     | `npm run check`, `npm run build:exe` y conversión del ejemplo con el ejecutable fuera del repositorio, en Windows y Linux                      |

## 10. Orden de trabajo y tamaño estimado

| Paso | Contenido                                                   | Tamaño | Depende de |
| ---- | ----------------------------------------------------------- | ------ | ---------- |
| 0    | Fuentes Literata, pdf-lib, perfil sRGB, licencias           | S      | —          |
| 1a   | Capítulos, aperturas, epígrafes, `{-}`                      | M      | —          |
| 1b   | Avisos con título y elementos laterales                     | S      | —          |
| 1c   | Notas por capítulo                                          | M      | 1a         |
| 1d   | Numeración de figuras y tablas por capítulo, `mermaid wide` | S      | 1a         |
| 2a   | Tema de pantalla: CSS, `book.ts`, páginas                   | M      | 0, 1a–1d   |
| 2b   | Dos pasadas y números de página del índice                  | M      | 2a         |
| 3    | Maquetación para imprenta                                   | L      | 2b         |
| 4    | Posproceso PDF/X-4                                          | L      | 0, 3       |
| 5    | Documentación, ejemplo y publicación                        | S      | 2b (y 4)   |

Entregas (decidido el 2 de diciembre de 2026):

- **3.0.0:** el tema para pantalla (pasos 0 a 2b y 5).
- **3.1.0:** la versión de imprenta (pasos 3 y 4), después de una prueba impresa en la imprenta.

Los cambios de este plan empiezan una versión mayor. Además del tema nuevo, cambian cómo se leen
dos construcciones en todos los temas:

- `> [!NOTE] Texto` en la misma línea del marcador: hasta la 2.18 era una cita normal, y desde la
  3.0 es un aviso con ese texto como título.
- `{-}` o `{.unnumbered}` al final de un título: hasta la 2.18 se imprimía tal cual, y desde la
  3.0 se quita y deja el título sin número.

El CHANGELOG de la 3.0.0 los lista como cambios incompatibles, con el arreglo para quien quiera el
comportamiento anterior: escapar el corchete o la llave (`> \[!NOTE] Texto`, `# Título \{-}`).
markdown-it une el texto escapado con el resto antes de que corran los plugins, así que estos miran
el texto fuente de la línea (`inline.content`) para respetar el escape.

## 11. Riesgos

| Riesgo                                                                                 | Mitigación                                                                                                                               |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Chromium cambia los destinos con nombre o los operadores de color en una versión nueva | Pruebas de `paginate.ts` y del inventario de color en CI con el Chromium que usa mdrender                                                |
| Un elemento lateral cambia de página entre pasadas                                     | Comprobación en cada pasada, hasta tres, y aviso con el elemento si no se estabiliza (7.2)                                               |
| El posproceso deja un PDF que la imprenta rechaza                                      | Pruebas de estructura (8.1), revisión de la imprenta antes de publicar la 3.1.0 y la salida `--pdfx none` como alternativa               |
| pdf-lib no tiene versiones nuevas desde 2021                                           | Uso acotado (leer destinos, editar diccionarios y flujos); la variante `@cantoo/pdf-lib` tiene la misma interfaz                         |
| Los colores de pantalla cambian al pasar a CMYK                                        | Acentos elegidos dentro de la gama CMYK habitual y prueba de color impresa antes del tiraje                                              |
| Las imágenes de apertura con poca resolución se ven pixeladas en papel                 | Aviso de resolución (7.2); el ejemplo usa SVG                                                                                            |
| Títulos de capítulo largos desbordan la cabecera                                       | `running-title` para el libro; un `short-title` por capítulo queda para una versión posterior. Aviso si el título no cabe en la cabecera |
| Literata guardada en el repositorio queda desactualizada respecto de Google Fonts      | Script reproducible (fase 0) y versión de origen anotada en `OFL.txt`                                                                    |

## 12. Preguntas para la imprenta

Las respuestas fijan los valores por defecto de la fase 3 y conviene tenerlas antes de empezarla:

1. **Tamaño final:** ¿carta (8,5 × 11 in)? ¿Imprimen y encuadernan ese tamaño, o recomiendan otro
   (por ejemplo 17 × 24 cm o 6 × 9 in)?
2. **Formato del archivo:** ¿aceptan PDF/X-4? Si no, ¿qué piden (PDF/X-1a, PDF con sangrado)?
3. **Sangrado:** ¿3 mm o 0,125 in? ¿Quieren marcas de corte en el archivo?
4. **Perfil de color:** ¿qué perfil ICC o qué condición de impresión usan para el papel elegido
   (FOGRA39, GRACoL, SWOP, uno propio)? ¿Pueden enviar el archivo `.icc`?
5. **Negro:** ¿el texto en negro debe ir solo en tinta negra? ¿Aplican sobreimpresión del negro?
6. **Encuadernación:** ¿rústica pegada (fresada), cosida o grapada? ¿Cuánto margen interior
   recomiendan para el número de páginas previsto?
7. **Pliegos:** ¿el total de páginas debe ser múltiplo de algún número (4, 8, 16, 32)?
8. **Prueba:** ¿entregan una prueba de color o un ejemplar de prueba antes del tiraje?
9. **Cubierta:** ¿cómo la quieren (archivo aparte, con el lomo calculado por ellos o por nosotros)?

## 13. Estado

- Prototipo de pantalla terminado (2 de diciembre de 2026), en `docs/prototipos/popular_science/`.
- Fase 0 terminada (2 de diciembre de 2026):
  - Literata 3.103 en `src/assets/fonts/literata/`: las ocho instancias, unos 465 KB, generadas
    por `scripts/fonts/literata.py`, que comprueba el SHA-256 de los originales y produce
    siempre los mismos archivos. Cada instancia tiene su nombre PostScript
    (`LiterataText-SemiBold`, `LiterataSmall-Italic`…). El subconjunto ya cubría latín
    extendido A y B, griego y símbolos.
  - Inter no necesitó cambios: el tema usa 400, 600 y 700 con sus cursivas, que ya estaban en
    `INTER_FACES`. El prototipo declaraba Medium pero no lo usa.
  - `pdf-lib` 1.17.1, elegida sobre `@cantoo/pdf-lib` porque esta trae dependencias que el
    proyecto no necesita (`culori`, `node-html-better-parser`). Comprobado que lee los destinos
    con nombre de un PDF de Chromium.
  - Perfil `sRGB-v2-magic.icc` (736 bytes, CC0) de Compact-ICC-Profiles en `src/assets/icc/`, en
    lugar del sRGB del ICC: es de dominio público y no exige reproducir una licencia.
  - `popularScienceFontFaceCss()` en `src/render/fonts.ts`, con sus pruebas: CSS autocontenido
    y PDF con las ocho fuentes como TrueType, sin Type 3.
  - `THIRD-PARTY-NOTICES.txt` del ejecutable incluye el OFL de Literata y la licencia del perfil.
- Dependencias actualizadas por avisos de seguridad (2 de diciembre de 2026): `markdown-it`
  15.0.3, DOMPurify 3.5.1 y `puppeteer-core` 25.19.0. Al fusionar `main` (2.19–2.24, 3 de
  diciembre) `mermaid` vuelve a la 12.1.0 que fija `main`: la 12.4.1 cambia el círculo de la
  disposición clásica. `npm audit` deja dos avisos leves de la copia de KaTeX de Mermaid.
- Fase 1 terminada (2 de diciembre de 2026), con `MarkdownOptions.chapters` y sus pruebas en
  `tests/chapters.test.ts`:
  - `src/markdown/chapters.ts`: `{-}` en todos los temas; capítulos, aperturas, imagen y
    epígrafe con `chapters`. En lugar del aviso de la sección 5.1, avisa de una imagen puesta
    justo encima de un título de capítulo, que no se toma como apertura.
  - `src/markdown/alerts.ts`: títulos propios y `[!SIDE]`, `[!TERM]`, `[!PULL]`. El marcador se
    busca en el texto fuente, para respetar el escape `\[!NOTE]`. Los títulos, las notas
    laterales y los epígrafes de un libro no reciben guiones de partición.
  - `src/markdown/chapter-notes.ts`: notas por capítulo. El aviso de nota nunca llamada solo
    se da en los libros: los demás temas siguen sin él.
  - `mermaid wide` y `Figura: …` en todos los temas; `academic_basic`, `preprint` y
    `open_access` numeran esas leyendas como figuras.
  - Pasan a la fase 2, porque dependen del tema: la numeración por capítulo («Figura 1.2», con
    contadores CSS), el ancho de composición de los diagramas (118 mm, o 169 mm con `wide`) y
    el texto justificado dentro de `section.chapter` (el CSS de `JUSTIFY_CSS` en `convert.ts`
    solo alcanza a los hijos directos de `.markdown-body`).
- Fase 2 terminada (2 de diciembre de 2026):
  - `src/assets/theme-popular-science.css`, del prototipo con las clases de la fase 1. La
    geometría y los acentos llegan como variables que escribe `src/render/book.ts`, que además
    genera la portada, los créditos, la dedicatoria, el índice y las reglas `@page` (una por
    capítulo, con su título escapado). Los capítulos sin número y sin imagen (prólogo,
    bibliografía) abren con su título arriba de una página de texto, no con una página oscura.
  - Las leyendas de figuras y diagramas van en la columna lateral con una rejilla CSS (la
    figura ocupa texto y columna lateral); la de una tabla se posiciona junto a su filete
    superior. Con `wide`, la leyenda va debajo, alineada con la columna lateral.
  - Índice en dos pasadas (`src/render/paginate.ts`): no hizo falta la página auxiliar de
    ubicación de la sección 6.4, porque los enlaces del propio índice ya hacen que Chromium
    escriba los destinos de cada capítulo y sección. El índice reserva «000» invisible para cada
    número, así que la segunda pasada no cambia la paginación.
  - Hallazgo: pdf.js no extrae como texto las cifras tabulares de Inter (`tabular-nums`), que
    `theme.css` usa en todas las tablas; poppler sí las extrae. El índice del libro usa cifras
    proporcionales. Queda pendiente revisarlo para las tablas de todos los temas. _Resuelto
    después de la 3.1.3:_ Inter asigna sus variantes a códigos de uso privado; mdrender trae
    Inter sin ellos (`scripts/fonts/inter.py`) y el índice vuelve a las cifras tabulares.
  - Ejemplo `examples/libro-divulgacion.md` y `.pdf` (13 páginas), sin HTML escrito a mano.
- Fase 3 terminada (2 de diciembre de 2026), con las desviaciones de la sección 7.3:
  - `--target`, `--bleed`, `--crop-marks` y `--pad-pages` en `src/options.ts` y `src/cli.ts`;
    con `both`, Mermaid se compone una vez y se escriben `libro.pdf` y `libro.print.pdf`.
  - `src/render/book.ts`: geometría de la hoja (`printGeometry`), su hoja de estilos, y el plan
    de páginas (`markLaterals`, `withLocator`, `planPages`, `applyPageLayout`).
  - `src/render/book-pdf.ts`: las pasadas del PDF de pantalla y del de imprenta, y los avisos de
    resolución. `src/render/print-pdf.ts`: recorte, TrimBox y BleedBox, marcas, relleno y
    enlaces quitados.
  - Pruebas en `tests/book.test.ts`, `tests/print-pdf.test.ts` (nuevo), `tests/options.test.ts`,
    `tests/cli.test.ts` y `tests/pdf.test.ts` (aperturas en impar, página en blanco, nota lateral
    a la izquierda en página par, cajas y múltiplo de páginas).
  - El ejemplo en `--target print` da 18 páginas: cuatro en blanco antes de las aperturas, seis
    elementos laterales en páginas pares y una página de relleno. El PDF de imprenta del ejemplo
    se publicará con la fase 4, cuando sea PDF/X-4.
- Fase 4 terminada (2 de diciembre de 2026), con las desviaciones de la sección 8.0:
  - `--output-profile`, `--output-condition` y `--pdfx` en `src/options.ts` y `src/cli.ts`;
    como las demás opciones de imprenta, el front matter las ignora con un aviso.
  - `src/render/icc.ts`: lectura y validación del perfil (clase, espacio, versión y
    descripción de las etiquetas `desc` y `mluc`).
  - `src/render/pdfx.ts`: color, navegación, objetos huérfanos, intención de salida, `Info`,
    XMP, `/ID` y versión 1.6; lo llama `src/render/print-pdf.ts`.
  - Pruebas en `tests/pdfx.test.ts` (nuevo), con perfiles ICC sintéticos de
    `tests/helpers.ts`, y en `tests/pdf.test.ts`, `tests/options.test.ts` y
    `tests/cli.test.ts`.
  - Verificación local con Ghostscript y el perfil CMYK que trae: con `-dUsePDFX3Profile` el
    PDF se lee sin errores ni avisos, se ve igual que el de la fase 3, y en la separación de
    tintas el texto negro sale solo en la tinta negra (antes salía en las cuatro). qpdf no
    encuentra errores de estructura.
  - Pendiente: la verificación PDF/X-4 de la imprenta o de Acrobat (sección 8.1), y el PDF de
    imprenta del ejemplo, que necesita el perfil de la imprenta: el de Ghostscript no se puede
    incluir en el repositorio por su licencia.
- Fase 5, documentación terminada (3 de diciembre de 2026):
  - `docs/ESPECIFICACION_TEMAS.md`: sección 7 del tema (front matter, estructura, qué hace con
    cada elemento, limitaciones, PDF de imprenta), las construcciones nuevas de la 3.0 en las
    reglas comunes (2.5.1) y su columna en la lista de comprobación.
  - README: el tema en las características, los ejemplos de uso, la tabla de opciones (con las
    siete de imprenta) y la sección de temas; sección nueva «Libro para la imprenta» con las
    preguntas de la sección 12; títulos de aviso, `{-}`, `[!SIDE]`/`[!TERM]`/`[!PULL]` y
    `Figura:` en «Más Markdown». `--help` ya listaba el tema y las opciones.
  - Verificado en Linux: `npm run check`, `npm run build:exe` y el ejemplo convertido con el
    ejecutable desde una carpeta fuera del repositorio (PDF de pantalla, HTML, error sin perfil
    y PDF/X-4 con `--pad-pages 4`). En Windows, la integración continua pasó las pruebas (Node
    22 y 24) y la del ejecutable en los commits de las fases 3 y 4; falta convertir el ejemplo a
    mano con el ejecutable de Windows.
- Publicación (3 de diciembre de 2026): se decidió publicar todo como 3.0.0, el tema de
  pantalla y el PDF de imprenta, en lugar de separar la imprenta en la 3.1.0. El CHANGELOG avisa
  que el PDF de imprenta aún no pasó una prueba impresa ni un verificador PDF/X-4; los arreglos
  que salgan de esa prueba irán en versiones menores.
