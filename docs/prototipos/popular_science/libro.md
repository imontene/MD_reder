---
title: La forma del tiempo
subtitle: Una historia breve de la expansión del universo
author: Autor A
lang: es
---

[[toc]]

<!--
  Prototipo: lo que va en HTML lo hará el tema a partir de Markdown. Sintaxis prevista:
  - Capítulo: `# Título`; la sección, el número y la página de apertura salen solos.
  - Apertura: una imagen sola justo después de `# Título`.
  - Epígrafe: una cita (`>`) justo después del título (o de la imagen de apertura).
  - Columna lateral: a definir en el plan (p. ej. `> [!SIDE]`, `> [!TERM] Megapársec`).
  - Recuadro: `> [!NOTE] En pocas palabras` (alerta con título propio).
  - Cita destacada: a definir (p. ej. `> [!PULL]`).
  - Leyendas: el texto alternativo de la imagen, o `Figura:`/`Tabla:` junto al elemento.
  - Notas: `[^1]` normales; el tema las reúne al final de cada capítulo.
-->

<section class="chapter chapter-1">

<header class="opener">

![](img/apertura-1.svg)

<p class="chapter-number">Capítulo <b>1</b></p>

# Una regla hecha de luz

> «Somos una forma de que el universo se conozca a sí mismo.»
>
> Carl Sagan, _Cosmos_

</header>

<aside class="side in-chapter">

<span class="side-title">En este capítulo</span>

1. Cómo se mide la distancia a una galaxia
2. Qué es el corrimiento al rojo
3. Por qué decimos que el universo se expande

</aside>

En 1912, en un observatorio de Flagstaff, Arizona, Vesto Slipher pasó noches enteras exponiendo
una placa fotográfica a la luz débil de la nebulosa de Andrómeda. No buscaba una revolución:
quería medir cómo se movía aquella mancha borrosa. Lo que encontró fue que su luz llegaba
ligeramente desplazada hacia el azul, como si la nebulosa se acercara a unos trescientos
kilómetros por segundo.<sup class="note-ref"><a href="#nota-1-1" id="ref-1-1">1</a></sup>

Durante los años siguientes, Slipher repitió la medición con otras nebulosas espirales.
Andrómeda resultó ser la excepción. Casi todas las demás mostraban el desplazamiento contrario:
sus líneas espectrales aparecían corridas hacia el rojo, y en algunas el corrimiento era enorme.
Nadie sabía todavía qué eran esas nebulosas ni a qué distancia estaban; ni siquiera estaba claro
si pertenecían a nuestra galaxia o eran galaxias por derecho propio.

## Una regla para el cielo

<aside class="side pull">«Por primera vez, el universo tenía una regla.»</aside>

La pieza que faltaba la había puesto, casi en silencio, Henrietta Swan Leavitt. Trabajando en el
observatorio de Harvard, Leavitt había descubierto que ciertas estrellas variables, las
cefeidas, laten con un ritmo que delata su brillo verdadero.<sup class="note-ref"><a href="#nota-1-2" id="ref-1-2">2</a></sup>
Basta medir cuánto tarda una cefeida en completar un ciclo para saber cuánta luz emite; y
comparando esa luz con la que llega a la Tierra se obtiene su distancia. Por primera vez, el
universo tenía una regla.

Leavitt murió en 1921, sin ver hasta dónde llegaría su regla. La idea, sin embargo, ya estaba en
marcha: si se encontraba una cefeida dentro de una nebulosa espiral, bastaría cronometrar su
latido para saber a qué distancia estaba la nebulosa entera. Faltaba un telescopio capaz de
distinguir estrellas sueltas en aquellas manchas lejanas, y ese telescopio acababa de
construirse en el monte Wilson, en California.

En 1923, Edwin Hubble encontró allí una cefeida en Andrómeda. Su latido la situaba a casi un
millón de años luz, mucho más lejos que cualquier estrella de la Vía Láctea; hoy sabemos que la
distancia real es de unos 2,5 millones. El resultado zanjó una discusión que llevaba décadas: las
nebulosas espirales eran galaxias, islas de miles de millones de soles, y la nuestra era solo una
más.

