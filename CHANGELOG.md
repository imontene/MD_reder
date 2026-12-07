# Cambios

## 3.2.1 — 2026-12-07

- **Rótulos de flecha legibles en la serpentina.** Donde una flecha con rótulo une dos cajas
  vecinas de una fila, la separación entre esas columnas crece hasta que el rótulo y un tramo de
  flecha a cada lado entran completos; antes medía siempre 56 px y las cajas tapaban el rótulo y
  la flecha. Las columnas siguen alineadas de fila a fila, y si así el diagrama ya no entra a
  tamaño completo, se pliega en menos columnas.
- **Cada rótulo junto a su flecha en los retornos compartidos.** Cuando dos flechas recorren el
  mismo canal entre filas (dos retornos que salen de una misma caja, o una flecha que se une a un
  retorno), el rótulo de cada una va al extremo del tramo que es sólo suyo: sobre la bajada a su
  caja o bajo la caja de la que sale. Antes iban los dos en medio del canal, pegados, y no se
  sabía cuál era de cuál.

## 3.2.0 — 2026-12-04

- **Título corto para la cabecera de un capítulo** (`popular_science`):
  `# De cómo la luz resultó tener velocidad {short="La luz tiene velocidad"}`. El índice, la
  apertura y las notas conservan el título completo; se combina con `{-}`
  (`# Prólogo {- short="Antes"}`). En los demás temas el marcador se quita del título.
- **Aviso cuando una cabecera del libro no cabe en una línea**, en lugar de partirse en dos (y,
  en pantalla, partir también el título del libro). Se mide en la primera impresión, con la
  fuente de las cabeceras; propone un título corto o un `running-title` más corto.
- **Las cifras de las tablas se pueden copiar y buscar en todos los visores.** Con Inter, pdf.js
  (Firefox y muchos visores) no extraía como texto las cifras tabulares (`tabular-nums`) que
  usan las tablas de todos los temas: en los PDF de ejemplo se perdían 116 dígitos, y en
  `tech_magazine` también algunos del texto corrido. Inter asigna 745 de sus variantes a códigos
  de uso privado, y Chromium escribía en el PDF esos códigos en lugar de la cifra (la cifra solo
  quedaba en una marca `/ActualText`, que pdf.js no lee). mdrender trae ahora Inter 4.1.1 sin
  esos códigos (`scripts/fonts/inter.py`, en `src/assets/fonts/inter/`); el dibujo de las
  letras no cambia. El índice del libro de divulgación vuelve a usar cifras tabulares.
- `inter-ui` pasa a ser dependencia de desarrollo: solo la usa el script que genera las fuentes.

## 3.1.3 — 2026-12-03

- **Los íconos se activan con `--icons`** (o `icons: true` en el front matter o en
  `mdrender.config.json`). Por omisión quedan apagados: cada `coleccion:nombre` se quita del
  texto y la caja muestra solo su texto; `-v` cuenta los que se dejaron fuera. En la 3.1 se
  dibujaban siempre: un documento con íconos necesita ahora `--icons` para mostrarlos.
- **Íconos grandes en las cajas.** Con los íconos activos, el de una caja mide unas dos líneas de
  texto y va encima del texto, centrado; la caja crece para darle lugar. `--icon-size 1` (o
  `iconSize: 1`) vuelve al ícono delante del texto, a la altura de la letra, y un diagrama puede
  elegir el suyo con `%% @icon-size: 1` o `%% @icon-size: 2`. Los íconos de las flechas y de los
  títulos de subgrafos siguen a la altura de la letra.

## 3.1.2 — 2026-12-03

- **Íconos con líneas de 1,5.** Todos los íconos de los diagramas, de cualquier colección, se
  dibujan con líneas de 1,5 en la cuadrícula de 24 de Lucide, en lugar de 2: más livianos junto
  al texto. `--icon-stroke <grosor>` (o `iconStroke` en el front matter o en
  `mdrender.config.json`, de 0,5 a 4) lo cambia; `--icon-stroke 2` vuelve al grosor de Lucide.
  Cada línea se escala en la misma proporción. `mdrender icons --catalog` también acepta
  `--icon-stroke`.

## 3.1.1 — 2026-12-03

- **Mermaid 12.4.1** (antes 12.1.0), con KaTeX 0.18.10: corrige los dos avisos leves de
  seguridad que quedaban, y `npm audit` queda sin vulnerabilidades. Pasó las pruebas de contrato
  de la disposición inteligente. Lo único que cambia en el dibujo son los círculos con poco
  texto: se ajustan a él, en las dos disposiciones. Antes toda etiqueta medía al menos 120 px, y
  un círculo con «Procesar» o un «+» medía 186 px de ancho; ahora unos 93 y 54 px. La
  disposición inteligente sigue dejando el de un signo corto un poco más ceñido (40 px).

## 3.1.0 — 2026-12-03

Excepción a la regla de la 3.0.0: la disposición inteligente por omisión cambia el dibujo de
algunos diagramas de flujo, que en rigor sería un cambio incompatible, pero sale en una versión
menor. Para conservar el dibujo de la 2.x y la 3.0, usa `--mermaid-layout classic` (o
`mermaidLayout: classic` en el front matter o en `mdrender.config.json`).

