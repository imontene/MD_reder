---
title: La forma del tiempo
subtitle: Una historia breve de la expansión del universo
author: Autor A
publisher: Editorial de ejemplo
edition: Primera edición, 2026
copyright: © 2026 Autor A. Todos los derechos reservados.
credits: |
  Ilustraciones de apertura y diagramas: Autor A.

  Compuesto con mdrender en Literata e Inter.
dedication: A quienes miran el cielo de noche y se preguntan cosas.
running-title: La forma del tiempo
lang: es
theme: popular_science
---

[[toc]]

# Prólogo {-}

Este libro de ejemplo muestra el tema `popular_science` de mdrender: capítulos que abren en una
página propia, una columna lateral para leyendas, términos y citas, recuadros, notas al final de
cada capítulo y un índice con números de página. Todo sale de Markdown, sin HTML escrito a mano.

Los datos son aproximados y el texto es breve: sirve para ver la maqueta, no para aprender
cosmología.

# Una regla hecha de luz

![](img/libro-apertura-1.svg)

> «Somos una forma de que el universo se conozca a sí mismo.»
>
> — Carl Sagan, _Cosmos_

> [!SIDE] En este capítulo
>
> 1. Cómo se mide la distancia a una galaxia
> 2. Qué es el corrimiento al rojo
> 3. Por qué decimos que el universo se expande

En 1912, en un observatorio de Flagstaff, Arizona, Vesto Slipher pasó noches enteras exponiendo
una placa fotográfica a la luz débil de la nebulosa de Andrómeda. No buscaba una revolución:
quería medir cómo se movía aquella mancha borrosa. Lo que encontró fue que su luz llegaba
ligeramente desplazada hacia el azul, como si la nebulosa se acercara a unos trescientos
kilómetros por segundo.[^c1n1]

Durante los años siguientes, Slipher repitió la medición con otras nebulosas espirales.
Andrómeda resultó ser la excepción. Casi todas las demás mostraban el desplazamiento contrario:
sus líneas espectrales aparecían corridas hacia el rojo, y en algunas el corrimiento era enorme.
Nadie sabía todavía qué eran esas nebulosas ni a qué distancia estaban; ni siquiera estaba claro
si pertenecían a nuestra galaxia o eran galaxias por derecho propio.

## Una regla para el cielo

> [!PULL]
> «Por primera vez, el universo tenía una regla.»

La pieza que faltaba la había puesto, casi en silencio, Henrietta Swan Leavitt. Trabajando en el
observatorio de Harvard, Leavitt había descubierto que ciertas estrellas variables, las
cefeidas, laten con un ritmo que delata su brillo verdadero.[^c1n2]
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

```mermaid wide
flowchart LR
  A["Paralaje<br/>estrellas cercanas"] --> B["Cefeidas<br/>galaxias cercanas"]
  B --> C["Supernovas Ia<br/>galaxias lejanas"]
  C --> D["Ley de Hubble<br/>el universo observable"]
```

Figura: La escalera de distancias: cada método se calibra con el anterior y llega más lejos.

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

![El mismo patrón de líneas de absorción medido en el laboratorio (arriba) y en la luz de una galaxia lejana, con z = 0,15 (abajo). Todas las líneas se desplazan hacia el rojo en la misma proporción.](img/libro-espectro.svg)

> [!NOTE] En pocas palabras
> El corrimiento al rojo no mide la velocidad de una galaxia a través del espacio, sino cuánto se
> estiró el propio espacio mientras su luz viajaba. Si el universo era la mitad de grande cuando la
> luz partió, llega con longitudes de onda el doble de largas:
>
> $$
> 1 + z = \frac{a(t_0)}{a(t_e)}
> $$
>
> donde $a$ mide el tamaño del universo en cada época: $t_0$ es hoy y $t_e$, el momento en que
> la luz salió.

Con esa idea, los corrimientos al rojo se convierten en un calendario. Cuanto mayor es _z_, más
pequeño era el universo cuando la luz partió, y más atrás en el tiempo estamos mirando.

| Objeto                      | Corrimiento _z_ | La luz salió hace       |
| --------------------------- | --------------: | ----------------------- |
| Galaxia de Andrómeda        |          −0,001 | 2,5 millones de años    |
| Cúmulo de Virgo             |           0,004 | 54 millones de años     |
| Cúmulo de Coma              |           0,023 | 320 millones de años    |
| Cuásar 3C 273               |           0,158 | 2400 millones de años   |
| Galaxia JADES-GS-z14-0      |            14,3 | 13 500 millones de años |
| Fondo cósmico de microondas |            1100 | 13 800 millones de años |

