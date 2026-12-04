---
title: Especificación de Markdown para los temas academic_basic, tech_magazine, preprint, open_access y popular_science
subtitle: Qué debe cumplir un documento para verse bien con cada tema
author: mdrender
date: 2026-12-02
---

## 1. Alcance

Este documento define cómo escribir un archivo Markdown (`.md`) para convertirlo con mdrender
usando uno de estos temas:

| Tema              | Aspecto                                                       | Variante oscura      |
| ----------------- | ------------------------------------------------------------- | -------------------- |
| `academic_basic`  | Artículo de revista científica, a dos columnas                | no                   |
| `tech_magazine`   | Revista de divulgación tecnológica, con portada a sangre      | `tech_magazine-dark` |
| `preprint`        | Preprint al estilo arXiv: artículo LaTeX en Computer Modern   | no                   |
| `open_access`     | Artículo de revista de acceso abierto, con barra de metadatos | no                   |
| `popular_science` | Libro de divulgación ilustrado, en carta, con columna lateral | no                   |

Ninguno de ellos es el tema por defecto: hay que pedirlo con `theme:` en el front matter, con
`--theme` en la línea de comandos o en `mdrender.config.json`.

Los términos **debe** y **no debe** indican requisitos: si no se cumplen, la conversión falla o
el resultado no tiene el aspecto del tema. **Conviene** indica una recomendación.

## 2. Reglas comunes a todos los temas

### 2.1 Codificación y estructura del archivo

- El archivo **debe** estar en UTF-8.
- El front matter, si existe, **debe** ser la primera cosa del archivo: un bloque YAML entre dos
  líneas `---`. Sus claves pueden escribirse en kebab-case (`magazine-name`), camelCase
  (`magazineName`) o con guion bajo (`magazine_name`).
- Los valores con dos puntos, comillas o que empiezan con un carácter especial **deben** ir
  entre comillas: `footer: "Pérez et al. | | {page}"`.
- Un valor no válido (por ejemplo `cover-ink: gris`) detiene la conversión con un error que
  nombra el campo. Las claves desconocidas se ignoran.

### 2.2 Prioridad de las opciones

**línea de comandos > front matter > `mdrender.config.json` > valores por defecto del tema >
valores por defecto de mdrender.** Los valores por defecto de cada tema (márgenes, tamaño de
letra, tipografía) se aplican solo si nadie más los fija.

### 2.3 Campos del bloque de título

Estos campos valen para todos los temas. El bloque de título (o la portada, en `tech_magazine`)
**solo aparece si hay `title` en el front matter**.

| Campo          | Tipo          | Uso                                                                                     |
| -------------- | ------------- | --------------------------------------------------------------------------------------- |
| `title`        | texto         | Título del documento. Activa el bloque de título y es el título del PDF                 |
| `subtitle`     | texto         | Bajada o subtítulo                                                                      |
| `author`       | texto         | Autores. `^1^`, `^1,2^` marcan afiliaciones en superíndice                              |
| `date`         | texto o fecha | Fecha libre: `2026-11-04` o `Noviembre de 2026`                                         |
| `kicker`       | texto         | Etiqueta sobre el título: «Artículo de investigación», «Reportaje · Hardware»           |
| `affiliations` | texto o lista | Afiliaciones, numeradas 1, 2… en el orden de la lista                                   |
| `abstract`     | texto         | Resumen. Los párrafos se separan con una línea en blanco (usar `>` o `\|` en YAML)      |
| `keywords`     | texto o lista | Palabras clave                                                                          |
| `lang`         | código BCP 47 | Idioma: rótulos («Resumen», «Palabras clave») y partición de palabras. Por defecto `es` |

Reglas:

- `abstract`, `subtitle`, `kicker` y las afiliaciones son **texto plano**: no interpretan
  Markdown ni LaTeX (`*cursiva*` o `$x$` se ven literalmente).
- En `author`, la marca `^…^` **debe** contener solo los números de afiliación. Las marcas se
  quitan del encabezado, el pie (`{author}`) y los metadatos del PDF.
- Sin `title`, mdrender toma el primer `# Título` del cuerpo como título del PDF, pero no
  dibuja bloque de título ni portada.

### 2.4 Encabezado y pie

`header` y `footer` aceptan texto con marcadores y hasta tres columnas separadas por `|`
(izquierda, centro, derecha): `"{title} | | {page} / {pages}"`. Marcadores: `{page}`,
`{pages}`, `{title}`, `{author}`, `{date}` y, solo en `tech_magazine`, `{magazine}`. Para un
`|` literal se escribe `\|`. `--no-page-numbers` (o `pageNumbers: false`) quita el número de
página del pie por defecto.

### 2.5 Elementos de Markdown admitidos

Todos los temas admiten todo lo que admite mdrender: párrafos, títulos `##` a `######`, énfasis,
enlaces, listas (también de tareas), citas, alertas `> [!NOTE]` (`TIP`, `IMPORTANT`, `WARNING`,
`CAUTION`), tablas GFM, código con resaltado, ecuaciones `$…$` y `$$…$$` (KaTeX), diagramas
` ```mermaid `, notas al pie `[^1]`, imágenes locales o en `data:` y `[[toc]]`. Cada tema da a
algunos de ellos un significado propio, descrito en las secciones 3 a 7.

### 2.5.1 Construcciones que añadió la versión 3.0

Valen en todos los temas:

| Construcción                                         | Resultado                                                                                                                                                  |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `> [!NOTE] En pocas palabras`                        | Aviso con ese título en lugar del rótulo traducido («Nota»). Vale para los cinco tipos. Es la convención de Obsidian                                       |
| `## Título {-}` o `## Título {.unnumbered}`          | El marcador se quita. En los temas que numeran secciones, la sección queda sin número                                                                      |
| `# Título {short="Corto"}`                           | El marcador se quita. En `popular_science`, la cabecera del capítulo usa el título corto                                                                   |
| `> [!SIDE] Título`, `> [!TERM] Término`, `> [!PULL]` | Nota, definición y cita destacada. En `popular_science` van a la columna lateral; en los demás temas se ven como avisos sencillos con su título            |
| ` ```mermaid wide `                                  | Diagrama ancho: en `popular_science` ocupa también la columna lateral; en `academic_basic` y los temas de revista los diagramas ya ocupan las dos columnas |
| `Figura: …` o `Figure: …` junto a un diagrama        | Leyenda del diagrama, en el párrafo justo antes o justo después. `academic_basic`, `preprint`, `open_access` y `popular_science` la numeran                |

Hasta la 2.24, los títulos de aviso, `{-}`, los tres avisos nuevos y `Figura:` se mostraban tal
cual. Para conservar el texto literal, se escapa el
primer signo: `> \[!NOTE] …`, `## Título \{-}`, `Figura\: …`. GitHub, que no conoce los títulos
de aviso, muestra `> [!NOTE] Título` como una cita normal.