- **La disposición inteligente es la de omisión, en todos los temas.** Cada diagrama de flujo
  compite con su dibujo de Mermaid y se queda el que imprime mejor; en caso de duda, el de
  Mermaid. Deja de ser experimental. `--mermaid-layout classic` (o `mermaidLayout: classic`)
  vuelve a la disposición de Mermaid de siempre. `mdrender doctor` nombra la disposición solo
  cuando no es la de omisión.
- **Íconos delante del texto en los diagramas de flujo.** `lucide:database Datos` pone el ícono
  `database` delante de «Datos», a la altura de la letra, en su color y como dibujo vectorial,
  en la disposición clásica y en la inteligente. Sin conexión: los íconos van dentro de
  mdrender.
  - **Tres colecciones incluidas:** Lucide (más de 2 000 íconos de uso general, licencia ISC),
    `imma-chess` (las 12 piezas de ajedrez) e `imma-ia` (36 íconos de redes neuronales,
    búsqueda, entrenamiento y evaluación), las dos del autor, con licencia Apache 2.0.
  - **Colecciones propias:** los archivos `.json` en formato Iconify de la carpeta `iconos/`
    junto al documento. Se pueden usar varias a la vez.
  - Lo que solo se parece (`10:30`, `http://…`) queda como está. Un ícono que no existe en una
    colección conocida queda como texto, con un aviso.
- **`mdrender icons`** (o `mdrender iconos`): las colecciones que puede usar un documento, con su
  número de íconos y su licencia; `mdrender icons <colección>` lista sus íconos por categoría;
  `--search` los busca por nombre; `--catalog archivo.html|.pdf` los dibuja todos, cada uno con
  lo que hay que escribir.

## 3.0.0 — 2026-12-03

Cambios incompatibles, en todos los temas. Un documento que contenga alguna de estas
construcciones sale distinto que en la 2.24; los demás salen igual:

- **Título propio en los avisos:** `> [!NOTE] En pocas palabras` es un aviso con ese título (como
  en Obsidian); hasta la 2.24 era una cita normal que mostraba «[!NOTE] En pocas palabras». Para
  conservar la cita, escapa el corchete: `> \[!NOTE] …`.
- **Títulos sin número:** `{-}` o `{.unnumbered}` al final de un título (como en Pandoc) se
  quita y deja el título sin número en los temas que numeran secciones; hasta la 2.24 se
  imprimía tal cual. Para conservarlo, escapa la llave: `\{-}`.
- **Notas laterales:** `> [!SIDE]`, `> [!TERM] Término` y `> [!PULL]` (nota, definición y cita
  destacada) son avisos sencillos, pensados para la columna lateral del tema de libro que viene;
  hasta la 2.24 eran citas normales que mostraban el marcador. Para conservar la cita, escapa el
  corchete: `> \[!SIDE] …`.
- **Leyenda numerada de un diagrama:** en `academic_basic`, `preprint` y `open_access`, un
  párrafo `Figura: …` (o `Figure: …`) justo antes o después de un diagrama pasa a ser su leyenda,
  numerada como las figuras («Figura 2: …»), igual que `Table: …` con las tablas; hasta la 2.24
  era un párrafo normal. Para conservar el párrafo, escapa los dos puntos: `Figura\: …`.

Novedades:

- **Tema `popular_science`:** libros de divulgación ilustrados, en carta. Texto en Literata (en
  el repositorio, con su licencia OFL) y leyendas, recuadros y rótulos en Inter. Cada `# Título`
  es un capítulo que abre en una página propia, con la imagen y el epígrafe que lo siguen; una
  columna lateral recibe las leyendas, `[!SIDE]`, `[!TERM]` y `[!PULL]`; las notas se reúnen al
  final de cada capítulo; figuras y tablas se numeran por capítulo («Figura 1.2»). Portada,
  créditos y dedicatoria salen del front matter (`publisher`, `edition`, `isbn`, `copyright`,
  `credits`, `dedication`, `running-title`, `accent-secondary`), y el índice lleva los números
  de página: el libro se imprime dos veces, la primera para ubicar cada capítulo. El HTML es de
  lectura continua. Ejemplo: [`examples/libro-divulgacion.md`](examples/libro-divulgacion.md).
- **PDF de imprenta del tema `popular_science`** (`--target print`, o `both` para los dos PDF):
  `libro.print.pdf` con páginas en espejo (la columna lateral va siempre en el margen exterior),
  capítulos, dedicatoria e índice en página impar con páginas en blanco donde hace falta,
  sangrado (`--bleed`, 3 mm por defecto) con TrimBox y BleedBox, marcas de corte
  (`--crop-marks`), páginas de relleno al final hasta un múltiplo de `--pad-pages` (2 por
  defecto), texto en negro puro, sin enlaces, y avisos para las imágenes de menos de 300 ppp a
  su tamaño impreso. Estas opciones dependen de la imprenta, no del libro: se dan en la línea de
  órdenes o en `mdrender.config.json`, y el front matter las ignora con un aviso.
- **PDF/X-4 para la imprenta:** el PDF de imprenta es PDF/X-4 (versión 1.6, intención de salida,
  metadatos XMP coherentes con `Info`) con el perfil CMYK que dé la imprenta
  (`--output-profile archivo.icc`, y `--output-condition` para el nombre de la condición de
  impresión, como `FOGRA39`). Los colores pasan de RGB del dispositivo a sRGB y el texto negro
  se imprime solo con tinta negra; no quedan enlaces, marcadores ni destinos. Sin perfil, la
  conversión explica qué pedirle a la imprenta; `--pdfx none` da el PDF con sangrado, cajas y
  color convertido pero sin intención de salida.

  El PDF de imprenta está verificado con Ghostscript y qpdf, pero **todavía no con una prueba
  impresa ni con un verificador PDF/X-4** (Acrobat o la revisión previa de la imprenta): antes
  de la primera tirada, pide a la imprenta que revise el archivo.