Table: Algunos corrimientos al rojo y cuánto tiempo viajó su luz (valores aproximados). Andrómeda se acerca: su _z_ es negativo.

## Un universo que crece

En 1929 Hubble publicó un gráfico que relacionaba la distancia de veinticuatro galaxias con su
corrimiento al rojo. La tendencia era clara: cuanto más lejos estaba una galaxia, más rápido
parecía alejarse. Dos años antes, el sacerdote y físico belga Georges Lemaître había llegado a la
misma conclusión a partir de las ecuaciones de Einstein,[^c1n3]
pero su artículo pasó casi inadvertido.

> [!TERM] Megapársec
> Unos 3,26 millones de años luz. Es la unidad habitual para las distancias entre galaxias.

Hoy esa relación se escribe $v = H_0\,d$, y la constante $H_0$ indica a qué ritmo se expande
el universo. Las mediciones actuales la sitúan alrededor de 70 kilómetros por segundo por cada
megapársec de distancia,[^c1n4]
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

[^c1n1]:
    La medición de Slipher para Andrómeda, unos 300 km/s de acercamiento, resultó una
    excepción: casi todas las nebulosas que midió después se alejaban.

[^c1n2]:
    Henrietta Swan Leavitt publicó en 1912 la relación entre el período y el brillo de las
    cefeidas de la Pequeña Nube de Magallanes.

[^c1n3]:
    Georges Lemaître dedujo la relación entre distancia y velocidad en 1927, en una revista
    belga de poca circulación.

[^c1n4]:
    Según el método, las mediciones actuales dan valores entre 67 y 73 km/s por megapársec; la
    diferencia, conocida como «tensión de Hubble», sigue abierta.

# Lo que no vemos

![](img/libro-apertura-2.svg)

En 1933, el astrónomo suizo Fritz Zwicky midió las velocidades de las galaxias del cúmulo de
Coma y encontró algo que no cuadraba. Se movían demasiado deprisa: con la masa que se veía en sus
estrellas, la gravedad del cúmulo no alcanzaba para retenerlas, y el cúmulo debería haberse
dispersado hacía mucho. Para mantenerlo unido hacía falta muchísima más masa de la visible.
Zwicky la llamó _dunkle Materie_, materia oscura.[^c2n1]

> [!TERM] Curva de rotación
> Gráfico de la velocidad con que giran las estrellas de una galaxia según su distancia al
> centro.

Durante cuarenta años la idea quedó en un rincón. La rescató Vera Rubin, que en la década de 1970
midió, junto a Kent Ford, cómo giraban las estrellas en las afueras de Andrómeda y de otras
galaxias espirales. Si casi toda la masa estuviera en el centro brillante, las estrellas lejanas
deberían girar más despacio, como los planetas exteriores del sistema solar. No era así: giraban
igual de rápido que las de dentro.

> [!PULL]
> «Las galaxias giran como si pesaran mucho más de lo que brillan.»

La explicación más sencilla era la misma que había propuesto Zwicky: cada galaxia está envuelta
en un halo de materia que no emite luz, mucho más extenso y pesado que el disco de estrellas que
vemos. Desde entonces, la lente gravitacional de los cúmulos, el fondo cósmico de microondas y la
forma en que se distribuyen las galaxias han contado la misma historia por caminos
independientes.

> [!NOTE] En pocas palabras
> Por cada kilogramo de materia ordinaria, la que forma estrellas, planetas y personas, el
> universo contiene unos cinco kilogramos de materia oscura. Sabemos cuánta hay y dónde está; lo
> que todavía no sabemos es de qué está hecha.[^c2n2]

Que la mayor parte de la materia sea invisible no significa que sea misteriosa en todo. Se
comporta de forma muy simple: atrae y es atraída, y casi no hace nada más. No brilla, no absorbe
luz y atraviesa la materia ordinaria sin chocar con ella. Esa sencillez es justo lo que la hace
tan difícil de detectar en un laboratorio.

[^c2n1]: Zwicky publicó su análisis en 1933, en alemán, en la revista suiza _Helvetica Physica Acta_.

[^c2n2]:
    Según las mediciones del fondo cósmico de microondas, la materia oscura es alrededor del
    85 % de toda la materia del universo.

[[backmatter]]

# Lecturas recomendadas

- Una historia general de la cosmología del siglo XX, para lectores sin formación previa.
- Un libro sobre Henrietta Swan Leavitt y las «computadoras» del observatorio de Harvard.
- Un ensayo sobre la materia oscura y los experimentos que intentan detectarla.