<div class="wide">

```mermaid
flowchart LR
  A["Paralaje<br/>estrellas cercanas"] --> B["Cefeidas<br/>galaxias cercanas"]
  B --> C["Supernovas Ia<br/>galaxias lejanas"]
  C --> D["Ley de Hubble<br/>el universo observable"]
```

<p class="caption"><strong>Figura 1.1</strong> La escalera de distancias: cada método se calibra con el anterior y llega más lejos.</p>

</div>

Ninguna regla sirve para todas las distancias. Los astrónomos encadenan métodos, como los
peldaños de una escalera: la paralaje mide las estrellas más cercanas, esas estrellas calibran
las cefeidas, las cefeidas calibran las supernovas, que se ven a miles de millones de años luz.
Un error en el primer peldaño se arrastra hasta el último, y por eso cada uno se revisa una y
otra vez.

## Leer el estiramiento de la luz

Cuando un átomo absorbe luz, lo hace en longitudes de onda muy precisas, que dejan líneas oscuras
en el espectro, como un código de barras. Ese código es el mismo aquí que en una galaxia lejana.
Si en el espectro de la galaxia las líneas aparecen corridas hacia el rojo, la luz se estiró por
el camino. El cociente entre lo que se estiró y la longitud original es lo que los astrónomos
llaman _corrimiento al rojo_, _z_:

$$
z = \frac{\lambda_{\text{obs}} - \lambda_{\text{emit}}}{\lambda_{\text{emit}}}
$$

Un corrimiento de _z_ = 0,1 significa que la luz llegó con longitudes de onda un 10 % más largas
que al partir. Hoy se miden galaxias con corrimientos superiores a 10: su luz se ha estirado más
de once veces.

<figure class="fig">
<figcaption><strong>Figura 1.2</strong> El mismo patrón de líneas de absorción medido en el laboratorio y en la luz de una galaxia lejana. Todas las líneas se desplazan hacia el rojo en la misma proporción.</figcaption>
<svg viewBox="0 0 600 196" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dos espectros: las líneas de absorción de la galaxia aparecen desplazadas hacia el rojo">
<defs><linearGradient id="rainbow"><stop offset="0" stop-color="#5b3fd1"/><stop offset=".18" stop-color="#2f6fe4"/><stop offset=".36" stop-color="#1fa3a3"/><stop offset=".52" stop-color="#5dbb3f"/><stop offset=".66" stop-color="#f2d23a"/><stop offset=".82" stop-color="#f28a2a"/><stop offset="1" stop-color="#d7263d"/></linearGradient>
<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#0e7c7b"/></marker></defs>
<text x="40" y="18" class="fig-label">Laboratorio</text>
<rect x="40" y="26" width="540" height="34" fill="url(#rainbow)"/>
<rect x="137" y="26" width="3.2" height="34" fill="#111"/><rect x="207" y="26" width="3.2" height="34" fill="#111"/><rect x="234" y="26" width="3.2" height="34" fill="#111"/><rect x="321" y="26" width="3.2" height="34" fill="#111"/><rect x="423" y="26" width="3.2" height="34" fill="#111"/>
<line x1="138.6" y1="64" x2="152" y2="110" stroke="#0e7c7b" stroke-width="1.4" marker-end="url(#ah)"/><line x1="208.6" y1="64" x2="232" y2="110" stroke="#0e7c7b" stroke-width="1.4" marker-end="url(#ah)"/><line x1="235.6" y1="64" x2="264" y2="110" stroke="#0e7c7b" stroke-width="1.4" marker-end="url(#ah)"/><line x1="322.6" y1="64" x2="363" y2="110" stroke="#0e7c7b" stroke-width="1.4" marker-end="url(#ah)"/><line x1="424.6" y1="64" x2="481" y2="110" stroke="#0e7c7b" stroke-width="1.4" marker-end="url(#ah)"/>
<rect x="40" y="114" width="540" height="34" fill="url(#rainbow)"/>
<rect x="151" y="114" width="3.2" height="34" fill="#111"/><rect x="231" y="114" width="3.2" height="34" fill="#111"/><rect x="263" y="114" width="3.2" height="34" fill="#111"/><rect x="362" y="114" width="3.2" height="34" fill="#111"/><rect x="480" y="114" width="3.2" height="34" fill="#111"/>
<text x="40" y="168" class="fig-label">Galaxia lejana · z = 0,15</text>
<text x="40" y="190" class="fig-axis">400 nm</text><text x="580" y="190" class="fig-axis" text-anchor="end">700 nm</text>
</svg>
</figure>