- **Documentación:** el README tiene una sección nueva, «Libro para la imprenta», con lo que hay
  que pedirle a la imprenta y lo que hace cada opción, y `docs/ESPECIFICACION_TEMAS.md`
  documenta el tema `popular_science` y las construcciones nuevas en todos los temas.
- **Diagramas anchos:** ` ```mermaid wide ` marca un diagrama que ocupa también la columna
  lateral (clase `figure-wide`). En los temas de revista y `academic_basic` ya ocupaba las dos
  columnas.
- **Dependencias actualizadas por avisos de seguridad:** `markdown-it` 15.0.3 (dos casos de
  tiempo cuadrático con HTML en línea y con definiciones de enlace largas), DOMPurify 3.5.1 dentro
  de `mermaid` y `puppeteer-core` 25.19.0 (con `ws` 8.23.1). También las herramientas de desarrollo
  (`cross-spawn`, `minimatch`, ESLint). `mermaid` sigue fijado en 12.1.0: la 12.4.1 cambia el tamaño
  del círculo en la disposición clásica y no pasa las pruebas de los retoques. Quedan dos avisos
  leves de la copia de KaTeX que trae Mermaid, que se corrigen al subir Mermaid.

## 2.24.0 — 2026-12-01

- **La disposición inteligente prefiere la letra grande.** Entre dos dibujos válidos gana el que
  imprime la letra claramente más grande (más de 0,3 de escala) antes de mirar la retícula o lo
  compacto. Los anillos no entran en esta comparación. En los 92 diagramas reales del autor
  cambian 9, todos a una letra de 0,91 a 1,00; la media pasa de 0,88 a 0,92.
- **Subgrafos anidados en la disposición inteligente.** El motor de bloques coloca cada subgrafo
  con los que contiene, a cualquier profundidad. Las flechas que salen de un subgrafo o llegan a
  él empiezan y terminan en su borde, y las que atravesarían una caja ajena la rodean. Antes,
  estos diagramas se quedaban en classic.
- **Puentes en los cruces.** En la disposición inteligente, donde dos flechas se cruzan en un
  tramo recto, la más horizontal salta sobre la otra con un pequeño arco.
- **`tech_magazine`: los diagramas se dibujan para el interior de su tarjeta**, en los dos modos.
  Antes se dibujaban al ancho de la columna y la tarjeta los reducía al imprimirlos; ahora la
  escala que informa `-v` es la que se imprime. Cambia la salida de classic en ese tema.

## 2.23.1 — 2026-12-01

- **La disposición inteligente es más rápida.** En los 92 diagramas reales del autor tardaba 2,57
  veces lo que `classic`; ahora, entre 1,6 y 1,7, dentro del límite de 2. El dibujo elegido y su
  escala no cambian en ninguno.
  - Las cajas iguales solo se ensayan en los dibujos que pueden ganar.
  - Los intentos de autofit no se retocan; solo el que se conserva.
  - Los retoques y la lectura de colores leen el dibujo una sola vez.
  - El motor inteligente trabaja en una segunda pestaña del navegador, a la vez que el clásico.

## 2.23.0 — 2026-12-01

Retoques de la disposición inteligente (`--mermaid-layout smart`), pedidos por el autor en las
galerías ciegas:

- **Orden de lectura.** Las cajas sin flechas y los subgrafos que ninguna flecha cruza salen en
  el orden en que se escribieron, de arriba abajo y de izquierda a derecha. Antes, Mermaid los
  colocaba en un orden propio: por ejemplo, el segundo subgrafo arriba, o los planos de una
  lista mezclados.
- **Signos pequeños.** Un «+» u otro signo corto en un círculo sale del tamaño de una caja.
  Antes, Mermaid 12 le daba un círculo de unos 186 px. Las flechas siguen llegando a su borde.
- **Rótulos libres.** El rótulo de una flecha que pisaría una caja, otro rótulo o la punta de
  una flecha se mueve a un lugar libre de su propia flecha.
- En los 92 diagramas reales del autor no cambia el dibujo elegido ni la escala de ninguno.

## 2.22.0 — 2026-12-01

- **Subgrafos como un solo bloque** en la disposición inteligente (`--mermaid-layout smart`).
  Lo pidió el autor en dos rondas de la galería ciega.
  - Los subgrafos vecinos que están lado a lado salen con el mismo borde superior e inferior.
  - Los apilados salen con el mismo borde izquierdo y derecho.
  - Un marco solo crece hacia espacio libre, sin pisar otros nodos, marcos, rótulos ni
    flechas, y dentro del subgrafo que lo contiene. Los nodos no se mueven.
  - En los 92 diagramas reales del autor cambian 5 de los 24 que tienen subgrafos, sin cambiar
    el dibujo elegido ni la escala.

## 2.21.0 — 2026-11-30

- **El criterio de la disposición inteligente ve la forma.** Entre los dibujos que cumplen las
  condiciones (letra de al menos 50 %, sin solapes, flechas que tocan su forma), ahora gana
  primero el que está claramente mejor en retícula, con sus cajas en filas y columnas, aunque
  sea menos compacto. Después siguen el más compacto y el mejor centrado, como antes.
  - Calibrado con los 170 votos de las tres rondas de la galería ciega: coincide con el autor
    en el 67 % de los pares, frente al 61 % de la regla anterior, sin perder en las rondas 1 y 2.
  - Los anillos redondos quedan fuera de ese paso.
  - En los 92 diagramas reales del autor cambia el dibujo de 6, sin bajar la letra en ninguno.
    Dos filas largas, por ejemplo, pasan de letra al 55 % a letra al 100 %.
  - `-v` dice «tidier» cuando gana por la retícula.

## 2.20.0 — 2026-11-30

- **Cajas de un mismo tamaño** en la disposición inteligente (`--mermaid-layout smart`). Era el
  comentario más repetido del autor en la galería de 92 diagramas reales.
  - Las cajas rectangulares de un diagrama salen todas del ancho de la más ancha, y las de una
    misma fila, del alto de la más alta.
  - Vale para classic, para classic girado y para los motores propios.
  - Si eso achica la letra más de un 5 %, se iguala menos: las cajas en línea, luego las de
    cada fila, y por último solo los altos.
  - Los rombos, círculos y demás formas quedan como están.
  - `%% @boxes: natural` deja cada caja del tamaño de su texto.
  - En los 92 diagramas, 66 salen con cajas iguales, y el tiempo sube un 14 %.

## 2.19.2 — 2026-11-30

Ajustes de la disposición inteligente (`--mermaid-layout smart`), tomados de cómo describió el
autor la disposición de 92 diagramas reales:

- **Serpentina y hub, solo cuando el diagrama no cabe como está escrito.** Una cadena que cabe
  en una columna o en una fila sigue así, y un árbol queda con el padre centrado sobre sus
  hijos. `%% @archetype:` sigue forzando una forma.
- **Los ciclos de cuatro pasos** se dibujan como un rectángulo, en sus cuatro esquinas, con
  lados rectos.
- **Un bucle que una decisión deja** (un «mientras») ya no se dibuja como anillo, sino en
  capas, con el retorno por un costado.

## 2.19.1 — 2026-11-28

- **Anillo más legible** en la disposición inteligente (`--mermaid-layout smart`). El anillo
  para ciclos puede ser más alto que ancho, que aprovecha el alto de una página vertical, y sus
  cajas parten el texto en dos o tres renglones. En A4, la letra de un ciclo de seis pasos pasa
  del 58 % al 80 % de su tamaño.

## 2.19.0 — 2026-11-28

- **Disposición inteligente de diagramas de flujo** (`--mermaid-layout smart` o
  `mermaidLayout: smart`), experimental y no se usa por defecto. mdrender reconoce la forma de
  cada `flowchart`/`graph` y lo dispone con el motor que le corresponde; Mermaid sigue
  dibujando formas, estilos y flechas.
  - **Serpentina** para cadenas de 8 pasos o más: filas de izquierda a derecha unidas por un
    retorno de carro.
  - **Anillo** para ciclos.
  - **Hub** para un nodo del que cuelgan casi todos.
  - **Bloques** para subgrafos.
  - **Capas** (ELK) para el resto:
    - los «no» de una decisión hacia el costado y los retornos por un canal lateral;
    - las bases de datos y registros a los que escriben varios pasos, en un carril aparte;
    - flechas que tocan rombos, círculos y cilindros, y cada arista con su propio punto de
      salida.
  - **Elección entre classic, classic girado y smart.** La regla está calibrada con 78 votos a
    ciegas:
    - quedan fuera los dibujos con letra por debajo del 50 %, cajas solapadas, aristas que
      atraviesan cajas o flechas que no tocan su forma;
    - entre los demás, gana el más compacto y, si no, el mejor centrado;
    - en caso de duda, se queda classic.
  - **Directivas en el diagrama:** `%% @layout: smart|classic`, `%% @archetype: …`,
    `%% @sidecar: …` y `%% @spine: …`.
  - **`-v`** dice qué motor dibujó cada diagrama y por qué, o por qué se quedó classic.
  - Ejemplo nuevo: `examples/diagramas-inteligentes.md`.
- `npm run bench:mermaid` compara también los tiempos de `smart` con los de `classic`. El
  límite es 2 veces el tiempo de classic; en el banco de pruebas, smart tarda 1,25 veces.

## 2.18.0 — 2026-11-23

- **Tema `open_access`** (`--theme open_access`), que no se usa por defecto: un artículo de
  revista de acceso abierto.
  - Primera página con franja de la revista y barra lateral con insignia «Acceso abierto», cita
    sugerida en estilo Vancouver, editor, fechas, licencia, correspondencia y DOI.
  - Source Serif 4 (incrustada en el PDF) en el texto e Inter en títulos y metadatos; secciones
    numeradas «1.», «1.1.» en el color de acento; ecuaciones numeradas; «**Figura 1.**» y
    «**Tabla 1.**»; secciones finales pequeñas tras `[[backmatter]]`.
  - Encabezado con la revista y «autores · título abreviado»; pie con el registro del artículo
    y «n de N».
  - Front matter: `journal`, `article-type`, `volume`, `article-number`, `doi`, `license`,
    `received`, `accepted`, `published`, `editor`, `correspondence`, `citation`, `short-title`,
    `short-authors` y `accent`.
- **`authors` estructurado** en cualquier tema: nombre, afiliaciones, ORCID, correo y autor de
  correspondencia, que se marca con «*» y una nota bajo las afiliaciones.
- **Resumen estructurado** en cualquier tema: `abstract` como mapa de apartados (Antecedentes,
  Métodos, Resultados, Conclusiones…).

## 2.17.0 — 2026-11-23

- **Tema `preprint`** (`--theme preprint`), que no se usa por defecto: un artículo como lo
  imprime la clase `article` de LaTeX, el aspecto habitual de los preprints de arXiv.
  - CMU Serif (Computer Modern Unicode) en texto, títulos y encabezado, la misma familia de las
    fórmulas de KaTeX; CMU Typewriter en el código. Ambas van incrustadas en el PDF.
  - Bloque de título centrado, resumen angosto, secciones y ecuaciones numeradas, «Figura 1:»
    bajo las figuras, «Tabla 1:» sobre las tablas y referencias «[1]».
  - Encabezado «PREPRINT — fecha» desde la página 2 y número de página centrado.
  - Sello opcional en el margen izquierdo de la página 1, con el texto de `preprint-stamp`.
- **Numeración de secciones** con `number-sections: true` en cualquier tema (por defecto en
  `preprint`): «1 Introducción», «1.1 …», también en el índice y los marcadores del PDF.
- **Leyendas de tabla de Pandoc** en `academic_basic` y `preprint`: una línea `Table: …` antes
  o después de una tabla es su leyenda; `preprint` la numera («Tabla 1:»).
- **Secciones finales**: una línea `[[backmatter]]` marca el comienzo de las secciones finales,
  que no se numeran; una lista numerada bajo «Referencias» es la lista de referencias.
- Las ecuaciones con `\tag`, `\notag` o `\nonumber` quedan fuera de la numeración automática.
- Los avisos de licencias del ejecutable incluyen las licencias en archivos `OFL.txt`.

## 2.16.6 — 2026-11-21

- **Marca de agua en Adobe Acrobat**: el texto de `--watermark` se veía la primera vez que se
  mostraba una página y desaparecía al volver a ella. Su degradado, recortado a la forma de las
  letras (`background-clip: text`), quedaba escrito en el PDF como una cadena de máscaras
  suaves, que Acrobat no conserva en su caché. Ahora cada letra lleva un color sólido del
  degradado (azul → cian → violeta, igual que antes): el PDF ya no tiene máscaras para la marca.
- **Marca de agua con su color y transparencia originales**: ahora que va por encima del
  contenido (2.16.5) se ve en todas las páginas, así que el texto vuelve al aspecto anterior a la
  2.16.3: 10 % de opacidad (14 % en los temas oscuros) y el cian original del degradado.

## 2.16.5 — 2026-11-21

- **Marca de agua visible en todas las páginas**: aun con la 2.16.3, la marca iba debajo del
  contenido, así que las figuras y las tablas la tapaban y en las páginas de texto denso se
  perdía: parecía cortada o no aparecía. Ahora va por encima, fundida con el contenido
  (`multiply` en las páginas claras, `screen` en las oscuras): tiñe el papel, las figuras y las
  tablas sin tapar el texto, que conserva su color. La portada de los temas de revista sigue
  limpia. El PDF sigue siendo vectorial.

## 2.16.4 — 2026-11-21

- **Tablas anchas en los temas de revista** (`tech_magazine` y `tech_magazine-dark`): desde la
  2.14.0, una tabla más ancha que su columna (por ejemplo, con rutas de código largas) se salía
  por el borde de la página. Ahora se mide al imprimir: si no cabe en su columna, ocupa las dos,
  como un diagrama; las que caben siguen en su columna. Si una tabla no cabe ni a todo el ancho,
  el código de sus celdas se parte en varias líneas, y las palabras sólo si no hay otro remedio.

## 2.16.3 — 2026-11-21

- **Marca de agua legible**: el texto de `--watermark` quedaba tan tenue (10 % de opacidad) que
  parecía cortado o no se veía: el cian del centro del degradado casi no se distinguía del
  papel. Ahora va al 18 % (22 % en los temas oscuros) y en negrita, y en las páginas claras el
  cian del degradado se oscurece hasta la luminosidad del azul y del violeta, de modo que la
  palabra se lee entera y pareja. Los campos de luz no cambian.

## 2.16.2 — 2026-11-20

- **Marca de agua**: el texto de `--watermark` se imprime tal como se escribe, respetando
  mayúsculas y minúsculas (antes se pasaba siempre a mayúsculas). El tamaño de la letra tiene
  en cuenta que las minúsculas son más estrechas, así que el texto sigue ocupando la diagonal.

## 2.16.1 — 2026-11-19

- **Epígrafes de figuras en `academic_basic`**: una imagen seguida, en la línea siguiente del
  mismo párrafo, de «**Figura N.** …» (`![alt](img.png)\` y debajo el epígrafe) se imprimía
  como un párrafo normal, sin el estilo de epígrafe. Ahora es una figura con ese epígrafe debajo
  de la imagen, tal como se escribe (sin el «Fig. N.» automático), en Inter al 90 % y centrado
  en su columna (o en el ancho completo con `#wide`).