### 2.6 Imágenes como figuras

En todos los temas, **una imagen sola en su párrafo** (con una línea en blanco antes y después) se
convierte en figura:

```markdown
![Texto de la leyenda, que puede llevar *énfasis*.](img/grafico.png)
```

- El **texto alternativo es la leyenda**. Sin texto alternativo, la figura no tiene leyenda.
- Terminar la ruta en `#wide` (`img/grafico.png#wide`) pide que la figura ocupe todo el ancho
  del texto; en `academic_basic`, las dos columnas.
- Una imagen dentro de una frase o junto a otro texto no es una figura: queda en línea.
- Las rutas son relativas al archivo `.md`. Formatos: PNG, JPEG, GIF, SVG, WebP, AVIF y BMP.
  Las imágenes remotas (`https://…`) solo se cargan con `--allow-remote`.
- Un SVG usado como imagen no puede usar las fuentes del documento: sus textos se dibujan con
  las fuentes del sistema.

### 2.7 Secciones finales y referencias

- Una línea con solo `[[backmatter]]` marca el comienzo de las secciones finales
  (contribuciones, financiamiento, referencias…). Lo que sigue hasta el final del documento no se
  numera, aunque el tema numere las secciones.
- Una lista numerada bajo un título «Referencias» (también «References», «Bibliografía»,
  «Bibliography», «Références», «Literatur» o «Referências») es la lista de referencias. En
  `preprint` se imprime como «[1]», «[2]»…, y ese título no se numera.
- `number-sections: true` numera los títulos `##` y `###` («1 Introducción», «1.1 …») con
  cualquier tema; `preprint` lo hace por defecto y `number-sections: false` lo desactiva. El
  número aparece también en el índice y en los marcadores del PDF.

### 2.8 Autores estructurados y resumen estructurado

En lugar de `author` (texto), `authors` describe a cada autor; vale en todos los temas:

```yaml
authors:
  - name: Ana Pérez # obligatorio
    affiliations: [1] # números de la lista affiliations
    orcid: 0000-0000-0000-0001 # 0000-0000-0000-000X, o con https://orcid.org/
    email: ana.perez@ejemplo.org
    corresponding: true # «*» y la nota «Autor para correspondencia.»
  - Luis Gómez # o solo el nombre
```

Un `orcid` o unas `affiliations` mal escritas detienen la conversión con un error. El ORCID se
imprime como un enlace «ORCID» a `https://orcid.org/<id>`.

`abstract` puede ser un **resumen estructurado**: un mapa de apartados, en el orden escrito,
cada uno impreso como «**Apartado:** texto».

## 3. Tema `academic_basic`

### 3.1 Uso previsto

Artículos de investigación, informes técnicos y documentos con aspecto de revista científica:
texto en STIX Two Text a dos columnas justificadas, títulos y leyendas en Inter.

### 3.2 Front matter

| Campo          | Requisito                     | Notas                                 |
| -------------- | ----------------------------- | ------------------------------------- |
| `theme`        | **debe** ser `academic_basic` | o `--theme academic_basic`            |
| `title`        | **conviene**                  | Sin él no hay bloque de título        |
| `author`       | conviene                      | Con `^n^` para las afiliaciones       |
| `affiliations` | conviene si hay `^n^`         | Una entrada por número, en orden      |
| `abstract`     | conviene                      | Se imprime en negrita a todo el ancho |
| `kicker`       | opcional                      | Sobre una línea roja, en mayúsculas   |
| `subtitle`     | opcional                      | En cursiva                            |
| `date`         | opcional                      | Junto a los autores                   |
| `keywords`     | opcional                      | Bajo el resumen                       |
| `footer`       | opcional                      | Por defecto `{page} / {pages}`        |

Valores por defecto del tema: márgenes de 18 mm arriba y abajo y 8 mm a los lados, texto de
9,5 pt, `font: inter` (títulos, leyendas y tablas) y párrafos justificados con partición de
palabras según `lang`.

### 3.3 Estructura del cuerpo

- Las secciones **deben** empezar con `##` (Introducción, Resultados, Discusión, Métodos…).
  `###` es una subsección (cursiva) y `####` a `######`, apartados menores.
- **No conviene** usar `#` en el cuerpo cuando hay `title`: un `#` se imprime como un título
  grande a todo el ancho, que compite con el del bloque de título.
- Los párrafos se separan con una línea en blanco. En el PDF no llevan espacio entre ellos:
  desde el segundo, la primera línea va sangrada.
- Para que una cifra y su unidad no se separen al final de una línea, se usa un espacio
  irrompible (U+00A0): `90 %`, `40 °C`.

### 3.4 Qué hace el tema con cada elemento

| Elemento                | Resultado en el PDF                                                         | Ancho        |
| ----------------------- | --------------------------------------------------------------------------- | ------------ |
| Bloque de título        | Etiqueta, título, subtítulo, autores, afiliaciones, resumen, palabras clave | dos columnas |
| Párrafos, listas, citas | Justificados, en STIX Two Text                                              | una columna  |
| Imagen sola             | Figura numerada: «**Fig. 1.** leyenda»                                      | una columna  |
| Imagen sola con `#wide` | Figura numerada                                                             | dos columnas |
| Tabla                   | Tres líneas (arriba, bajo el encabezado, abajo), sin rejilla                | dos columnas |
| «**Tabla N.** …»        | Epígrafe bajo la tabla que tiene justo antes o después                      | dos columnas |
| Diagrama Mermaid        | Diagrama en tonos neutros                                                   | dos columnas |
| «**Figura N.** …»       | Epígrafe bajo el diagrama Mermaid que tiene justo antes o después           | dos columnas |
| Ecuación `$$…$$`        | Centrada en su columna                                                      | una columna  |
| Bloque de código        | Fondo gris claro con una línea fina a la izquierda                          | una columna  |
| Alerta `> [!NOTE]`      | Línea a la izquierda y rótulo pequeño                                       | una columna  |
| Notas al pie `[^1]`     | Al final del documento, en letra pequeña                                    | una columna  |
| `[[toc]]` o `--toc`     | Índice entre dos líneas                                                     | dos columnas |