<aside class="box">

**En pocas palabras**

El corrimiento al rojo no mide la velocidad de una galaxia a través del espacio, sino cuánto se
estiró el propio espacio mientras su luz viajaba. Si el universo era la mitad de grande cuando la
luz partió, llega con longitudes de onda el doble de largas:

$$
1 + z = \frac{a(t_0)}{a(t_e)}
$$

donde _a_ mide el tamaño del universo en cada época: _t_<sub>0</sub> es hoy y _t_<sub>e</sub>, el momento en que la
luz salió.

</aside>

Con esa idea, los corrimientos al rojo se convierten en un calendario. Cuanto mayor es _z_, más
pequeño era el universo cuando la luz partió, y más atrás en el tiempo estamos mirando.

<aside class="side caption">

**Tabla 1.1** Algunos corrimientos al rojo y cuánto tiempo viajó su luz (valores aproximados).
Andrómeda se acerca: su _z_ es negativo.

</aside>

| Objeto                      | Corrimiento _z_ | La luz salió hace       |
| --------------------------- | --------------: | ----------------------- |
| Galaxia de Andrómeda        |          −0,001 | 2,5 millones de años    |
| Cúmulo de Virgo             |           0,004 | 54 millones de años     |
| Cúmulo de Coma              |           0,023 | 320 millones de años    |
| Cuásar 3C 273               |           0,158 | 2400 millones de años   |
| Galaxia JADES-GS-z14-0      |            14,3 | 13 500 millones de años |
| Fondo cósmico de microondas |            1100 | 13 800 millones de años |

## Un universo que crece

En 1929 Hubble publicó un gráfico que relacionaba la distancia de veinticuatro galaxias con su
corrimiento al rojo. La tendencia era clara: cuanto más lejos estaba una galaxia, más rápido
parecía alejarse. Dos años antes, el sacerdote y físico belga Georges Lemaître había llegado a la
misma conclusión a partir de las ecuaciones de Einstein,<sup class="note-ref"><a href="#nota-1-3" id="ref-1-3">3</a></sup>
pero su artículo pasó casi inadvertido.

<aside class="side term">

**Megapársec**
Unos 3,26 millones de años luz. Es la unidad habitual para las distancias entre galaxias.

</aside>

Hoy esa relación se escribe _v_ = _H_<sub>0</sub> _d_, y la constante _H_<sub>0</sub> indica a qué ritmo se expande
el universo. Las mediciones actuales la sitúan alrededor de 70 kilómetros por segundo por cada
megapársec de distancia,<sup class="note-ref"><a href="#nota-1-4" id="ref-1-4">4</a></sup>
aunque distintos métodos no terminan de ponerse de acuerdo en el valor exacto.

Esta forma de ver el corrimiento al rojo cambia la pregunta. Ya no se trata de galaxias que huyen
de nosotros como metralla tras una explosión, sino de un espacio que crece en todas partes a la
vez. Desde cualquier galaxia, un observador vería a las demás alejarse, y tendría la misma razón,
o la misma falta de razón, para creerse en el centro del universo.

La analogía más usada es la de un pastel de pasas en el horno: a medida que la masa crece, cada
pasa ve alejarse a todas las demás, y las más lejanas se alejan más deprisa, simplemente porque
entre ellas hay más masa que crecer. Como toda analogía, tiene sus trampas: el pastel tiene un
borde y un centro, y el universo, hasta donde sabemos, no tiene ninguno de los dos.

---