## 2.16.0 — 2026-11-19

- **Epígrafes en `academic_basic`**:
  - un párrafo que empieza con «**Tabla N.**» justo antes o después de una tabla es su
    epígrafe: se imprime debajo de la tabla, a todo el ancho, y no se separa de ella;
  - un párrafo que empieza con «**Figura N.**» junto a un diagrama Mermaid se imprime debajo
    del diagrama, también a todo el ancho;
  - junto a una imagen, ese párrafo queda donde está, con el estilo de epígrafe;
  - se reconocen también `Table`, `Cuadro`, `Tabela`, `Tableau`, `Tabelle`, `Figure`, `Fig.`,
    `Gráfico`, `Gráfica`, `Diagrama`, `Abbildung`. El texto y el número quedan como se
    escriben;
  - todos los epígrafes, también los de las figuras, van en Inter al 90 % del tamaño del texto
    (antes, los de figura al 80 %) y centrados: los de tablas y diagramas en el ancho
    completo, los de figuras en su columna (o en el ancho completo con `#wide`).

## 2.15.0 — 2026-11-10

- **Revista `Introspect`**: el paquete trae la carpeta `tech_magazine/Introspect/`, con las
  mismas cuatro portadas y el mismo `magazine.json` (acento, tintas y velos) que
  `AlphaZeroChess`. `magazine-name: Introspect` ya tiene portada y pone «Introspect» en la
  cabecera y el pie. `AlphaZeroChess` no cambia y sigue siendo el valor por defecto.