Reglas:

- Las figuras se numeran solas en el orden en que aparecen. Para citarlas en el texto se
  escribe el número a mano («como muestra la Fig. 2»).
- Las tablas y los diagramas Mermaid **no** se numeran solos. Para darles un epígrafe se escribe,
  justo antes o justo después, un párrafo que empieza con la etiqueta y el número en negrita:
  `**Tabla 1.** Texto del epígrafe.` o `**Figura 2.** Texto.` (también `Table`, `Cuadro`,
  `Figure`, `Fig.`, `Gráfico`, `Diagrama`…). El epígrafe se imprime debajo, a todo el ancho y
  centrado, en Inter al 90 % del texto, y no se separa de su tabla o diagrama.
- Una imagen seguida, en la línea siguiente del mismo párrafo, de «**Figura N.** …»
  (`![alt](img.png)\` y debajo el epígrafe) es una figura con ese epígrafe bajo la imagen,
  impreso tal como se escribe, sin «Fig. N.». Un párrafo de epígrafe aparte, junto a una imagen
  sola, queda donde está, con el estilo de epígrafe, centrado en su columna (la imagen toma su
  leyenda del texto alternativo).
- Las ecuaciones largas **deben** caber en una columna (unos 90 mm). Si no caben, conviene
  partirlas con `aligned` o `\\`.
- Las referencias bibliográficas se escriben como notas al pie o como una lista numerada en una
  sección `## Referencias`.

### 3.5 Limitaciones conocidas

- Chrome no ubica las figuras arriba o abajo de la página: quedan donde aparecen en el texto.
  Una figura, tabla o diagrama a dos columnas cierra las columnas anteriores y puede dejar un
  espacio libre antes de él.
- El HTML (`--format html`) se ve a una sola columna.
- No hay numeración automática de secciones, ecuaciones ni tablas, ni referencias cruzadas.

### 3.6 Plantilla mínima

```markdown
---
theme: academic_basic
kicker: Artículo de investigación
title: Título del artículo
author: Ana Pérez^1^, Luis Gómez^1,2^
affiliations:
  - Departamento de Química, Universidad de Ejemplo.
  - Instituto de Materiales Avanzados.
date: 4 de noviembre de 2026
abstract: >
  Resumen del artículo en uno o varios párrafos, separados por una línea en blanco.
keywords: [palabra clave, otra palabra clave]
footer: "Pérez et al. | | {page} / {pages}"
---

## Introducción

Texto del artículo con una cita a una nota[^1].

![Leyenda de la figura.](img/figura1.png)

## Resultados

| Muestra | Valor |
| :------ | ----: |
| A       |  1,00 |

[^1]: Texto de la nota.
```

Ejemplo completo: [`examples/articulo-academico.md`](../examples/articulo-academico.md).

## 4. Tema `tech_magazine`

### 4.1 Uso previsto

Reportajes y artículos de divulgación con aspecto de revista de tecnología: portada a sangre
con una imagen, Inter de 300 a 800 a dos columnas justificadas en el PDF (una tabla que no cabe
en su columna pasa a ocupar las dos), y la serifa Newsreader en la bajada, la letra capitular y
las citas destacadas. `tech_magazine-dark` imprime el artículo sobre fondo negro.

### 4.2 Front matter

| Campo           | Requisito                    | Valores                                   | Por defecto                    |
| --------------- | ---------------------------- | ----------------------------------------- | ------------------------------ |
| `theme`         | **debe**                     | `tech_magazine` o `tech_magazine-dark`    | —                              |
| `title`         | **debe**, para tener portada | texto                                     | sin portada                    |
| `kicker`        | conviene                     | texto: «Reportaje · Hardware»             | —                              |
| `subtitle`      | conviene                     | texto: la bajada, de una a tres líneas    | —                              |
| `author`        | conviene                     | texto: «Texto de Laura Méndez»            | —                              |
| `date`          | conviene                     | texto: «Noviembre de 2026»                | —                              |
| `magazine-name` | opcional                     | nombre de una carpeta de `tech_magazine/` | `AlphaZeroChess`               |
| `cover`         | opcional                     | número de imagen: `2` o `"02"`            | una al azar en cada conversión |
| `cover-text`    | opcional                     | `top` o `bottom`                          | `top`                          |
| `cover-ink`     | opcional                     | `dark` o `light`                          | `light`                        |
| `accent`        | opcional                     | color CSS: `"#2f6bff"`, `rgb(…)`, `teal`  | el de la revista, o `#2f6bff`  |

Reglas:

- `magazine-name` **debe** ser solo un nombre de carpeta: no puede contener `/`, `\` ni `..`.
  Se imprime tal cual en la cabecera de la portada (en mayúsculas) y en el pie.
- `cover` **debe** ser un número entero. Si la revista no tiene esa imagen, mdrender avisa,
  lista los números disponibles y elige una al azar.
- `cover-ink` indica el color del texto de la portada: `dark` (texto oscuro) para imágenes
  claras en la zona del texto y `light` (texto blanco) para las oscuras. Si el `magazine.json`
  de la revista fija la tinta de esa portada, esa tinta prevalece sobre `cover-ink`.
- Sin `cover`, cada conversión puede elegir otra portada. Para un PDF reproducible, **conviene**
  fijar `cover`.
- La fecha aparece arriba a la derecha de la portada y en el pie: conviene que sea corta.

Valores por defecto del tema: márgenes de 20 mm arriba, 16 mm a los lados y 22 mm abajo (la
portada va a sangre, sin márgenes), texto de 10,5 pt, `font: inter`, párrafos justificados, dos
columnas en el PDF. Pie: «{magazine} · {date}» a la izquierda y
el número de página a la derecha, en todas las páginas menos la portada.

### 4.3 Carpeta de portadas

Las imágenes de portada de una revista **deben** estar en `tech_magazine/<magazine-name>/`.
mdrender busca esa carpeta primero junto al archivo `.md` y, si no existe, entre las que trae
incluidas: `AlphaZeroChess` e `Introspect`, con las mismas 4 portadas y el mismo `magazine.json`.
Las portadas incluidas se distribuyen bajo CC BY-NC-ND 4.0, no bajo la MIT del código (ver
`tech_magazine/LICENSE.md`).

```text
mi-articulo.md
tech_magazine/
  MiRevista/
    portada01.jpg
    portada02.jpg
    magazine.json      (opcional)
```

- El **número** de una imagen es el último grupo de cifras de su nombre: `portada02.jpg` → 2,
  `2026-cover-3.png` → 3. Las imágenes sin cifras se ignoran.
- Formatos: PNG, JPEG, WebP, AVIF y SVG.
- **Conviene** que sean verticales, de al menos 1024 × 1536 px, y que dejen libre la zona del
  texto: el tercio superior con `cover-text: top`, el inferior con `bottom`. La imagen cubre la
  hoja entera, alineada arriba: si su proporción no es la de la hoja, se recorta por abajo (o
  por los lados).
- La imagen se incrusta tal cual: una PNG de 2 MB suma unos 2 MB al PDF. Un JPEG de buena
  calidad pesa mucho menos y se ve igual.

### 4.4 Archivo `magazine.json` (opcional)

Fija el acento de la revista y, para cada portada, la tinta y el velo (el degradado detrás del
texto, que lo hace legible sobre la imagen):

```json
{
  "accent": "#2f6bff",
  "covers": {
    "1": { "ink": "dark", "veil": "rgba(255, 255, 255, 0.6)" },
    "2": { "ink": "light", "veil": "rgba(8, 14, 28, 0.85)" }
  }
}
```

| Clave             | Tipo                 | Efecto                                                          |
| ----------------- | -------------------- | --------------------------------------------------------------- |
| `accent`          | color CSS            | Acento de la revista; `accent:` en el front matter lo reemplaza |
| `covers.<n>.ink`  | `"dark"` o `"light"` | Tinta de la portada `n`; prevalece sobre `cover-ink`            |
| `covers.<n>.veil` | color CSS            | Color del velo, que se desvanece hacia la mitad de la hoja      |

Sin `veil`, el velo es blanco al 60 % con tinta oscura y negro al 60 % con tinta clara. Un
`magazine.json` mal formado se ignora con un aviso. En `AlphaZeroChess` e `Introspect`, las
portadas 1 y 3 llevan tinta oscura y la 2 y la 4 tinta clara.

### 4.5 Estructura del cuerpo

- El cuerpo **debe** empezar con un párrafo de texto: es la entrada, impresa más grande y con
  letra capitular. Si empieza con un título o una imagen, no hay capitular.
- Las secciones empiezan con `##` (títulos grandes y gruesos). `###` es un antetítulo pequeño,
  en mayúsculas y en el color de acento, que conviene poner justo antes de un párrafo.
- **No conviene** usar `#` en el cuerpo: el título ya está en la portada.
- `---` separa partes del artículo y se imprime como «• • •».

### 4.6 Qué hace el tema con cada elemento

| Elemento           | Resultado en el PDF                                                                |
| ------------------ | ---------------------------------------------------------------------------------- |
| Bloque de título   | Portada a sangre: revista y fecha arriba; etiqueta, título, bajada y firma         |
| Primer párrafo     | Entrada en Inter Light grande, con capitular en Newsreader y en el color de acento |
| `## Título`        | Inter ExtraBold grande, con letras apretadas                                       |
| `### Título`       | Antetítulo pequeño en mayúsculas, en el color de acento                            |
| `> cita`           | Cita destacada en Newsreader cursiva, bajo una línea de acento                     |
| Alerta `> [!NOTE]` | Recuadro gris redondeado; su primera línea en negrita hace de título               |
| Tabla              | Ficha técnica: líneas finas, encabezado en mayúsculas, 1.ª columna en gris         |
| Imagen sola        | Figura con esquinas redondeadas y leyenda pequeña en gris                          |
| Bloque de código   | Tarjeta oscura redondeada                                                          |
| Diagrama Mermaid   | Sobre una tarjeta gris; tonos neutros, u oscuros en `tech_magazine-dark`           |
| `---`              | Separador «• • •» en el color de acento                                            |
| Notas al pie       | Al final, pequeñas, tras una línea corta                                           |

Reglas de las citas destacadas:

- El primer párrafo de la cita es la frase destacada. Un segundo párrafo, separado por una
  línea `>` vacía, es la atribución y se imprime en mayúsculas pequeñas:

  ```markdown
  > El mejor dato es el que nunca sale del teléfono.
  >
  > Ingeniera de hardware
  ```

- **Conviene** que la frase sea corta (una o dos líneas): ocupa unos dos tercios del ancho y se
  imprime grande.

Reglas de los recuadros:

- El rótulo de la alerta («Nota», «Consejo»…) no se imprime. Para darle título, la primera
  línea **debe** ser un párrafo con solo texto en negrita:

  ```markdown
  > [!NOTE]
  > **En corto**
  >
  > - Primer punto.
  > - Segundo punto.
  ```

Reglas de las tablas:

- La primera columna se imprime en gris como etiqueta y las demás en negrita como valores:
  conviene que la primera columna sea el nombre del dato («Memoria», «Consumo»).

### 4.7 Limitaciones conocidas

- La portada solo existe con `title`. Sin él, el documento empieza en la primera página con el
  primer párrafo, que lleva capitular.
- La portada no lleva encabezado ni pie; las demás páginas sí, porque mdrender dibuja márgenes,
  encabezado y pie desde la hoja de estilos.
- Chrome no ubica las figuras arriba o abajo de la página: quedan donde aparecen en el texto.
- En el HTML, la portada es una tarjeta redondeada al inicio de la página.

### 4.8 Plantilla mínima

```markdown
---
theme: tech_magazine
magazine-name: AlphaZeroChess
cover: 3
kicker: Reportaje · Inteligencia artificial
title: Título del reportaje
subtitle: Bajada de una a tres líneas que resume el artículo.
author: Texto de Laura Méndez
date: Noviembre de 2026
---

Primer párrafo del artículo: la entrada, con letra capitular.

## Primera sección

Texto de la sección.

> Una frase corta para destacar.

### Antetítulo

Más texto.

> [!NOTE]
> **En corto**
>
> - Un punto clave.
```

Ejemplo completo: [`examples/revista-tecnologia.md`](../examples/revista-tecnologia.md).

## 5. Tema `preprint`

### 5.1 Uso previsto

Preprints y artículos para repositorios como arXiv, con el aspecto de la clase `article` de
LaTeX: CMU Serif (Computer Modern) en una columna justificada, la misma familia de las fórmulas
de KaTeX, y secciones, ecuaciones, figuras y tablas numeradas.

### 5.2 Front matter

| Campo              | Requisito               | Notas                                                          |
| ------------------ | ----------------------- | -------------------------------------------------------------- |
| `theme`            | **debe** ser `preprint` | o `--theme preprint`                                           |
| `title`            | **conviene**            | Título centrado; sin él no hay bloque de título                |
| `author`           | conviene                | Con `^n^` para las afiliaciones                                |
| `affiliations`     | conviene si hay `^n^`   | En cursiva, centradas                                          |
| `date`             | conviene                | Junto a los autores y en el encabezado («PREPRINT — fecha»)    |
| `abstract`         | conviene                | Rótulo «Resumen» centrado y texto más angosto                  |
| `keywords`         | opcional                | Bajo el resumen                                                |
| `preprint-stamp`   | opcional                | Texto del sello vertical en el margen izquierdo de la página 1 |
| `number-sections`  | opcional                | `false` para no numerar las secciones                          |
| `header`, `footer` | opcional                | Reemplazan el encabezado y el pie por defecto                  |

Reglas:

- `preprint-stamp` es texto libre del autor: mdrender no agrega ningún sello por su cuenta. Un
  identificador de arXiv (`arXiv:2611.01234v1 [cs.LG] 22 Nov 2026`) **solo debe** usarse si el
  trabajo de verdad tiene ese identificador.
- Encabezado por defecto, desde la página 2: «PREPRINT — {date}» a la derecha (sin `date`, solo
  «PREPRINT»). Pie por defecto: número de página centrado, también en la página 1.
  `--no-page-numbers` lo quita.

Valores por defecto del tema: márgenes de 30 mm arriba, 32 mm a los lados y 28 mm abajo, texto
de 10 pt, párrafos justificados con partición de palabras y secciones numeradas.

### 5.3 Qué hace el tema con cada elemento

| Elemento                                            | Resultado en el PDF                                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Bloque de título                                    | Centrado: título, autores, fecha, afiliaciones, resumen y palabras clave                             |
| `## Título`, `### Título`                           | «1 Introducción», «1.1 …» en negrita; `####` en adelante sin número                                  |
| Párrafos                                            | Justificados, sin espacio entre ellos; desde el segundo, con sangría                                 |
| Ecuación `$$…$$`                                    | Centrada y numerada «(1)» a la derecha; con `\tag{…}`, `\notag` o `\nonumber`, sin número automático |
| Imagen sola                                         | Figura centrada con «Figura 1: leyenda» debajo                                                       |
| Imagen con `**Figura 2.** …` en la línea siguiente  | Figura con esa leyenda tal como está escrita, sin número automático                                  |
| `Table: leyenda` antes o después de una tabla       | «Tabla 1: leyenda» sobre la tabla                                                                    |
| `**Tabla 2.** leyenda` antes o después de una tabla | Leyenda sobre la tabla, tal como está escrita                                                        |
| Tabla                                               | Tres líneas (arriba, bajo el encabezado, abajo), centrada                                            |
| Lista bajo «Referencias»                            | «[1]», «[2]»… con sangría francesa                                                                   |
| Notas al pie `[^1]`                                 | Al final, tras una línea corta                                                                       |
| Código                                              | CMU Typewriter, sin recuadro                                                                         |
| Alerta `> [!NOTE]`                                  | Línea fina a la izquierda y rótulo en cursiva                                                        |

Los rótulos «Figura» y «Tabla» siguen el idioma del documento (`lang`): «Figure» y «Table» en
inglés, por ejemplo.

### 5.4 Limitaciones conocidas

- Una ecuación con varias líneas (`aligned`, `align`) lleva un solo número para todo el bloque.
- No hay referencias cruzadas automáticas: «ecuación (2)» o «Figura 1» se escriben a mano.
- Chrome no ubica las figuras arriba o abajo de la página: quedan donde aparecen en el texto.
- Un SVG usado como figura dibuja sus textos con las fuentes del sistema, no en Computer Modern.

### 5.5 Plantilla mínima

```markdown
---
theme: preprint
title: Título del preprint
author: Ana Pérez^1^, Luis Gómez^1,2^
affiliations:
  - Departamento de Química, Universidad de Ejemplo.
  - Instituto de Materiales Avanzados.
date: 22 de noviembre de 2026
abstract: >
  Resumen del trabajo.
keywords: [palabra clave, otra palabra clave]
preprint-stamp: "preprint:2026.0042v1 [química física] 22 nov 2026"
---

## Introducción

Texto con una ecuación:

$$
X(t) = X_\infty \left(1 - e^{-k t}\right)
$$

![Leyenda de la figura.](img/figura1.png)

Table: Leyenda de la tabla.

| Muestra | Valor |
| :------ | ----: |
| A       |  1,00 |

## Referencias

1. Autor A, Autor B. Título del artículo citado. Revista. 2024;12:45–56.
```

Ejemplo completo: [`examples/preprint.md`](../examples/preprint.md).

## 6. Tema `open_access`

### 6.1 Uso previsto

Artículos con el aspecto de una revista de acceso abierto: primera página con franja de la
revista y barra lateral con el registro del artículo, Source Serif 4 en una columna
justificada, Inter en títulos y metadatos, secciones numeradas en el color de acento.

### 6.2 Front matter

| Campo                               | Tipo                             | Uso                                                                   |
| ----------------------------------- | -------------------------------- | --------------------------------------------------------------------- |
| `theme`                             | **debe** ser `open_access`       | o `--theme open_access`                                               |
| `title`                             | **debe**, para la primera página | Sin él, el documento empieza con el cuerpo                            |
| `journal`                           | texto                            | Franja de la página 1, encabezado, pie y cita                         |
| `article-type`                      | texto                            | A la derecha de la franja: «Artículo de investigación»                |
| `authors`                           | lista                            | Autores con afiliaciones, ORCID, correo y `corresponding` (2.8)       |
| `affiliations`                      | lista                            | Numeradas en el orden de la lista                                     |
| `abstract`                          | texto o mapa                     | Con un mapa, resumen estructurado (2.8)                               |
| `keywords`                          | lista                            | Separadas por «;»                                                     |
| `volume`, `article-number`          | texto                            | Cita y pie: «2026;4:e0042»                                            |
| `doi`                               | texto                            | Barra lateral y pie («doi.org/…»), sin `https://`                     |
| `license`                           | texto                            | Por defecto `CC BY 4.0`; vacío (`""`) quita la insignia y la licencia |
| `received`, `accepted`, `published` | texto                            | Fechas de la barra lateral; el año de `published` va en la cita       |
| `editor`                            | texto                            | Barra lateral                                                         |
| `correspondence`                    | texto                            | Si falta, el `email` del autor con `corresponding: true`              |
| `citation`                          | texto                            | Reemplaza la cita generada                                            |
| `short-title`, `short-authors`      | texto                            | Encabezado: «Pérez et al. · Título abreviado»                         |
| `accent`                            | color CSS                        | Por defecto `#00677f`                                                 |

Reglas:

- Cada dato de la barra lateral aparece **solo** si su campo existe.
- La cita sugerida sigue el estilo Vancouver: «Pérez A, Gómez L, Ruiz M. Título. Revista.
  2026;4:e0042.», con hasta seis autores y luego «et al.». Solo se abrevian los nombres de dos
  palabras («Ana Pérez» → «Pérez A»): con más, el apellido no se distingue con seguridad y el
  nombre se escribe tal cual. Para otro formato, se usa `citation`.
- Los autores abreviados del encabezado son «Pérez», «Pérez y Gómez» o «Pérez et al.», según
  haya uno, dos o más; `short-authors` los reemplaza.
- **No conviene** usar el nombre, el logotipo ni un DOI de una revista real si el artículo no
  está publicado en ella.

Valores por defecto del tema: márgenes de 20 mm, texto de 10 pt, párrafos justificados con
partición de palabras, secciones numeradas («1.», «1.1.») y licencia `CC BY 4.0`.

### 6.3 Qué hace el tema con cada elemento

| Elemento                  | Resultado en el PDF                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Bloque de título          | Franja, barra lateral, título, autores con «*» y ORCID, afiliaciones, resumen en una caja de color, palabras clave |
| `## Título`, `### Título` | «1. Introducción», «1.1. …» en Inter; `##` en el color de acento                                                   |
| Párrafos                  | Source Serif 4, justificados, con espacio entre ellos                                                              |
| Ecuación `$$…$$`          | Numerada «(1)» a la derecha, como en `preprint`                                                                    |
| Imagen sola               | Figura a todo el ancho en un marco fino, con «**Figura 1.** leyenda» debajo                                        |
| `Table: leyenda`          | «**Tabla 1.** leyenda» sobre la tabla; encabezado sombreado y líneas finas                                         |
| Tras `[[backmatter]]`     | Secciones pequeñas sin numerar, sobre una línea                                                                    |
| Lista bajo «Referencias»  | Lista numerada pequeña                                                                                             |

### 6.4 Limitaciones conocidas

- La barra lateral solo acompaña al título y al resumen: el cuerpo empieza debajo, a todo el
  ancho.
- Si la barra lateral es más larga que el título y el resumen, deja espacio libre bajo ellos.
- Las limitaciones de ecuaciones y figuras de `preprint` (5.4) valen también aquí.

### 6.5 Plantilla mínima

```markdown
---
theme: open_access
journal: Nombre de la revista
article-type: Artículo de investigación
title: Título del artículo
authors:
  - name: Ana Pérez
    affiliations: [1]
    email: ana.perez@ejemplo.org
    corresponding: true
affiliations:
  - Departamento de Química, Universidad de Ejemplo.
abstract:
  Antecedentes: …
  Métodos: …
  Resultados: …
  Conclusiones: …
keywords: [palabra clave, otra]
volume: 4
article-number: e0042
doi: 10.0000/ejemplo.2026.0042
published: 22 de noviembre de 2026
---

## Introducción

Texto del artículo.

[[backmatter]]

## Financiamiento

Fuente de financiamiento.

## Referencias

1. Autor A, Autor B. Título del artículo citado. Revista. 2024;12:45–56.
```

Ejemplo completo: [`examples/acceso-abierto.md`](../examples/acceso-abierto.md).

## 7. Tema `popular_science`

### 7.1 Uso previsto

Libros de divulgación científica ilustrados, en tamaño carta: cada capítulo abre en una página
propia (oscura y a sangre si es numerado o tiene imagen), una columna lateral recibe leyendas,
notas, definiciones y citas destacadas, los recuadros son de color, las notas se reúnen al final
de cada capítulo y el índice lleva números de página. Texto en Literata; leyendas, recuadros y
rótulos en Inter. El PDF para pantalla es el de siempre; el de imprenta se pide con `--target`
(7.6).

### 7.2 Front matter

| Campo              | Tipo                           | Uso                                                                             |
| ------------------ | ------------------------------ | ------------------------------------------------------------------------------- |
| `theme`            | **debe** ser `popular_science` | o `--theme popular_science`                                                     |
| `title`            | **debe**, para la portada      | Título del libro. Nunca se toma del primer `# Título`, que es un capítulo       |
| `subtitle`         | texto                          | Portada                                                                         |
| `author`           | texto                          | Portada y página de créditos                                                    |
| `publisher`        | texto                          | Portada y página de créditos                                                    |
| `edition`          | texto                          | Página de créditos                                                              |
| `isbn`             | texto                          | Página de créditos, tal cual (no se comprueba el dígito de control)             |
| `copyright`        | texto                          | Página de créditos                                                              |
| `credits`          | texto                          | Párrafos libres de la página de créditos (diseño, ilustraciones…)               |
| `dedication`       | texto                          | Página de dedicatoria                                                           |
| `running-title`    | texto                          | Título de las cabeceras de página; por defecto, `title`                         |
| `accent`           | color CSS                      | Números, rótulos y filetes. Por defecto `#0e7c7b`                               |
| `accent-secondary` | color CSS                      | Separadores y barra de la portada. Por defecto `#e4572e`                        |
| `lang`             | código BCP 47                  | Rótulos («Capítulo», «Contenido», «Notas del capítulo») y partición de palabras |

Reglas:

- La página de créditos aparece si hay `edition`, `isbn`, `copyright` o `credits`; la
  dedicatoria, solo con `dedication`.
- `credits` admite varios párrafos separados por una línea en blanco (usar `|` en YAML).
- Las opciones de imprenta (7.6) **no** se aceptan en el front matter: dependen de la imprenta,
  no del libro. Si aparecen, se ignoran con un aviso.

Valores por defecto del tema: carta, márgenes de 24 mm (interior), 22,9 mm (exterior), 24 mm
(arriba) y 26 mm (abajo), texto de 10,25 pt justificado con partición de palabras, índice de
capítulos (`toc-depth: 1`) y diagramas en el tema `neutral` de Mermaid.

### 7.3 Estructura del cuerpo

```markdown
[[toc]]

# Prólogo {-}

Texto del prólogo, sin número de capítulo.

# Una regla hecha de luz

![Anillos concéntricos sobre fondo verde azulado](img/apertura-1.svg)

> «Somos una forma de que el universo se conozca a sí mismo.»
>
> — Carl Sagan, _Cosmos_

Texto del capítulo.[^1]

## Una sección

> [!TERM] Megapársec
> Unos 3,26 millones de años luz.

[^1]: Una nota, que se imprime al final del capítulo.

[[backmatter]]

# Agradecimientos
```

- Cada `# Título` **es un capítulo**: empieza página y lleva su título en las cabeceras. Las
  secciones van con `##` y `###`.
- Un **título corto** para la cabecera va al final de la línea del título:
  `# De cómo la luz resultó tener velocidad {short="La luz tiene velocidad"}`. El índice, la
  apertura y las notas conservan el título completo. Se combina con `{-}`:
  `# Prólogo {- short="Antes"}`. El texto va entre comillas dobles, sin formato. En los demás
  temas, el marcador se quita del título y no hace nada más.
- **Aviso** cuando una cabecera no cabe en una línea (Chromium la partiría en dos). En el PDF de
  pantalla, el título del libro y el del capítulo comparten la línea, a lo ancho del texto; en
  el de imprenta cada uno va solo en su página, a lo ancho del texto y la columna lateral. El
  aviso propone un título corto, o un `running-title` más corto para el del libro.
- `[[toc]]` pone el índice en una página propia, después de la portada, los créditos y la
  dedicatoria.
- La **imagen de apertura** es una imagen sola en su párrafo **justo después** del título.
  Cubre toda la página (se recorta para llenarla); su texto alternativo la describe, no es una
  leyenda. Una imagen justo encima del título no se toma como apertura y da un aviso.
- El **epígrafe** es una cita justo después del título o de la imagen de apertura; un último
  párrafo que empieza con «—» es la atribución.
- Los capítulos que siguen a `[[backmatter]]` no se numeran (agradecimientos, bibliografía).
- Cada nota `[^id]` pertenece al capítulo donde se llama por primera vez y se numera dentro de
  él. Una nota llamada desde otro capítulo, o definida y nunca llamada, da un aviso.

### 7.4 Qué hace el tema con cada elemento

| Elemento                                | Resultado en el PDF                                                                                  |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `title` y los campos de 7.2             | Portada, página de créditos y dedicatoria, cada una en su página                                     |
| `[[toc]]`                               | «Contenido», con el número de página de cada capítulo                                                |
| `# Título`                              | Apertura oscura a página completa: «Capítulo 1», el título, el epígrafe y la imagen a sangre         |
| `# Título {-}` sin imagen               | El título arriba de una página de texto, sin número (prólogo, bibliografía)                          |
| `## Título`, `### Título`               | `##` en Literata Display; `###` en Inter, mayúsculas pequeñas espaciadas en el acento; no se numeran |
| Párrafos                                | Literata, justificados, con sangría de primera línea; el primero del capítulo empieza en versalitas  |
| `> [!SIDE] Título`                      | Nota en la columna lateral, con el título en el color de acento                                      |
| `> [!TERM] Término`                     | Definición en la columna lateral: el término en negrita y debajo la definición                       |
| `> [!PULL]`                             | Cita destacada en la columna lateral, en cursiva y en el color de acento                             |
| `> [!NOTE] Título` (y los otros tipos)  | Recuadro de color a lo ancho del texto, con su título                                                |
| Imagen sola                             | «Figura 1.2» (por capítulo), con la leyenda en la columna lateral                                    |
| Imagen con `#wide`, ` ```mermaid wide ` | Figura o diagrama que ocupa también la columna lateral, con la leyenda debajo                        |
| `Figura: …` junto a un diagrama         | Leyenda numerada del diagrama, como la de una figura                                                 |
| `Table: …` junto a una tabla            | «Tabla 1.1», con la leyenda en la columna lateral                                                    |
| `[^id]`                                 | Número volado; las notas se imprimen bajo «Notas del capítulo N», al final de cada capítulo          |
| `---`                                   | Separador «• • •» en el segundo acento                                                               |
| Cabeceras y folio                       | Título del libro arriba a la izquierda y del capítulo arriba a la derecha; número de página abajo    |

En el HTML, el libro es de lectura continua: el índice no lleva números de página, las aperturas
son bandas oscuras y las notas laterales van entre los párrafos, con una línea a la izquierda.

### 7.5 Limitaciones conocidas

- El diseño está pensado para carta en vertical. La columna lateral mide siempre 44 mm más 7 mm
  de separación, así que en un papel más chico la columna de texto queda muy estrecha.
- Un elemento de la columna lateral más largo que el texto que lo acompaña empuja hacia abajo
  al siguiente; varios seguidos pueden terminar lejos del párrafo que los menciona.
- La imagen de apertura se recorta para llenar la página: lo importante **debe** quedar lejos
  de los bordes. Un SVG de apertura no usa las fuentes del libro (2.6).
- El índice se calcula imprimiendo el libro dos veces: la conversión tarda el doble que la de un
  documento del mismo tamaño.

### 7.6 PDF de imprenta

`--target print` produce `libro.print.pdf` para la imprenta; `--target both`, el de pantalla y
el de imprenta en una sola conversión. Estas opciones solo se dan en la línea de comandos o en
`mdrender.config.json`:

| Opción                         | Por defecto            | Uso                                                                                   |
| ------------------------------ | ---------------------- | ------------------------------------------------------------------------------------- |
| `--target screen\|print\|both` | `screen`               | PDF de pantalla, de imprenta o los dos                                                |
| `--bleed <longitud>`           | `3mm`                  | Sangrado por lado (hasta 10 mm). Muchas imprentas americanas piden `0.125in`          |
| `--crop-marks`                 | no                     | Marcas de corte fuera del sangrado                                                    |
| `--pad-pages <n>`              | `2`                    | Páginas en blanco al final hasta un múltiplo de n (4, 8, 16 o 32 si se arman pliegos) |
| `--output-profile <archivo>`   | —                      | Perfil ICC CMYK de la imprenta: **debe** darse con PDF/X-4                            |
| `--output-condition <texto>`   | descripción del perfil | Condición de impresión, como `FOGRA39` o `CGATS21_CRPC6`                              |
| `--pdfx x4\|none`              | `x4`                   | `none`: sin intención de salida, para imprentas que no piden PDF/X                    |

El PDF de imprenta:

- tiene páginas en espejo: la columna lateral y el folio van siempre en el margen exterior;
- abre los capítulos, la dedicatoria y el índice en página impar, con páginas en blanco sin
  folio donde hace falta;
- lleva TrimBox (página final) y BleedBox (con el sangrado); las aperturas llegan al sangrado;
- tiene el texto en negro puro, impreso solo con tinta negra, y los demás colores en sRGB;
- no lleva enlaces, marcadores ni destinos;
- avisa de cada imagen de mapa de bits que imprime a menos de 300 ppp, y con más fuerza por
  debajo de 150 ppp (los SVG y los diagramas son vectoriales);
- con `--pdfx x4`, es PDF/X-4 (versión 1.6, intención de salida con el perfil, metadatos XMP).

Ejemplo completo: [`examples/libro-divulgacion.md`](../examples/libro-divulgacion.md).

## 8. Lista de comprobación

Antes de convertir, conviene revisar:

| Comprobación                                                                           | `academic_basic` | `tech_magazine` | `preprint` | `open_access` | `popular_science` |
| -------------------------------------------------------------------------------------- | :--------------: | :-------------: | :--------: | :-----------: | :---------------: |
| `theme` en el front matter o en la línea de comandos                                   |        ✓         |        ✓        |     ✓      |       ✓       |         ✓         |
| `title` presente (bloque de título o portada)                                          |        ✓         |        ✓        |     ✓      |       ✓       |         ✓         |
| Secciones con `##`, sin `#` en el cuerpo                                               |        ✓         |        ✓        |     ✓      |       ✓       |         —         |
| Cada `^n^` de `author` tiene su entrada en `affiliations`                              |        ✓         |        —        |     ✓      |       ✓       |         —         |
| Ecuaciones `$$…$$` que caben en una columna                                            |        ✓         |        —        |     —      |       —       |         —         |
| El cuerpo empieza con un párrafo de texto                                              |        —         |        ✓        |     —      |       —       |         —         |
| Existe `tech_magazine/<magazine-name>/` con imágenes numeradas                         |        —         |        ✓        |     —      |       —       |         —         |
| `cover` fijo si el PDF debe salir siempre igual                                        |        —         |        ✓        |     —      |       —       |         —         |
| Recuadros con la primera línea en negrita                                              |        —         |        ✓        |     —      |       —       |         —         |
| Imágenes solas en su párrafo, con texto alternativo como leyenda                       |        ✓         |        ✓        |     ✓      |       ✓       |         ✓         |
| Cifras y unidades unidas con espacio irrompible (`90 %`)                               |        ✓         |        ✓        |     ✓      |       ✓       |         ✓         |
| Lista de referencias bajo un título «Referencias»                                      |        —         |        —        |     ✓      |       ✓       |         —         |
| `preprint-stamp` solo con un identificador real                                        |        —         |        —        |     ✓      |       —       |         —         |
| Nombre, logotipo y DOI que no imiten a una revista real                                |        —         |        —        |     —      |       ✓       |         —         |
| Cada capítulo con `# Título`; `{-}` en los que no llevan número                        |        —         |        —        |     —      |       —       |         ✓         |
| Imagen de apertura justo después del `# Título`, con lo importante lejos de los bordes |        —         |        —        |     —      |       —       |         ✓         |
| Cada nota llamada en el capítulo donde está su texto                                   |        —         |        —        |     —      |       —       |         ✓         |
| Perfil CMYK de la imprenta para el PDF de imprenta (`--output-profile`)                |        —         |        —        |     —      |       —       |         ✓         |

Avisos que puede dar la conversión con estos temas (salen por la consola y el PDF se genera
igual): imagen no encontrada, número de portada inexistente, revista sin imágenes y
`magazine.json` no válido; en `popular_science`, imagen encima de un título de capítulo, nota
llamada desde otro capítulo o nunca llamada, imagen de baja resolución para la imprenta y opción
de imprenta en el front matter.