Si el universo crece, en el pasado fue más pequeño, más denso y más caliente. Siguiendo esa
película hacia atrás se llega a un comienzo, y a la pregunta que ocupa el resto de este libro:
qué había en ese universo joven y qué parte de él podemos ver todavía.

<section class="notes">

<p class="notes-title">Notas del capítulo 1</p>

1. <span id="nota-1-1"></span>La medición de Slipher para Andrómeda, unos 300 km/s de
   acercamiento, resultó una excepción: casi todas las nebulosas que midió después se alejaban.
2. <span id="nota-1-2"></span>Henrietta Swan Leavitt publicó en 1912 la relación entre el
   período y el brillo de las cefeidas de la Pequeña Nube de Magallanes.
3. <span id="nota-1-3"></span>Georges Lemaître dedujo la relación entre distancia y velocidad en
   1927, en una revista belga de poca circulación.
4. <span id="nota-1-4"></span>Según el método, las mediciones actuales dan valores entre 67 y
   73 km/s por megapársec; la diferencia, conocida como «tensión de Hubble», sigue abierta.

</section>

</section>

<section class="chapter chapter-2">

<header class="opener">

![](img/apertura-2.svg)

<p class="chapter-number">Capítulo <b>2</b></p>

# Lo que no vemos

</header>

En 1933, el astrónomo suizo Fritz Zwicky midió las velocidades de las galaxias del cúmulo de
Coma y encontró algo que no cuadraba. Se movían demasiado deprisa: con la masa que se veía en sus
estrellas, la gravedad del cúmulo no alcanzaba para retenerlas, y el cúmulo debería haberse
dispersado hacía mucho. Para mantenerlo unido hacía falta muchísima más masa de la visible.
Zwicky la llamó _dunkle Materie_, materia oscura.<sup class="note-ref"><a href="#nota-2-1" id="ref-2-1">1</a></sup>

<aside class="side term">

**Curva de rotación**
Gráfico de la velocidad con que giran las estrellas de una galaxia según su distancia al centro.

</aside>

Durante cuarenta años la idea quedó en un rincón. La rescató Vera Rubin, que en la década de 1970
midió, junto a Kent Ford, cómo giraban las estrellas en las afueras de Andrómeda y de otras
galaxias espirales. Si casi toda la masa estuviera en el centro brillante, las estrellas lejanas
deberían girar más despacio, como los planetas exteriores del sistema solar. No era así: giraban
igual de rápido que las de dentro.

<aside class="side pull">«Las galaxias giran como si pesaran mucho más de lo que brillan.»</aside>

La explicación más sencilla era la misma que había propuesto Zwicky: cada galaxia está envuelta
en un halo de materia que no emite luz, mucho más extenso y pesado que el disco de estrellas que
vemos. Desde entonces, la lente gravitacional de los cúmulos, el fondo cósmico de microondas y la
forma en que se distribuyen las galaxias han contado la misma historia por caminos
independientes.

<aside class="box">

**En pocas palabras**

Por cada kilogramo de materia ordinaria, la que forma estrellas, planetas y personas, el
universo contiene unos cinco kilogramos de materia oscura. Sabemos cuánta hay y dónde está; lo
que todavía no sabemos es de qué está hecha.<sup class="note-ref"><a href="#nota-2-2" id="ref-2-2">2</a></sup>

</aside>

Que la mayor parte de la materia sea invisible no significa que sea misteriosa en todo. Se
comporta de forma muy simple: atrae y es atraída, y casi no hace nada más. No brilla, no absorbe
luz y atraviesa la materia ordinaria sin chocar con ella. Esa sencillez es justo lo que la hace
tan difícil de detectar en un laboratorio.

<section class="notes">

<p class="notes-title">Notas del capítulo 2</p>

1. <span id="nota-2-1"></span>Zwicky publicó su análisis en 1933, en alemán, en la revista suiza
   _Helvetica Physica Acta_.
2. <span id="nota-2-2"></span>Según las mediciones del fondo cósmico de microondas, la materia
   oscura es alrededor del 85 % de toda la materia del universo.

</section>

</section>