- **Licencia de las portadas**: las portadas de revista del paquete (`tech_magazine/`, imágenes
  y `magazine.json`) se distribuyen desde esta versión bajo CC BY-NC-ND 4.0 (titular: Ivan
  Montenegro, IMMA AI Works), no bajo la MIT del código. Ver `tech_magazine/LICENSE.md`; el
  campo `license` de `package.json` pasa a `MIT AND CC-BY-NC-ND-4.0` y los ejecutables traen
  `LICENSE-tech_magazine.md`. Las versiones 2.14.1 y anteriores siguen bajo MIT.

## 2.14.1 — 2026-11-10

- **Figuras tan altas como la página** (temas `academic_basic`, `tech_magazine` y
  `tech_magazine-dark`), en el PDF:
  - la leyenda ya no queda sola en la página siguiente: la imagen se reduce lo justo para dejar
    sitio a su leyenda, que se mide al imprimir, sea de una línea o de varias;
  - en los temas de revista, una imagen recortada en altura ya no se estira a lo ancho: conserva
    sus proporciones, centrada y con sus esquinas redondeadas.

## 2.14.0 — 2026-11-10

- **Temas de revista a dos columnas** (`tech_magazine` y `tech_magazine-dark`), en el PDF:
  - el artículo se diagrama a dos columnas; la portada sigue sola en la página 1, a sangre y
    sin cambios. Los diagramas, las figuras anchas y los títulos `#` ocupan las dos columnas;
    las tablas, las notas, las citas destacadas y el código quedan en su columna, y las tablas
    no se parten;
  - un título nunca queda solo al pie de una columna o página, ni partido entre dos;
  - márgenes laterales de 16 mm (antes 24 mm). El HTML sigue a una sola columna.

