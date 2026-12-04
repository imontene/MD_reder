# MD_reder · `mdrender`

**Convierte archivos Markdown (`.md`) en PDF y HTML desde la línea de comandos, en Windows y
Linux**, con ecuaciones LaTeX, diagramas Mermaid y la tipografía
[Manrope](https://fonts.google.com/specimen/Manrope) (o [Inter](https://fonts.google.com/specimen/Inter)).

```bash
mdrender informe.md            # → informe.pdf
```

Ejemplo: [`examples/ejemplo.md`](examples/ejemplo.md) → [`examples/ejemplo.pdf`](examples/ejemplo.pdf)

## Características

- 📄 **Markdown → PDF o HTML autocontenido** (fuentes, imágenes y diagramas incluidos).
- ➗ **Ecuaciones** `$…$` y `$$…$$` con KaTeX, dibujadas al convertir (sin JavaScript en la salida).
- 📊 **Diagramas Mermaid**: flujo, secuencia, clases, estados, ER, Gantt, torta, mapa mental…
  Los diagramas de flujo se disponen según su forma (serpentina, anillo, hub, bloques o capas)
  cuando así se imprimen mejor que con la disposición de Mermaid.
- 🔤 **Manrope** para el texto (o **Inter** con `--font inter`) y **JetBrains Mono** para el
  código, incrustadas en el PDF.
- 🧩 **GFM**: tablas, listas de tareas, tachado, notas al pie, alertas `> [!NOTE]`,
  resaltado de código para ~35 lenguajes.
- 🖨️ Tamaño de página, márgenes, orientación, encabezado/pie con números de página,
  tabla de contenidos y marcadores del PDF.
- 🗂️ **Lotes**: varios archivos, carpetas completas o patrones `docs/**/*.md`.
- 🔁 **`--watch`** y **vista previa en vivo** en el navegador.
- 🎨 Estilo **Anti-Gravity** por defecto (con variante oscura), los temas clásicos **claro** y
  **oscuro**, el tema **académico** a dos columnas (`academic_basic`), el de **revista de
  tecnología** con portada (`tech_magazine`, con variante oscura), el de **preprint** al estilo
  arXiv en Computer Modern (`preprint`), el de **revista de acceso abierto** (`open_access`), el
  de **libro de divulgación** ilustrado con PDF para la imprenta (`popular_science`), o tu
  propio CSS.
- 🔌 **Sin conexión**: todo va empaquetado; por defecto no descarga nada de internet.
- 💻 **Windows 10/11 y Linux** (x64; arm64 en Linux), probado en ambos en cada cambio.

## Instalación

mdrender usa un navegador basado en Chromium para dibujar el PDF. **Microsoft Edge** ya viene
en Windows 10/11; en Linux sirve **Google Chrome**, **Chromium**, **Edge** o **Brave**. Se
detecta automáticamente. ¿No tienes ninguno? Ejecuta `mdrender setup` y se descarga Chrome
Headless Shell (~100 MB) en tu carpeta de usuario.

### Opción 1: ejecutable (sin instalar Node.js)

Descarga el archivo de tu sistema desde [Releases](../../releases):

| Sistema     | Archivo                                 |
| ----------- | --------------------------------------- |
| Windows x64 | `mdrender-<versión>-win-x64.zip`        |
| Linux x64   | `mdrender-<versión>-linux-x64.tar.gz`   |
| Linux arm64 | `mdrender-<versión>-linux-arm64.tar.gz` |

Descomprímelo y deja `mdrender` (o `mdrender.exe`) en una carpeta que esté en el `PATH`.
`SHA256SUMS.txt` permite verificar la descarga.

### Opción 2: npm (Node.js 22.12 o superior)

```bash
npm install -g @imontene/mdrender
mdrender --version

# o sin instalar
npx @imontene/mdrender documento.md
```

### Opción 3: desde el código fuente

```bash
git clone https://github.com/imontene/MD_reder.git
cd MD_reder
npm install
npm run build
npm link        # deja disponible el comando `mdrender`
```

## Uso

```bash
# Básico: genera documento.pdf junto al .md
mdrender documento.md

# Elegir salida, tamaño de página y tabla de contenidos
mdrender documento.md -o salida/informe.pdf --page-size A4 --toc

# HTML autocontenido
mdrender documento.md --format html

# Varios archivos, carpetas (recursivo) o patrones; -o es entonces una carpeta
mdrender capitulo1.md capitulo2.md -o pdf/
mdrender docs/ -o pdf/            # conserva la estructura de subcarpetas
mdrender "docs/**/*.md" -o pdf/   # los patrones funcionan también en Windows

# Regenerar al guardar (Ctrl+C para salir)
mdrender docs/ -o pdf/ --watch

# Vista previa en el navegador que se recarga sola al guardar
mdrender preview documento.md

# Más contenido por página
mdrender documento.md --density compact --font-size 10pt

# Variante oscura de Anti-Gravity, el estilo clásico, o un CSS propio que reemplaza el tema
mdrender documento.md --theme antigravity-dark
mdrender documento.md --theme light
mdrender documento.md --theme mi-tema.css

# Un libro: PDF de pantalla y PDF/X-4 para la imprenta (libro.pdf y libro.print.pdf)
mdrender libro.md --theme popular_science --target both --output-profile imprenta.icc

# Descargar un navegador si no tienes Chrome, Edge ni Chromium
mdrender setup

# Diagnóstico: instalación, navegador, configuración y una conversión de prueba
mdrender doctor

# Las colecciones de íconos para los diagramas, y sus íconos
mdrender icons
```

### Si algo no funciona: `mdrender doctor`

Revisa la versión y el Node.js, si `mdrender` está en el `PATH`, qué navegador se usa (y por
qué), lo arranca y convierte un documento de prueba con una ecuación y un diagrama, e indica
qué `mdrender.config.json` se aplica, con sus opciones mal escritas y los valores efectivos.
Cada problema viene con su solución sugerida; termina con código 1 si encuentra alguno.

```text
[ok]   mdrender         2.0.0, npm package (/usr/lib/node_modules/@imontene/mdrender)
[ok]   Node.js          22.23.3
[warn] PATH             the mdrender command is not in any PATH folder
                        -> add its folder to PATH (for npm: the output of `npm prefix -g`…)
[ok]   Browser          C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe
[ok]   Test conversion  PDF with an equation and a Mermaid diagram in 1840 ms
```

`--quick` omite el arranque del navegador y la conversión; `--json` produce el informe en JSON
para compartirlo.

En Windows (PowerShell o CMD) los comandos son idénticos:

```powershell
mdrender "C:\Users\yo\Documentos\notas de clase.md" -o "C:\Users\yo\Desktop\notas.pdf"
```

Con varios archivos se usa un solo navegador para todos; si uno falla, el resto se convierte
igual. `mdrender preview` sirve la página en `http://127.0.0.1` (solo accesible desde tu
equipo); `--port` fija el puerto y `--no-open` no abre el navegador.

### Opciones

| Opción                           | Descripción                                                                                                                                                                       | Por defecto           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `-o, --output <ruta>`            | Archivo de salida, o carpeta con varios archivos                                                                                                                                  | junto al `.md`        |
| `-f, --format <pdf\|html>`       | Formato de salida                                                                                                                                                                 | `pdf`                 |
| `--page-size <tamaño>`           | `Letter`, `A4`, `Legal` (también `A3`, `A5`, `Tabloid`)                                                                                                                           | `Letter`              |
| `--margin <valor>`               | Las cuatro márgenes como en CSS: `10mm`, `15mm 20mm`…                                                                                                                             | `10mm`                |
| `--margin-top <medida>`          | Margen superior, p. ej. `15mm` (prevalece sobre `--margin`)                                                                                                                       | `10mm`                |
| `--margin-right <medida>`        | Margen derecho                                                                                                                                                                    | `10mm`                |
| `--margin-bottom <medida>`       | Margen inferior                                                                                                                                                                   | `10mm`                |
| `--margin-left <medida>`         | Margen izquierdo                                                                                                                                                                  | `10mm`                |
| `--orientation <orientación>`    | `portrait` (vertical) o `landscape` (horizontal)                                                                                                                                  | `portrait`            |
| `--landscape`                    | Atajo de `--orientation landscape`                                                                                                                                                | —                     |
| `--toc`                          | Tabla de contenidos al inicio (o donde pongas `[[toc]]`)                                                                                                                          | —                     |
| `--toc-depth <n>`                | Nivel de título más profundo en la tabla de contenidos                                                                                                                            | `3`                   |
| `--header <texto>`               | Encabezado de página (ver abajo)                                                                                                                                                  | —                     |
| `--footer <texto>`               | Pie de página (ver abajo)                                                                                                                                                         | `{page} / {pages}`    |
| `--no-page-numbers`              | Sin el pie con números de página                                                                                                                                                  | —                     |
| `--font <manrope\|inter>`        | Tipografía del texto (ver abajo)                                                                                                                                                  | `manrope`             |
| `--no-justify`                   | Párrafos alineados a la izquierda en el PDF (ver abajo)                                                                                                                           | justificado           |
| `--watermark <texto>`            | Marca de agua en diagonal en cada página del PDF, con el degradado Anti-Gravity                                                                                                   | —                     |
| `--watermark-field`              | Campos de luz con el degradado arriba a la izquierda y abajo a la derecha de cada página del PDF                                                                                  | —                     |
| `--density <densidad>`           | `normal` o `compact` (menos espacio entre líneas y bloques)                                                                                                                       | `normal`              |
| `--font-size <tamaño>`           | Tamaño del texto en `pt` o `px`, de 6 a 24 pt; p. ej. `10pt`                                                                                                                      | `10.5pt`              |
| `--theme <tema\|css>`            | `antigravity`, `antigravity-dark`, `light`, `dark`, `academic_basic`, `tech_magazine`, `tech_magazine-dark`, `preprint`, `open_access`, `popular_science` o un `.css` (ver abajo) | `antigravity`         |
| `--target <screen\|print\|both>` | Solo `popular_science`: PDF de pantalla, de imprenta (`nombre.print.pdf`) o los dos (ver [Libro para la imprenta](#libro-para-la-imprenta))                                       | `screen`              |
| `--bleed <medida>`               | PDF de imprenta: sangrado por lado, hasta 10 mm                                                                                                                                   | `3mm`                 |
| `--crop-marks`                   | PDF de imprenta: marcas de corte                                                                                                                                                  | —                     |
| `--pad-pages <n>`                | PDF de imprenta: páginas en blanco al final hasta un múltiplo de n                                                                                                                | `2`                   |
| `--output-profile <archivo.icc>` | PDF de imprenta: perfil CMYK de la imprenta, para PDF/X-4                                                                                                                         | —                     |
| `--output-condition <texto>`     | PDF de imprenta: condición de impresión, p. ej. `FOGRA39`                                                                                                                         | la del perfil         |
| `--pdfx <x4\|none>`              | PDF de imprenta: PDF/X-4, o sin intención de salida                                                                                                                               | `x4`                  |
| `--css <archivo.css>`            | CSS adicional (se puede repetir)                                                                                                                                                  | —                     |
| `--mermaid-theme <tema>`         | `default`, `neutral`, `dark`, `forest`, `base`                                                                                                                                    | el del tema de página |
| `--mermaid-flip <auto\|never>`   | Si el autoajuste puede girar un diagrama de flujo de eje (ver abajo)                                                                                                              | `auto`                |
| `--no-mermaid-autofit`           | Dibujar los diagramas de flujo tal como están escritos                                                                                                                            | —                     |
| `--mermaid-layout <modo>`        | `smart` (según la forma del diagrama, si se imprime mejor; ver abajo) o `classic` (siempre la de Mermaid)                                                                         | `smart`               |
| `--icons`                        | Dibujar los íconos `coleccion:nombre` de los diagramas de flujo (ver abajo)                                                                                                       | —                     |
| `--icon-size <1\|2>`             | Íconos de las cajas: unas dos líneas de alto, encima del texto (`2`), o a la altura de la letra (`1`)                                                                             | `2`                   |
| `--icon-stroke <grosor>`         | Grosor de las líneas de los íconos, en la cuadrícula de 24 de Lucide (ver abajo)                                                                                                  | `1.5`                 |
| `--lang <código>`                | Idioma del documento; `en` para inglés (`pt`, `fr`, `de`…)                                                                                                                        | `es`                  |
| `--title <texto>`                | Título del documento (muestra un bloque de título)                                                                                                                                | primer `# título`     |
| `--config <archivo>`             | Archivo de configuración                                                                                                                                                          | el más cercano        |
| `--no-config`                    | Ignorar `mdrender.config.json`                                                                                                                                                    | —                     |
| `--browser <ruta>`               | Ruta a Chrome/Edge/Chromium (o variable `MDRENDER_BROWSER`)                                                                                                                       | autodetección         |
| `--allow-remote`                 | Permitir que el PDF descargue imágenes/CSS de internet                                                                                                                            | bloqueado             |
| `-w, --watch`                    | Regenerar al guardar                                                                                                                                                              | —                     |
| `-q, --quiet`                    | Mostrar solo advertencias y errores                                                                                                                                               | —                     |
| `-v, --verbose`                  | Mostrar también configuración, navegador y tiempos                                                                                                                                | —                     |

**Página**: por defecto hoja **Letter vertical con márgenes de 10 mm**. Las medidas aceptan
`mm`, `cm`, `in` o `px`. `--margin` fija las cuatro márgenes a la vez y `--margin-top`,
`--margin-right`, `--margin-bottom` y `--margin-left` ajustan una sola, por encima de
`--margin`. Ejemplo: `--page-size A4 --orientation landscape --margin 15mm --margin-left 25mm`.
El encabezado y el pie se dibujan dentro de las márgenes superior e inferior: con menos de
10 mm pueden tocar el texto y mdrender lo advierte.

**Temas**: por defecto los documentos usan el estilo **Anti-Gravity**, tomado del design system
del mismo nombre y llevado de diapositivas a páginas:

- Manrope 600 en títulos con interletrado negativo, Manrope 400 en el texto.
- Etiquetas en JetBrains Mono, en mayúsculas: autor y fecha sobre el título, el índice, el
  encabezado y el pie.
- Un único azul de acento para enlaces y etiquetas, superficies suaves sin bordes gruesos, y
  alertas como tarjetas.
- Los diagramas Mermaid llevan los mismos colores.
- En la primera página, junto al título, un campo de luz muy tenue en azul, cian y violeta.

`--theme antigravity-dark` es su versión oscura. `--theme light` conserva el estilo de las
versiones anteriores y `--theme dark` su variante oscura. El design system pide texto alineado
a la izquierda: con este tema, usa `--no-justify` si quieres seguirlo al pie de la letra.

**Tema académico** (`--theme academic_basic`): el aspecto de un artículo de revista
científica. Ejemplo: [`examples/articulo-academico.md`](examples/articulo-academico.md) →
[`examples/articulo-academico.pdf`](examples/articulo-academico.pdf).

- Texto en [STIX Two Text](https://www.stixfonts.org), la serifa de las fuentes STIX hechas
  para publicaciones científicas; títulos, leyendas, tablas y etiquetas en Inter.
- En el PDF, **dos columnas** justificadas, con sangría en lugar de espacio entre párrafos. El
  bloque de título, las tablas, los diagramas Mermaid y las figuras anchas ocupan las dos.
- Bloque de título con etiqueta sobre una línea de color (`kicker`), autores con afiliaciones
  numeradas (`author` y `affiliations`), resumen en negrita (`abstract`) y palabras clave
  (`keywords`); ver [Front matter](#front-matter-y-configuración).
- Cada imagen sola en su párrafo es una **figura numerada**: el texto alternativo es la
  leyenda, que se imprime como «**Fig. 1.** …». Termina la ruta en `#wide` para que ocupe las
  dos columnas: `![Leyenda.](grafico.png#wide)`.
- Tablas con tres líneas (arriba, bajo el encabezado y abajo), sin rejilla.
- **Epígrafes de tablas y diagramas**: un párrafo que empieza con una etiqueta en negrita,
  «**Tabla 1.** …» justo antes o después de una tabla, o «**Figura 2.** …» junto a un diagrama
  Mermaid, pasa a ser su epígrafe: se imprime debajo, a todo el ancho y en la misma página. El
  texto y el número quedan como los escribes. Valen también `Table`, `Cuadro`, `Figure`,
  `Fig.`, `Gráfico`, `Diagrama`… Para una imagen, escribe el epígrafe en la línea siguiente,
  en el mismo párrafo (`![alt](grafico.png)\` y debajo `**Figura 3.** …`): la imagen pasa a ser
  una figura con ese epígrafe, tal como lo escribes, en lugar de «Fig. N.» y su texto
  alternativo. En un párrafo aparte junto a la imagen, el epígrafe queda donde está, con el
  estilo de epígrafe.
- Los epígrafes (también los de las figuras) van en Inter, al 90 % del tamaño del texto y
  centrados: los de tablas y diagramas, en el ancho completo; los de figuras, en su columna.
- Por defecto: márgenes de 18 mm arriba y abajo y 8 mm a los lados, texto de 9,5 pt y
  `font: inter`; cualquier opción los cambia.

En el HTML se ve a una sola columna. Chrome no ubica las figuras arriba o abajo de la página
como en LaTeX: quedan donde aparecen en el texto, y las que ocupan las dos columnas pueden
dejar algo de espacio libre antes de ellas.

Qué debe cumplir un `.md` para cada uno de estos temas:
[docs/ESPECIFICACION_TEMAS.md](docs/ESPECIFICACION_TEMAS.md).

**Preprint** (`--theme preprint`): un artículo como lo imprime la clase `article` de LaTeX,
el aspecto habitual de los preprints de arXiv. Ejemplo:
[`examples/preprint.md`](examples/preprint.md) → [`examples/preprint.pdf`](examples/preprint.pdf).

- Texto, títulos y encabezado en CMU Serif (Computer Modern Unicode), la misma familia de las
  fórmulas de KaTeX, y código en CMU Typewriter; una columna justificada con márgenes amplios.
- **Secciones numeradas** («1 Introducción», «1.1 …»), también en el índice y en los
  marcadores del PDF; `number-sections: false` las deja sin número, y `number-sections: true`
  numera las secciones con cualquier tema.
- **Ecuaciones `$$…$$` numeradas** «(1)», «(2)»… a la derecha; las que llevan `\tag{…}`,
  `\notag` o `\nonumber` no reciben número automático.
- Figuras «Figura 1: …» (una imagen sola, con su texto alternativo como leyenda) y tablas
  «Tabla 1: …» con la leyenda de Pandoc, una línea `Table: …` antes o después de la tabla.
- Lista de referencias «[1]», «[2]»… bajo un título «Referencias»; una línea `[[backmatter]]`
  deja sin numerar las secciones finales que la siguen.
- Encabezado «PREPRINT — fecha» desde la página 2 y número de página centrado.
- **Sello lateral opcional** en el margen izquierdo de la página 1, de abajo hacia arriba, con
  el texto que des en `preprint-stamp` (por ejemplo, tu identificador de arXiv, si lo tienes).

**Acceso abierto** (`--theme open_access`): un artículo de una revista de acceso abierto.
Ejemplo: [`examples/acceso-abierto.md`](examples/acceso-abierto.md) →
[`examples/acceso-abierto.pdf`](examples/acceso-abierto.pdf).

- **Primera página** con una franja (revista y tipo de artículo) y, junto al título, los
  autores y el resumen, una **barra lateral** con insignia «Acceso abierto», cita sugerida
  (estilo Vancouver), editor, fechas, licencia, correspondencia y DOI. Cada dato aparece solo
  si su campo existe.
- Source Serif 4 en el texto e Inter en títulos, leyendas y metadatos; secciones numeradas
  «1.», «1.1.» en el color de acento (`accent`); ecuaciones numeradas; «**Figura 1.**» y
  «**Tabla 1.**» en negrita.
- Secciones finales tras `[[backmatter]]` (contribuciones, financiamiento, datos, conflictos
  de interés, referencias) en letra pequeña y sin numerar.
- Encabezado desde la página 2 con la revista y «autores · título abreviado», y pie con la
  revista, el año, el volumen, el número de artículo, el DOI y «n de N».

Campos del front matter de `open_access`: `journal`, `article-type`, `volume`,
`article-number`, `doi`, `license` (por defecto `CC BY 4.0`), `received`, `accepted`,
`published`, `editor`, `correspondence`, `citation` (reemplaza la cita generada),
`short-title`, `short-authors` y `accent`. Con cualquier tema, **`authors`** describe a cada
autor con sus afiliaciones, ORCID, correo y si es el de correspondencia, y **`abstract`**
puede ser un resumen estructurado:

```yaml
authors:
  - name: Ana Pérez
    affiliations: [1]
    orcid: 0000-0000-0000-0001
    email: ana.perez@ejemplo.org
    corresponding: true
  - name: Luis Gómez
    affiliations: [1, 2]
abstract:
  Antecedentes: …
  Métodos: …
  Resultados: …
  Conclusiones: …
```

**Libro de divulgación** (`--theme popular_science`): un libro ilustrado en carta, para leer en
pantalla o imprimir. Ejemplo: [`examples/libro-divulgacion.md`](examples/libro-divulgacion.md)
→ [`examples/libro-divulgacion.pdf`](examples/libro-divulgacion.pdf).

- **Portada, créditos y dedicatoria** desde el front matter (`title`, `subtitle`, `author`,
  `publisher`, `edition`, `isbn`, `copyright`, `credits`, `dedication`), y un **índice con
  números de página** (`[[toc]]`): el libro se imprime dos veces, la primera para ubicar cada
  capítulo.
- Cada `# Título` es un **capítulo** que abre en una página propia, oscura y a sangre: «Capítulo
  1», el título, el epígrafe (una cita justo después del título) y la imagen que siga al título,
  que cubre la página. `# Prólogo {-}` es un capítulo sin número.
- Una **columna lateral** recibe las leyendas de figuras y tablas, notas (`> [!SIDE] Título`),
  definiciones (`> [!TERM] Término`) y citas destacadas (`> [!PULL]`); `#wide` en una imagen y
  ` ```mermaid wide ` en un diagrama los extienden sobre ella.
- **Recuadros** de color con título (`> [!NOTE] En pocas palabras`), figuras y tablas numeradas
  por capítulo («Figura 1.2»), y las **notas reunidas al final de cada capítulo**.
- Literata en el texto (incrustada en el PDF) e Inter en leyendas, recuadros y rótulos; cabecera
  con el título del libro y el del capítulo; `accent` y `accent-secondary` cambian los colores, y
  `running-title` el título del libro en las cabeceras. Un capítulo de título largo lleva uno
  corto para la suya: `# De cómo la luz resultó tener velocidad {short="La luz tiene velocidad"}`.
  mdrender avisa cuando una cabecera no cabe en una línea.
- El HTML es de lectura continua. Para la imprenta, ver
  [Libro para la imprenta](#libro-para-la-imprenta); la sintaxis completa está en la
  [especificación](docs/ESPECIFICACION_TEMAS.md#7-tema-popular_science).

**Revista de tecnología** (`--theme tech_magazine`, o `tech_magazine-dark` con la página en
negro): el aspecto de una revista de divulgación tecnológica. Ejemplo:
[`examples/revista-tecnologia.md`](examples/revista-tecnologia.md) →
[`examples/revista-tecnologia.pdf`](examples/revista-tecnologia.pdf).

- **Portada a sangre**: con `title` en el front matter, la primera página es una portada con
  una imagen de borde a borde, el nombre de la revista arriba, la etiqueta (`kicker`), el
  título, la bajada (`subtitle`) y la firma (`author` y `date`). La portada no lleva
  encabezado ni pie.
- En el PDF, **dos columnas** de párrafos justificados (salvo las citas destacadas;
  `--no-justify` lo desactiva) entre márgenes laterales de 16 mm; la portada queda sola en su
  página, a sangre. Los diagramas, las figuras anchas y los títulos `#` ocupan las dos columnas;
  notas, citas y código, su columna. Las tablas van en su columna si caben, y si no, en las dos.
  Si una tabla no cabe ni a todo el ancho, el código de sus celdas se parte en varias líneas.
  Un título nunca queda solo al pie de una columna o página. En el HTML se ve a una sola
  columna.
- Inter de 300 a 800 y la serifa
  [Newsreader](https://fonts.google.com/specimen/Newsreader) en la bajada, la letra capitular
  del primer párrafo y las citas destacadas (`> cita`).
- Las notas (`> [!NOTE]`) son las ideas clave: una tarjeta teñida con el color de acento y el
  texto grande en [Fraunces](https://fonts.google.com/specimen/Fraunces) seminegrita. Las demás
  alertas (`[!TIP]`, `[!WARNING]`…) son recuadros grises redondeados. En ambas, una primera
  línea solo en negrita (`**Idea clave**`) hace de título.
- Las tablas son fichas técnicas, el código va en una tarjeta oscura y `---` se ve como «• • •».
- Imágenes solas como figuras con esquinas redondeadas y su texto alternativo como leyenda.
- Pie con el nombre de la revista y la fecha a la izquierda y el número de página a la
  derecha; `--header` y `--footer` aceptan además `{magazine}`.

Campos del front matter (o de `mdrender.config.json`) para la portada:

| Campo           | Qué hace                                                                                 | Por defecto                    |
| --------------- | ---------------------------------------------------------------------------------------- | ------------------------------ |
| `magazine-name` | Nombre de la revista: aparece en la portada y el pie, y elige la carpeta de imágenes     | `AlphaZeroChess`               |
| `cover`         | Número de la imagen de portada (`2` o `"02"` toma `cover02.png`)                         | una al azar en cada conversión |
| `cover-text`    | `top` o `bottom`: dónde va el texto de la portada                                        | `top`                          |
| `cover-ink`     | `dark` o `light`: texto oscuro sobre imágenes claras o blanco sobre oscuras              | `light` (ver abajo)            |
| `accent`        | Color de acento: capitular, títulos pequeños, líneas (`"#2f6bff"`, `rgb(…)`, un nombre…) | el de la revista, o `#2f6bff`  |

Las imágenes se buscan en `tech_magazine/<magazine-name>/`, primero junto al `.md` y si no,
entre las que trae mdrender: `AlphaZeroChess` e `Introspect`, con las mismas 4 portadas y las
mismas tintas. El número de una imagen es
el último grupo de cifras de su nombre: `cover03.png`, `portada-3.jpg`. Admite PNG, JPEG, WebP,
AVIF y SVG.

Un `magazine.json` opcional en esa carpeta fija el acento de la revista y, para cada portada, la
tinta y el velo detrás del texto. Lo que diga para una portada prevalece sobre `cover-ink`,
porque la imagen decide qué color se lee sobre ella. En `AlphaZeroChess` e `Introspect`, las
portadas 1 y 3 llevan texto oscuro y la 2 y la 4 texto claro:

```json
{
  "accent": "#2f6bff",
  "covers": {
    "1": { "ink": "dark", "veil": "rgba(255, 255, 255, 0.6)" },
    "2": { "ink": "light", "veil": "rgba(8, 14, 28, 0.85)" }
  }
}
```

Sin `title` no hay portada y el documento empieza con el primer párrafo. Con una portada al
azar, cada conversión puede salir distinta: fija `cover` para que el PDF sea siempre igual.
Las imágenes van tal cual en el PDF: una PNG de portada de 2 MB suma unos 2 MB.

**Marca de agua**: dos marcas con el degradado azul → cian → violeta del design system
Anti-Gravity, cada una por separado y solo en el PDF:

```bash
mdrender informe.md --watermark "Borrador"     # texto en diagonal en cada página
mdrender informe.md --watermark-field          # campos de luz arriba a la izquierda y abajo a la derecha
```

También como `watermark: Borrador` y `watermarkField: true` en el front matter o en
`mdrender.config.json`. El texto se imprime tal como lo escribes, respetando mayúsculas y
minúsculas. Van tenues y por encima del contenido, fundidas con él: tiñen el papel, las figuras
y las tablas sin tapar el texto, que conserva su color; la portada de las revistas queda limpia.
Según la versión de Chrome, el texto de la marca puede formar parte del texto del PDF (aparecer
al copiar o buscar). Funcionan con cualquier tema y son algo más intensas en los oscuros.

**Tipografía**: el texto usa [Manrope](https://fonts.google.com/specimen/Manrope);
`--font inter` (o `font: inter` en el front matter o en `mdrender.config.json`) vuelve a
[Inter](https://fonts.google.com/specimen/Inter), la tipografía de las versiones anteriores.
Ambas van incrustadas en el PDF, también en el encabezado, el pie y los diagramas. Manrope no
tiene cursivas (el navegador inclina la normal) ni algunos símbolos como `→`, `✓` o `≤`, que
se toman de Inter.

**Párrafos justificados**: en el PDF, los párrafos del texto, de las citas y de las alertas, y
los elementos de listas con viñetas o numeradas (también anidadas) se justifican, y las palabras
largas se parten con guion al final de la línea según el idioma del documento (`lang`: español,
inglés, portugués, francés, alemán o italiano; en otros idiomas se justifica sin partir
palabras). Tablas, notas al pie, el índice, los diagramas y el código dentro de una lista quedan
alineados a la izquierda, y el HTML no cambia. El texto del PDF solo lleva el guion donde
la palabra se corta, así que copiar y buscar funcionan con las palabras completas.
`--no-justify` (o `justify: false`) vuelve a alinear a la izquierda.

**Aprovechar la página**: `--density compact` reduce interlineado, espacios entre párrafos y
títulos, y `--font-size 10pt` achica el texto (los diagramas Mermaid siguen el mismo tamaño).
Juntos ahorran entre un 15 y un 25 % de páginas. Además, siempre:

- Los bloques de código largos continúan en la página siguiente (con al menos 4 líneas a cada
  lado del corte) en lugar de saltar enteros y dejar un hueco; los de hasta 12 líneas no se
  parten.
- Las imágenes y diagramas más altos que la página se reducen para caber en una sola, con su
  leyenda y en sus proporciones.
- Los diagramas de secuencia no repiten los actores al pie.

**Encabezado y pie**: texto con marcadores `{page}`, `{pages}`, `{title}`, `{author}` y
`{date}`; `|` separa columnas izquierda, centro y derecha. Ejemplos:
`--header "{title} | | {date}"`, `--footer "Confidencial | {page} de {pages}"`.

### Front matter y configuración

Las mismas opciones pueden ir en un bloque YAML al inicio del `.md` o en un archivo
`mdrender.config.json` (se busca junto al `.md` y en las carpetas superiores). Prioridad:
**línea de comandos > front matter > archivo de configuración > valores por defecto**.

```markdown
---
title: Informe técnico
subtitle: Resultados del trimestre
author: Ana Pérez
date: 2026-10-04
toc: true
page-size: A4
orientation: landscape
margin-left: 25mm
header: "{title} | | {date}"
---
```

```json
{
  "lang": "es",
  "pageSize": "Letter",
  "margin": "15mm",
  "marginLeft": "25mm",
  "density": "compact",
  "fontSize": "10pt",
  "css": "estilos/empresa.css"
}
```

Con `title` en el front matter se muestra un bloque de título (título, subtítulo, autor y
fecha). Las rutas de `css` y `theme` son relativas al archivo donde aparecen.

Para artículos, el bloque de título admite además estos campos (con cualquier tema; el tema
académico es el que les da forma de revista):

```markdown
---
theme: academic_basic
kicker: Artículo de investigación
title: Cinética de conversión catalítica a baja temperatura
author: Ana Pérez^1^, Luis Gómez^1,2^
affiliations:
  - Departamento de Química, Universidad de Ejemplo.
  - Instituto de Materiales Avanzados.
abstract: >
  Medimos la conversión de un sustrato modelo con dos catalizadores…
keywords: [catálisis, cinética]
---
```

`^1,2^` en `author` marca las afiliaciones en superíndice; el encabezado y el pie
(`{author}`) y los metadatos del PDF muestran los nombres sin esas marcas. Los párrafos del
resumen se separan con una línea en blanco.

## Libro para la imprenta

Con el tema `popular_science`, `--target print` produce `libro.print.pdf`, preparado para una
imprenta, y `--target both` lo produce junto al PDF de pantalla en una sola conversión. Las
opciones de imprenta van en la línea de comandos o en `mdrender.config.json`, no en el front
matter: dependen de la imprenta, no del libro.

```bash
mdrender libro.md --target both --output-profile imprenta.icc --output-condition FOGRA39
```

**Qué pedirle a la imprenta** antes de convertir:

1. **Tamaño final**: el tema está pensado para carta (8,5 × 11 in).
2. **Formato del archivo**: ¿aceptan PDF/X-4? Si no, `--pdfx none` da un PDF con sangrado y
   cajas de corte, sin intención de salida.
3. **Sangrado y marcas**: ¿3 mm (`--bleed 3mm`, por defecto) o 0,125 in (`--bleed 0.125in`)?
   ¿Quieren marcas de corte (`--crop-marks`)?
4. **Perfil de color**: el archivo `.icc` del perfil CMYK de su máquina y papel (por ejemplo
   GRACoL2013, PSO Coated v3 o uno propio) y el nombre de la condición de impresión. Es
   obligatorio para PDF/X-4: sin él, mdrender termina con un error que lo explica.
5. **Negro**: mdrender imprime el texto negro solo con tinta negra. ¿Aplican sobreimpresión?
6. **Pliegos**: ¿el total de páginas debe ser múltiplo de 4, 8, 16 o 32? (`--pad-pages`).
7. **Encuadernación y margen interior**, prueba de color o ejemplar de prueba, y cómo quieren
   la cubierta (mdrender no la genera).

**Qué hace mdrender** en el PDF de imprenta:

- Páginas en espejo: la columna lateral y el número de página van siempre en el margen
  exterior. Los capítulos, la dedicatoria y el índice abren en página impar, con páginas en
  blanco donde hace falta, y al final se añaden páginas en blanco hasta el múltiplo de
  `--pad-pages` (2 por defecto).
- Cada página lleva su tamaño final (TrimBox) y el sangrado (BleedBox); las aperturas llegan
  hasta el borde del sangrado.
- El texto negro va solo en tinta negra y los demás colores en sRGB, que la imprenta convierte
  con su perfil. No quedan enlaces, marcadores ni destinos.
- Con `--pdfx x4` (por defecto), el archivo es PDF/X-4: versión 1.6, intención de salida con el
  perfil de la imprenta y metadatos XMP.
- Avisa de cada imagen de mapa de bits que imprimirá a menos de 300 ppp (las imprentas piden
  300); por debajo de 150 ppp se verá borrosa. Los SVG y los diagramas no tienen ese problema.

**Antes de enviarlo**: pide a la imprenta una revisión previa del archivo (preflight) o
revísalo con la verificación PDF/X-4 de Acrobat Pro, y, para la primera tirada, una prueba
impresa.

## Ecuaciones y diagramas

| Sintaxis                          | Resultado                               |
| --------------------------------- | --------------------------------------- |
| `$e^{i\pi}+1=0$`                  | Ecuación en línea                       |
| `$$ ... $$` (una o varias líneas) | Ecuación en bloque, centrada            |
| ` ```math `                       | Ecuación en bloque (sintaxis de GitHub) |
| ` ```mermaid `                    | Diagrama Mermaid, incrustado como SVG   |

- Las fórmulas usan [KaTeX](https://katex.org/docs/supported) (`aligned`, `matrix`, `cases`,
  `\def`, `\newcommand`…). Las macros valen para todo el documento.
- `Cuesta $5 y $10` no se interpreta como fórmula; para un `$` literal usa `\$`.
- Si una fórmula o diagrama tiene un error, el documento se genera igual con una caja roja en
  su lugar, se informa `error: archivo.md:LÍNEA: mensaje` y el comando termina con código `2`.

**Acabado de los diagramas**: en todos los temas, las figuras de Mermaid tienen las esquinas
ligeramente redondeadas (rectángulos, rombos, hexágonos, paralelogramos, trapecios, banderas,
subgraphs, actores y notas), y el relleno de figuras y subgraphs conserva su color pero es algo
transparente, de modo que se ven el fondo de la página y las marcas de agua. Las figuras, los
actores y las notas se rellenan con un degradado vertical muy suave de su color (un poco más
claro arriba, un poco más oscuro abajo, también con los colores de `classDef` o `style`); los
subgraphs mantienen su color liso, con el título en negrita sobre un encabezado algo más oscuro
que el resto del subgraph (algo más claro en los temas oscuros).

**Autoajuste de diagramas de flujo**: en el PDF, un diagrama más ancho que la columna o más alto
que la página se reduce entero, y su texto puede quedar diminuto. Por eso mdrender dibuja cada
`flowchart`/`graph` con varios anchos de ajuste de las etiquetas y se queda con el que imprime el
texto más grande; a igual legibilidad, el que ocupa menos alto. Nunca lo imprime más pequeño que
tal como está escrito.

- Si el diagrama sigue por debajo del 75 % de su tamaño, prueba además el otro eje (`LR` → `TB`,
  o `TD` → `LR`) y lo gira si gana al menos 15 puntos. Una cadena horizontal de 8 cajas, por
  ejemplo, pasa de imprimirse al 37 % a su tamaño real. `--mermaid-flip never` (o
  `mermaidFlip: never`) conserva siempre la dirección escrita.
- No se tocan los diagramas con configuración propia (`%%{init: …}%%` o `config:` en su front
  matter) ni los de otros tipos (secuencia, torta, clases…).
- `-v` informa la elección de cada diagrama; si alguno queda por debajo del 50 %, mdrender avisa:
  conviene partirlo o acortar sus etiquetas.
- `--no-mermaid-autofit` (o `mermaidAutofit: false`) lo desactiva.

**Disposición inteligente** (la de omisión, en todos los temas): mdrender reconoce la forma de cada
diagrama de flujo y lo dispone con el motor que le corresponde. `--mermaid-layout classic` (o
`mermaidLayout: classic` en el front matter o en `mdrender.config.json`) usa siempre la
disposición de Mermaid, como hasta la versión 2.24.

| Forma                                     | Disposición                                                                                                                                 |
| :---------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| Cadena de 8 pasos o más                   | **Serpentina**: filas de izquierda a derecha, unidas por un retorno de carro                                                                |
| Un ciclo que reúne a casi todos los nodos | **Anillo**: el ciclo en sentido horario, desde las 12                                                                                       |
| Un nodo del que cuelgan casi todos        | **Hub**: el nodo en el centro y sus ramas en dos alas                                                                                       |
| Subgrafos                                 | **Bloques**: cada subgrafo en su celda, en una retícula, con sus subgrafos anidados dentro                                                  |
| Cualquier otro                            | **Capas**: los «no» de una decisión hacia el costado, los retornos por un canal lateral, las bases de datos y registros en un carril aparte |

En todos los casos las flechas tocan la forma (también los rombos) y cada arista tiene su propio
punto de salida.

- **Elección.** Compiten classic, classic girado de eje y el dibujo inteligente. El criterio está
  calibrado con votos a ciegas del autor:
  - quedan fuera los dibujos con letra por debajo del 50 %, cajas solapadas, aristas que
    atraviesan cajas o flechas que no tocan su forma;
  - entre los demás, gana el que imprime la letra claramente más grande (más de 0,3 de escala;
    los anillos no entran en esta comparación); si no, el que está claramente mejor en retícula
    (cajas en filas y columnas), aunque sea menos compacto; si no, el más compacto (si ahorra
    más del 2 % del alto de la página) y, si no, el mejor centrado;
  - en caso de duda, se queda classic.
- **Directivas.** Se escriben como comentarios en el diagrama:
  - `%% @layout: smart` usa el dibujo inteligente;
  - `%% @layout: classic` usa classic;
  - `%% @archetype: serpentine|flywheel|hub|bento|layered` fuerza una forma;
  - `%% @sidecar: DB, LOG` marca los nodos transversales;
  - `%% @spine: A -> B -> C` fija la cadena principal;
  - `%% @boxes: natural` deja cada caja del tamaño de su texto.
- **Orden de lectura y retoques.** Las cajas y subgrafos sin flechas entre sí salen en el orden en
  que se escribieron. Un «+» u otro signo corto va en un círculo proporcionado a las cajas. Un
  rótulo de flecha que pisaría una caja se mueve a un lugar libre de su flecha. Donde dos
  flechas se cruzan en un tramo recto, una salta sobre la otra con un pequeño arco.
- **Subgrafos como un solo bloque.** Los subgrafos vecinos lado a lado salen de la misma altura,
  y los apilados, del mismo ancho, cuando hay espacio libre para crecer.
- **Cajas de un mismo tamaño.** Las cajas rectangulares salen todas del mismo ancho, y las de una
  misma fila, del mismo alto. Si eso achica la letra más de un 5 %, se iguala menos: las que
  están en línea, luego solo las de cada fila.
- **`-v`** informa qué motor dibujó cada diagrama y por qué, o por qué se quedó classic. Por
  ejemplo, `Mermaid smart layout: serpentine 2×4, equal boxes (tidier), scale 1.00 → 1.00, height
656 → 364 px`.
- **Lo que queda en classic.** Los diagramas con configuración propia (`%%{init: …}%%`), los
  de más de 60 nodos y los diagramas que no son de flujo.

Ejemplo: [`examples/diagramas-inteligentes.md`](examples/diagramas-inteligentes.md) y su
[PDF](examples/diagramas-inteligentes.pdf).

**Íconos en las cajas**: con `--icons` (o `icons: true` en el front matter o en
`mdrender.config.json`), `coleccion:nombre` en una caja de un diagrama de flujo pone ese ícono en
su color y como dibujo vectorial (en los dos modos, `classic` y `smart`):

````markdown
```mermaid
flowchart LR
  A["lucide:database Datos"] --> B["lucide:brain Modelo"] --> C["mio:peon Jugada"]
```
````

- **Apagados por omisión**: sin `--icons`, cada ícono se quita del texto y la caja muestra solo
  su texto (`-v` cuenta cuántos se dejaron fuera).
- **Tamaño**: en las cajas, el ícono mide unas dos líneas de texto y va encima del texto,
  centrado; la caja crece para darle lugar. `--icon-size 1` (o `iconSize: 1`) lo deja delante del
  texto, a la altura de la letra. Un diagrama puede elegir el suyo con un comentario:
  `%% @icon-size: 1` o `%% @icon-size: 2`. Los íconos de las flechas y de los títulos de los
  subgrafos tienen siempre la altura de la letra.

- **Colecciones incluidas:**

  | Colección    | Íconos  | Para qué                                                                           | Ejemplo                    |
  | :----------- | :------ | :--------------------------------------------------------------------------------- | :------------------------- |
  | `lucide`     | 2 000 + | De uso general; nombres en inglés, en [lucide.dev/icons](https://lucide.dev/icons) | `lucide:database`          |
  | `imma-chess` | 12      | Las piezas de ajedrez, blancas (línea) y negras (rellenas)                         | `imma-chess:caballo-negro` |
  | `imma-ia`    | 36      | Redes neuronales, búsqueda, entrenamiento y evaluación                             | `imma-ia:busqueda-mcts`    |

- **Colecciones propias**: cada archivo `.json` de la carpeta `iconos/` junto al `.md` es una
  colección en el formato de [Iconify](https://iconify.design/docs/types/iconify-json.html)
  (el de [`@iconify-json/*`](https://www.npmjs.com/search?q=%40iconify-json)), y su `prefix` es
  el nombre que se escribe delante de los dos puntos. Se pueden usar varias a la vez, y una con
  el prefijo `lucide` reemplaza a la incluida.
- **Grosor de línea**: todos los íconos, de cualquier colección, se dibujan con líneas de 1,5 en
  una cuadrícula de 24 (Lucide trae 2), algo más livianas. `--icon-stroke 2` (o `iconStroke: 2`
  en el front matter o en `mdrender.config.json`) vuelve al grosor de Lucide; acepta de 0,5 a 4.
  Cada línea del ícono se escala en la misma proporción, así que un detalle más fino que el
  trazo principal sigue siéndolo.
- **Al dibujar los propios**, conviene una cuadrícula de 24 × 24 para todos, trazo de 2 (el que
  `--icon-stroke` toma como referencia), formas simples y `currentColor` en lugar de un color
  fijo, para que tomen el color del texto. El tamaño de la cuadrícula da igual: se ajustan a la
  altura de la letra y conservan su proporción.
- Lo que solo se parece (`10:30`, `http://…`, `nota:importante`) queda como está. Un nombre
  que no existe en una colección conocida (`lucide:no-existe`) también, con un aviso.

**Qué colecciones e íconos hay: `mdrender icons`** (o `mdrender iconos`). Sin más, muestra las
colecciones que puede usar un documento de la carpeta actual (las incluidas y las de su
`iconos/`), con cuántos íconos tienen y su licencia:

```bash
mdrender icons                              # las colecciones
mdrender icons imma-ia                      # los íconos de una, por categoría
mdrender icons --search "rey negro"         # buscar por nombre: imma-chess:rey-negro
mdrender icons --catalog iconos.html        # catálogo visual de todas (o .pdf para imprimirlo)
mdrender icons imma-chess --catalog ajedrez.pdf
```

`--search` busca cada palabra al comienzo del nombre o de una de sus partes («red» encuentra
`redo` y `red-densa`, no `credit-card`) y devuelve lo que hay que escribir en el diagrama. El
catálogo dibuja cada ícono junto a su `coleccion:nombre`; en HTML tiene un cuadro para filtrar
por nombre, y en PDF cada colección empieza en una página. `--dir <carpeta>` mira el `iconos/` de
otra carpeta, y `--icon-stroke` dibuja el catálogo con otro grosor de línea.

Un título seguido de un diagrama o una imagen pasa con ellos a la página siguiente cuando no
caben, en lugar de quedar solo al pie de la anterior.

## Más Markdown

- **Alertas** estilo GitHub: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`,
  `[!CAUTION]`, con el título traducido según el idioma, o con un título propio en la misma
  línea: `> [!NOTE] En pocas palabras`. `> [!SIDE] Título`, `> [!TERM] Término` y `> [!PULL]`
  son una nota, una definición y una cita destacada (en `popular_science`, en la columna
  lateral). Para escribir el marcador tal cual: `> \[!NOTE] …`.
- **Títulos sin número**: `## Anexo {-}` (o `{.unnumbered}`) no se numera en los temas que
  numeran secciones. Para escribir la llave tal cual: `\{-}`.
- **Leyenda de un diagrama**: un párrafo `Figura: …` (o `Figure: …`) justo antes o después de
  un diagrama es su leyenda, numerada en los temas que numeran figuras. ` ```mermaid wide ` pide
  un diagrama ancho.
- **Notas al pie**: `Texto[^1]` y `[^1]: La nota.`
- **Imágenes locales** (`![](img/foto.png)` o `<img src="img/foto.png" width="200">`) con rutas
  relativas al `.md`, aunque tengan espacios o acentos: se incrustan en el resultado.

## Seguridad

- El PDF se genera con JavaScript desactivado: un `<script>` dentro del Markdown no se ejecuta.
- Por defecto no se descarga nada de internet; las imágenes remotas se omiten con una
  advertencia (`--allow-remote` lo permite). Los archivos locales solo entran al documento
  como imágenes referenciadas desde el `.md`.
- Mermaid corre en una página aparte, sin contenido del usuario, con `securityLevel: "strict"`.
- La vista previa solo escucha en `127.0.0.1`.
- Nunca sobrescribe un `.md` de entrada, y escribe cada PDF/HTML en un archivo temporal que
  renombra al final: si algo falla, el archivo anterior queda intacto.
- Las opciones mal escritas en `mdrender.config.json` generan una advertencia con la opción
  correcta sugerida.
- En Ubuntu 23.10+ el navegador descargado con `mdrender setup` no puede usar el sandbox de
  Chrome (restricción de AppArmor); mdrender lo inicia entonces sin sandbox, lo que es seguro
  aquí porque las páginas no ejecutan JavaScript del documento ni acceden a la red
  (`--verbose` lo indica). Con Chrome o Chromium instalados desde paquete no ocurre.

## Códigos de salida

| Código | Significado                                              |
| ------ | -------------------------------------------------------- |
| `0`    | Éxito                                                    |
| `1`    | Error de uso (argumentos, opciones, archivo inexistente) |
| `2`    | Error de renderizado (fórmula o diagrama inválido)       |
| `3`    | Navegador no encontrado (ejecuta `mdrender setup`)       |

## Desarrollo

Requisitos: Node.js 22.12+ y npm.

```bash
npm install
npm run dev -- documento.md   # ejecutar desde el código fuente (tsx)
npm test                      # pruebas (Vitest)
npm run test:coverage         # pruebas con cobertura (mínimo 80 %)
npm run check                 # formato + lint + tipos + pruebas, como en CI
npm run build                 # compila a dist/
npm run build:exe             # ejecutable independiente en build/sea/
```

El CI (GitHub Actions) prueba en **Windows y Linux** con Node 22 y 24, construye y prueba el
ejecutable y valida `mdrender setup`. Para publicar una versión, sube una etiqueta `v*` o
lanza a mano **Actions → Release → Run workflow** con la versión (debe coincidir con
`package.json`): construye los ejecutables, crea la etiqueta y el GitHub Release con sus sumas
SHA-256, y publica en npm. Requiere el secreto de repositorio `NPM_TOKEN`; si falta, la
publicación se detiene al inicio, antes de publicar nada.

Plan completo y decisiones de diseño: [docs/PLAN_MAESTRO.md](docs/PLAN_MAESTRO.md) ·
cambios: [CHANGELOG.md](CHANGELOG.md).

## Licencia

El código, [MIT](LICENSE). Las portadas de revista que trae el paquete (`tech_magazine/`:
`AlphaZeroChess` e `Introspect`, imágenes y `magazine.json`) no son MIT: desde la 2.15.0 se
distribuyen bajo [CC BY-NC-ND 4.0](tech_magazine/LICENSE.md), con uso no comercial y sin
modificarlas; para tu propia revista, pon tus portadas en una carpeta `tech_magazine/` junto al
`.md`. Manrope, Inter, JetBrains Mono, STIX Two Text, Newsreader, Fraunces, CMU (Computer
Modern Unicode), Source Serif 4 y Literata se distribuyen bajo
la [SIL Open Font License 1.1](https://openfontlicense.org); Literata va en el repositorio como
instancias estáticas ([`src/assets/fonts/literata/`](src/assets/fonts/literata/), generadas por
[`scripts/fonts/literata.py`](scripts/fonts/literata.py)). El perfil de color
[`sRGB-v2-magic.icc`](src/assets/icc/) es de dominio público (CC0). Los íconos de
[Lucide](https://lucide.dev) se distribuyen bajo la [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE),
y las colecciones `imma-chess` e `imma-ia` (`iconos/`), bajo la [Apache 2.0](iconos/LICENSE).
Los ejecutables incluyen
`THIRD-PARTY-NOTICES.txt` con las licencias de todos los componentes y
`LICENSE-tech_magazine.md` con la de las portadas y `LICENSE-iconos.txt` con la de esas
colecciones.