## 2.13.0 — 2026-11-08

- **Ideas clave en los temas de revista** (`tech_magazine` y `tech_magazine-dark`): las notas
  `> [!NOTE]` son ahora una tarjeta teñida con el color de acento, con el texto grande en
  Fraunces seminegrita (Google Fonts, incluida en el paquete), alineado a la izquierda y sin
  partir palabras. Una primera línea solo en negrita sigue siendo la etiqueta. Las demás alertas
  conservan la tarjeta gris. Fraunces solo se incrusta en el PDF cuando hay una nota.

## 2.12.1 — 2026-11-08

- **Temas de revista** (`tech_magazine` y `tech_magazine-dark`): en el PDF, los párrafos se
  justifican, con las palabras partidas con guion, como en los demás temas. Las citas
  destacadas quedan alineadas a la izquierda. `--no-justify` vuelve a la columna sin justificar.

## 2.12.0 — 2026-11-08

- **Más acabado en los diagramas Mermaid**, en todos los temas:
  - las figuras, los actores y las notas se rellenan con un degradado vertical muy suave de su
    color, también el que pone el autor con `classDef` o `style`; los subgraphs mantienen su color
    liso. La transparencia de los rellenos se conserva en el PDF, que sigue siendo vectorial;
  - los subgraphs llevan un encabezado detrás del título: una franja algo más oscura que el resto
    del subgraph, o algo más clara cuando el subgraph es oscuro. Mermaid deja unos píxeles más
    alrededor del título para que la franja no toque los nodos.

## 2.11.1 — 2026-11-06

- **Diagramas Mermaid en los temas de revista** (`tech_magazine` y `tech_magazine-dark`): un
  diagrama tan alto como la página ya no deja su tarjeta vacía en una página y el dibujo en la
  siguiente. El diagrama se reduce ahora a la altura útil menos el relleno de la tarjeta, así que
  la tarjeta entera cabe en su página.

## 2.11.0 — 2026-11-06

- **Acabado de los diagramas Mermaid**, en todos los temas:
  - esquinas ligeramente redondeadas en todas las figuras: rectángulos, subgraphs, actores y
    notas, y también rombos, hexágonos, paralelogramos, trapecios y banderas, redibujados con
    las esquinas suavizadas;
  - títulos de los subgraphs en negrita, medidos así por Mermaid para que no se desborden;
  - rellenos de figuras y subgraphs con su color, pero al 72 % de opacidad, para que se vean el
    fondo y las marcas de agua. Se quitó la sombra del estilo de Mermaid 12, que agrisaba los
    rellenos translúcidos; los PDF con diagramas pesan menos, porque Chrome la guardaba como
    imagen.

## 2.10.0 — 2026-11-04

- **Tema de revista de tecnología** `--theme tech_magazine` (o `tech_magazine-dark`, con la
  página en negro), que no se usa por defecto:
  - con `title`, portada a sangre con una imagen de `tech_magazine/<magazine-name>/`, el nombre
    de la revista, la etiqueta, el título, la bajada y la firma;
  - Inter de 300 a 800 en una columna sin justificar, Newsreader en la bajada, la capitular y
    las citas destacadas; alertas como recuadros, tablas como fichas técnicas, código en
    tarjetas oscuras;
  - pie con la revista, la fecha y el número de página, sin pie en la portada.
- Front matter de la portada: `magazine-name` (por defecto `AlphaZeroChess`, con 4 portadas
  incluidas), `cover` (número de imagen; al azar si falta), `cover-text` (`top` o `bottom`),
  `cover-ink` (`dark` o `light`) y `accent`. Un `magazine.json` en la carpeta de la revista
  fija su acento y la tinta de cada portada.
- Nueva especificación del Markdown que esperan los temas `academic_basic` y `tech_magazine`:
  [docs/ESPECIFICACION_TEMAS.md](docs/ESPECIFICACION_TEMAS.md).

## 2.9.0 — 2026-10-29

- Los elementos de listas con viñetas y numeradas (también anidadas o dentro de citas y
  alertas) se justifican en el PDF como los demás párrafos, con partición de palabras. El
  código y las tablas dentro de una lista siguen alineados a la izquierda.

## 2.8.1 — 2026-10-29

- Tema `academic_basic`: márgenes laterales de 8 mm (antes 16 mm), con más ancho para las dos
  columnas. Los márgenes superior e inferior siguen en 18 mm.

## 2.8.0 — 2026-10-28

- **Tema académico** `--theme academic_basic` (o `theme: academic_basic`), con el aspecto de
  un artículo de revista científica:
  - texto en STIX Two Text (incrustada en el PDF) y títulos, leyendas y tablas en Inter;
  - en el PDF, dos columnas justificadas con sangría de párrafo; el bloque de título, las
    tablas, los diagramas y las figuras anchas ocupan las dos;
  - imágenes solas como figuras numeradas («Fig. 1.») con el texto alternativo como leyenda,
    y `#wide` al final de la ruta para que ocupen las dos columnas;
  - tablas con tres líneas, sin rejilla;
  - márgenes de 18 × 16 mm, texto de 9,5 pt e Inter por defecto.
- **Bloque de título para artículos**, con cualquier tema: `kicker` (etiqueta sobre el título),
  `affiliations` (numeradas), `abstract` y `keywords` en el front matter, y `^1,2^` en
  `author` para las afiliaciones en superíndice.

## 2.7.0 — 2026-10-23

- `--watermark-field` pone ahora dos campos de luz en cada página: arriba a la izquierda (antes
  arriba a la derecha) y uno nuevo abajo a la derecha. El campo junto al título de la primera
  página no cambia.

## 2.6.1 — 2026-10-22

- **PDF mucho más livianos con los campos de luz.** Chrome convertía los degradados CSS del
  campo en varias imágenes por página. Ahora el campo es un SVG que queda en el PDF como
  sombreado vectorial, con el mismo aspecto:
  - con `--watermark-field`, el README pasa de 3,0 MB a 0,41 MB (antes unos 290 KB más por
    página, ahora unos 7 KB en total);
  - con el tema Anti-Gravity, el campo junto al título ya no añade ~140 KB a cada documento
    con título (el ejemplo pasa de 332 KB a 195 KB).

## 2.6.0 — 2026-10-22

- **Marcas de agua** con el degradado Anti-Gravity, solo en el PDF y desactivadas por defecto:
  - `--watermark <texto>` (o `watermark:`): texto en diagonal en cada página, ajustado al
    tamaño y la orientación de la hoja;
  - `--watermark-field` (o `watermarkField: true`): campo de luz en la esquina de cada página.

  Van detrás del contenido y funcionan con cualquier tema.

## 2.5.0 — 2026-10-22

- **Nuevo estilo por defecto: Anti-Gravity**, tomado del design system del mismo nombre y
  llevado a páginas. Incluye:
  - colores del sistema y títulos en Manrope 600 con interletrado negativo;
  - etiquetas en JetBrains Mono, en mayúsculas: autor y fecha sobre el título, índice,
    encabezado y pie;
  - código, tablas, citas y alertas como superficies suaves;
  - diagramas Mermaid con los mismos colores;
  - un campo de luz tenue junto al título de la primera página.
- `--theme antigravity-dark` es su versión oscura. **Para conservar el aspecto anterior:**
  `--theme light` (o `theme: light` en `mdrender.config.json`); `--theme dark` sigue
  disponible.

## 2.4.0 — 2026-10-22

- **Párrafos justificados en el PDF**: los del texto, las citas y las alertas, con partición de
  palabras según el idioma del documento (español, inglés, portugués, francés, alemán e
  italiano). Listas, tablas, notas al pie, índice y diagramas siguen alineados a la izquierda,
  y el HTML no cambia. `--no-justify` (o `justify: false`) lo desactiva. El texto del PDF solo
  lleva el guion donde una palabra se corta: copiar y buscar siguen funcionando.

## 2.3.0 — 2026-10-16

- **Manrope es la nueva tipografía por defecto** del texto, el encabezado, el pie y los
  diagramas Mermaid. `--font inter` (o `font: inter`) conserva Inter, la de versiones
  anteriores. Manrope no tiene cursivas (el navegador inclina la normal) y toma de Inter los
  símbolos que le faltan (`→`, `✓`, `≤`…).

## 2.2.0 — 2026-10-15

- **Autoajuste de diagramas de flujo Mermaid** (`flowchart`/`graph`): cada diagrama se dibuja
  con varios anchos de ajuste de etiquetas y se elige el que imprime el texto más grande (a igual
  legibilidad, el más bajo), nunca más pequeño que tal como está escrito. Si sigue por debajo del
  75 % de su tamaño, se prueba el otro eje (`LR` → `TB`, `TD` → `LR`) y se gira si gana al menos
  15 puntos. En el banco de pruebas, la escala media del texto pasa de 0,80 a 0,98 y ningún
  diagrama queda por debajo de 0,6.
  - `--mermaid-flip never` (`mermaidFlip`) conserva la dirección; `--no-mermaid-autofit`
    (`mermaidAutofit: false`) lo desactiva. Se respetan los diagramas con `%%{init}%%` o
    `config:` propios.
  - `-v` informa la elección por diagrama; aviso si un diagrama se imprime por debajo del 50 %.
- Un título seguido de un diagrama o una imagen ya no queda solo al pie de una página: pasa con
  ellos a la siguiente.
- `npm run bench:mermaid [-- archivo.md]` compara los diagramas de un documento con y sin
  autoajuste.

## 2.1.0 — 2026-10-15

- `mdrender doctor`: revisa instalación (versión, Node.js, `PATH`), navegador (cuál y por qué,
  arranque y versión, sandbox), una conversión real de prueba, el `mdrender.config.json`
  aplicado (errores, opciones mal escritas, valores efectivos), la caché de `setup` y el proxy.
  `--quick`, `--json`; código 1 si encuentra un problema.
- Mejor uso de la página:
  - Los bloques de código largos se parten entre páginas (al menos 4 líneas a cada lado) en
    vez de saltar enteros y dejar hasta media página en blanco; los de hasta 12 líneas siguen
    juntos.
  - `--density compact` (o `density: compact`): interlineado y espacios más ajustados.
  - `--font-size <tamaño>` (o `fontSize`): tamaño del texto, por defecto 10.5pt.
  - Mermaid usa el tamaño de letra del documento (antes 16 px) y los diagramas de secuencia no
    repiten los actores al pie.
  - Imágenes y diagramas más altos que la página se reducen para caber en una sola.

## 2.0.0 — 2026-10-13

- Márgenes por lado: `--margin-top`, `--margin-right`, `--margin-bottom`, `--margin-left`
  (también `marginTop`… en front matter y `mdrender.config.json`), por encima de `--margin`.
- Orientación con `--orientation portrait|landscape` (`--landscape` sigue funcionando).
- **Cambian los valores por defecto**: hoja **Letter** (antes A4) y márgenes de **10 mm**
  (antes 20 mm). Para el formato anterior: `--page-size A4 --margin 20mm`, o ponerlo en
  `mdrender.config.json`.
- El proceso de publicación falla al inicio, con un error claro, si falta `NPM_TOKEN`.
- Nunca sobrescribe el `.md` de entrada: `mdrender doc.md -o doc.md` termina con un error.
- Avisa de opciones desconocidas en `mdrender.config.json` y sugiere la correcta
  (`"margn"` → `"margin"`).
- Escritura segura: el PDF/HTML se escribe en un archivo temporal y se renombra al final; un
  fallo no deja archivos a medias y conserva la versión anterior. Mensaje claro si el archivo
  está abierto en otro programa.
- Avisa si un encabezado o pie no cabe (margen superior o inferior menor de 10 mm).

## 1.0.1 — 2026-10-12

- Corrige un error EPIPE sin capturar cuando la salida se corta con una tubería
  (por ejemplo `mdrender --help | head`); ahora el comando termina normalmente.
- El flujo de publicación se puede lanzar a mano con la versión
  (Actions → Release → Run workflow).

## 1.0.0 — 2026-10-04

Primera versión estable.

- Markdown → PDF y HTML autocontenido con Inter (texto) y JetBrains Mono (código).
- GFM: tablas, listas de tareas, tachado, enlaces automáticos, notas al pie, alertas
  `> [!NOTE]`, resaltado de código.
- Ecuaciones LaTeX con KaTeX (`$…$`, `$$…$$`, ` ```math `) y diagramas Mermaid.
- Página: tamaño, márgenes, orientación, encabezado/pie con números de página, tabla de
  contenidos, marcadores y PDF etiquetado.
- Front matter YAML y `mdrender.config.json`; idioma por defecto español.
- Lotes (archivos, carpetas, patrones), `--watch`, `mdrender preview` con recarga en vivo.
- Temas claro, oscuro o CSS propio.
- `mdrender setup` descarga Chrome Headless Shell si no hay navegador.
- Seguridad: sin JavaScript del documento, sin descargas de red salvo `--allow-remote`.
- `--quiet` y `--verbose`.
- Ejecutables independientes para Windows x64 y Linux x64/arm64; paquete npm
  `@imontene/mdrender`.
