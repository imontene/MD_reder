# Ideación: IA para la estructura y optimizador de posiciones

> Abierta el 29-nov-2026, tras publicar la 2.19.1 y las pruebas del autor con material real.
> Replantea el paso 7.9 del plan maestro: antes de un modo `ai` que dibuje o disponga con un
> servicio externo, se exploran dos vías propias. Documento de trabajo: las decisiones se
> llevan después a `ESPECIFICACION_MERMAID_LAYOUT.md` y `PLAN_MAESTRO.md`.

## 1. Punto de partida

El modo `smart` (2.19) ya separa tres cosas:

1. **Medir:** Mermaid mide cada caja, título y etiqueta (`mdr-measure`).
2. **Planear:** un motor en Node decide posiciones, rutas y etiquetas (`LayoutPlan`).
3. **Dibujar:** Mermaid dibuja el plan con todo su estilo (`mdr-place`), y el criterio
   calibrado elige entre `classic`, `classic` girado y `smart`.

Cualquier idea nueva entra como otro productor de planes, o como algo que alimenta a los
motores. No hace falta tocar el dibujo, el acabado ni la elección.

**Lo que limita hoy no es la geometría, sino el significado.** La regla calibrada coincide con
el autor en el 72 % de 78 votos. Los pares que falla son sobre todo juicios que dependen del
contenido:

- **Hub o capas:** «depende de si las derivaciones tienen un orden estricto».
- **Bento con pocos elementos:** se prefiere `classic`.
- **Proporción:** «queda más proporcionada».

El analizador decide el arquetipo, la cadena principal y los nodos transversales con reglas
sobre la forma del grafo y unas pocas palabras clave. Lo que el texto de las cajas dice no lo
ve.

**Lo que ya existe para recibir ese significado:** las directivas `%% @archetype`,
`%% @spine` y `%% @sidecar`, que hoy escribe el autor a mano.

## 2. Vía A: la IA decide la estructura, los motores la geometría

### 2.1 Idea

Un modelo lee el Mermaid (texto de las cajas y de las flechas incluido) y devuelve una
**descripción estructural**. Los motores actuales, deterministas, hacen la geometría.

| Salida                    | Ejemplo                                                      | Hoy lo decide                  |
| :------------------------ | :----------------------------------------------------------- | :----------------------------- |
| Arquetipo                 | `flywheel`, `hub`, `serpentine`, `bento`, `layered`          | Reglas de forma del grafo      |
| Cadena principal          | `A → B → C → D`                                              | El camino más largo            |
| Transversales             | `DB`, `LOG`                                                  | Grado y lista de palabras      |
| Papel de cada arista      | principal, «sí», «no», retorno, infraestructura, opcional    | Expresiones regulares y ciclos |
| Grupos sin subgrafo       | «estos tres pasos son la fase de entrenamiento»              | Nadie                          |
| Orden de ramas y hermanos | «las aperturas no tienen orden»; «estas cuatro van en orden» | El orden del texto             |
| Importancia               | qué caja es la central para el lector                        | Nadie                          |

### 2.2 Dónde corre: al escribir o al dibujar

| Opción                           | Cómo                                                                                                                                                     | A favor                                                                                                  | En contra                                         |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- | :------------------------------------------------ |
| **A1. Al escribir** (sugerencia) | Un comando aparte (p. ej. `mdrender suggest doc.md`) propone directivas `%% @…` y las escribe en el Markdown, o las muestra para que el autor las acepte | El dibujo sigue sin conexión y reproducible; el autor ve y corrige lo que la IA decidió; se paga una vez | Un paso más para el autor                         |
| **A2. Al dibujar**               | `smart` consulta el modelo en cada conversión, con caché por diagrama                                                                                    | Transparente                                                                                             | Conexión, latencia y resultados que pueden variar |

**Decisión del autor (29-nov-2026): A2, en cada conversión.** Las directivas que el autor
escriba siguen mandando sobre lo que la IA decida. Con las reglas ampliadas, que son la
primera opción, no hay costo de red ni variabilidad. Si después se usa un modelo de lenguaje,
corre en cada conversión con caché por diagrama: la misma entrada, la misma respuesta.

### 2.3 Qué modelo

| Opción                            | Descripción                                                                                                                                  | Datos que necesita                                          | Costo en el producto                                                        |
| :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------- | :-------------------------------------------------------------------------- |
| **A-reglas**                      | Ampliar el analizador: más vocabulario, polaridad, grupos por prefijos y numeración                                                          | Ninguno                                                     | Nulo                                                                        |
| **A-local**                       | Un clasificador pequeño propio: características del grafo y del texto (con un modelo de embeddings multilingüe pequeño) → arquetipo, papeles | Unos cientos de diagramas **etiquetados con su estructura** | El modelo de embeddings pesa decenas de MB en el ejecutable                 |
| **A-LLM**                         | Un modelo de lenguaje con salida estructurada (JSON con esquema), con un prompt que explica las formas y las directivas                      | Unos pocos ejemplos en el prompt                            | Red, clave y privacidad (§10.1 de la especificación); nada en el ejecutable |
| **A-LLM → A-local** (destilación) | Usar el LLM para etiquetar un corpus grande y entrenar con él el modelo local                                                                | El corpus sin etiquetar                                     | Lo de A-local                                                               |

**Diferencia clave con un modelo de coordenadas:** etiquetar la estructura de un diagrama le
toma al autor un minuto (elegir arquetipo, marcar la cadena principal). Producir una buena
disposición a mano para entrenar, en cambio, no es viable en cantidad.

**Decisión del autor: empezar por A-reglas ampliadas.** El modelo de lenguaje queda descrito
en el §2.5 para decidir después.

### 2.5 Introducción: un modelo de lenguaje pequeño, en local

Si las reglas ampliadas se quedan cortas, el paso siguiente sería un modelo de lenguaje
pequeño que corra en la máquina del usuario, sin red.

**Qué haría.** Recibe el texto del diagrama y devuelve un JSON con la estructura del §2.1:
arquetipo, cadena principal, transversales, papeles y grupos. El JSON se valida y se traduce a
las mismas directivas `%% @…`; si no es válido, se usan las reglas.

**Por qué puede bastar un modelo pequeño.** No tiene que generar texto libre ni conocer el
mundo: tiene que clasificar y señalar nodos de un diagrama corto. Para que respete el formato:

- **Decodificación con gramática.** El modelo solo puede producir JSON que cumpla un esquema
  (por ejemplo, las gramáticas GBNF o el esquema JSON de llama.cpp), así que la salida siempre
  se puede leer.
- **Pocos ejemplos en el prompt,** tomados del corpus etiquetado del experimento del techo.
- **Si hace falta, un ajuste fino ligero (LoRA)** con ese mismo corpus.

**Candidatos** (familias abiertas con versiones de 0,5 a 4 mil millones de parámetros, que
corren en CPU con cuantización de 4 bits). Hay que verificar al momento de elegir la versión
vigente, su licencia y su calidad en español:

| Familia               | Tamaños pequeños orientativos | Notas                                                                                             |
| :-------------------- | :---------------------------- | :------------------------------------------------------------------------------------------------ |
| Qwen (Alibaba)        | 0,5 B a 4 B                   | Buen seguimiento de formatos y multilingüe; licencia Apache 2.0 en la mayoría de tamaños pequeños |
| Gemma (Google)        | 1 B a 4 B                     | Multilingüe; licencia propia de Gemma, con condiciones de uso                                     |
| Llama (Meta)          | 1 B y 3 B                     | Muy difundido; licencia comunitaria de Llama, con condiciones                                     |
| Phi (Microsoft)       | ~3,8 B («mini»)               | Fuerte en razonamiento para su tamaño; licencia MIT                                               |
| SmolLM (Hugging Face) | 135 M a 3 B                   | Muy liviano; licencia Apache 2.0; más débil en español                                            |

**Cómo correría en mdrender:**

- **Motor de inferencia.** llama.cpp a través de `node-llama-cpp`, que admite gramáticas JSON,
  u ONNX Runtime (`onnxruntime-node`). Los dos corren en Windows y Linux, en x64 y arm64.
- **Dónde vive el modelo.** No va dentro del ejecutable: un modelo de 1 B cuantizado pesa cerca
  de 1 GB, y uno de 3 B, unos 2 GB. Se descargaría una vez a la caché de mdrender, como ya se
  hace con el navegador (`mdrender setup`), con su suma SHA-256 verificada.
- **Tiempo.** Un diagrama de 20 nodos son unos pocos cientos de tokens de entrada y menos de
  200 de salida. En CPU, un modelo de 1 B a 3 B tardaría del orden de uno a pocos segundos. La
  caché por diagrama evita repetirlo en cada conversión.
- **Privacidad.** Nada sale de la máquina.

**Cuándo valdría la pena.** Si el experimento del techo muestra una ganancia alta y las reglas
ampliadas recuperan solo una parte, la diferencia es lo que podría aportar el modelo. Esa
diferencia se mide con el mismo corpus etiquetado.

### 2.6 Primer experimento: el techo de A

Antes de construir reglas o modelos, conviene medir **cuánto ganaría `smart` si la estructura
fuera perfecta**. Ese techo dice cuánto puede aportar la vía A, y qué campos de la estructura
fallan más.

**Corpus.** 92 diagramas de flujo reales del autor, recopilados el 29-nov-2026: 53 verticales
y 39 horizontales. Los del banco de pruebas son sintéticos y no cuentan.

- **Dónde están.** El repositorio es público, así que la recopilación y las etiquetas quedan
  fuera de git (`docs/prototipos/techo/.gitignore`). Solo se versionan las herramientas y los
  resultados agregados.
- **Propuesta del analizador:** capas 59, bento 14, serpentina 7, anillo 7 y hub 4. Uno queda
  sin dibujo `smart`, porque tiene una arista hacia un subgrafo anidado.

**Alcance (decisión del autor, 29-nov-2026).** Esta primera fase de la disposición propia cubre
solo diagramas de flujo, que son los que el autor más usa. Los demás tipos (estados, secuencia,
clases…) quedan en la hoja de ruta.

**Pasos.**

1. **Propuesta del analizador**, con `docs/prototipos/techo/preparar.mts`. Para cada diagrama,
   escribe en `etiquetas.md` el diagrama con lo que el analizador infiere hoy, como directivas:
   - `%% @archetype:`
   - `%% @spine:`
   - `%% @sidecar:`

   Debajo deja una línea `%% @nota:` libre. La inferencia original queda guardada aparte, en
   `analizador.json`.

2. **Etiquetado del autor.** El autor corrige las directivas de `etiquetas.md`. En `@nota`
   escribe lo que le falta decir y hoy no se puede: grupos, orden de las ramas, qué es lo
   importante. Ojo con el **anclaje**: la propuesta ahorra tiempo, pero conviene mirar cada
   diagrama como si no la hubiera.
3. **Medición.** Con `comparar.mts`:
   - **Acierto del analizador, campo por campo,** contra las etiquetas: arquetipo, cadena
     principal y transversales. Es la línea base que las reglas ampliadas tienen que mejorar.
   - **Dibujos.** Para cada diagrama se generan `classic`, `smart` con la estructura del
     analizador y `smart` con la estructura del autor.
   - **Estimación con el criterio calibrado:** en cuántos diagramas más gana `smart` con la
     estructura correcta.
4. **Galería ciega, ronda 3.** Pares de `smart` con la estructura del autor frente a `smart`
   con la del analizador, solo donde los dibujos difieren, y de `smart` con la estructura del
   autor frente a `classic`. Los votos dan el techo medido con su juicio, y se suman a la
   calibración.
5. **Lectura.**
   - Si el techo es alto, vale la pena trabajar la vía A: primero reglas, después quizás un
     modelo.
   - Si es bajo, el límite está en los motores, y pesa más la vía B.
   - Las notas `@nota` dicen qué directivas nuevas hacen falta.

**Costo para el autor:** reunir los diagramas, corregir las etiquetas (uno o dos minutos por
diagrama) y votar la galería.

### 2.7 Lo que dicen las etiquetas del autor (30-nov-2026)

El autor tomó otro camino, y resultó más útil. No corrigió los arquetipos ni las cadenas
principales: las cadenas le parecieron bien identificadas. En cambio, describió en `@nota`, para
**cada uno de los 92 diagramas**, cómo quiere disponer sus elementos: filas y columnas,
alineaciones, simetrías, anchos iguales, por qué lado entra cada flecha, por dónde corre un
retorno, dónde va cada rótulo. En varios casos, ninguno de los cinco arquetipos encajaba.

**Patrones que aparecen** (clasificación de las 92 descripciones):

| Patrón descrito por el autor                                         | Diagramas | Propuesta del analizador        |
| :------------------------------------------------------------------- | --------: | :------------------------------ |
| Paneles o marcos (subgrafos lado a lado, apilados o en cuadrícula)   |        19 | bento 14, capas 4, sin dibujo 1 |
| Fila: cadena horizontal, con desvíos por arriba o por abajo          |        17 | capas 15, serpentina 2          |
| Columna: cadena vertical, con desvíos por un pasillo lateral         |        14 | capas 11, serpentina 3          |
| Árbol por niveles: cada padre centrado sobre sus hijos               |        13 | capas 9, hub 3, serpentina 1    |
| Bifurcación y reunión simétricas                                     |        12 | capas 12                        |
| Ciclo: óvalo, rectángulo, triángulo o fila con un retorno por encima |        10 | anillo 7, capas 2, hub 1        |
| Convergencia: una fila de fuentes hacia un nodo centrado             |         7 | capas 6, serpentina 1           |

**Lo que revela del analizador:**

- **Serpentina: 0 de 7.** En los 7 diagramas en que la propone, el autor describe una sola
  columna o una sola fila, con desvíos laterales. Por ejemplo, una columna de nueve cajas.
- **Hub: 0 de 4.** Tres son árboles por niveles, con el padre centrado sobre una fila de
  hijos. El cuarto es una fila con tres ramas hacia la derecha.
- **Anillo: 1 de 7 tal cual.** El óvalo funciona con 7 nodos. Pero:
  - los ciclos de 4 nodos los quiere en las **cuatro esquinas de un rectángulo** (el anillo
    los pone a las 12, 3, 6 y 9, en rombo);
  - un ciclo que vuelve al comienzo de una fila lo quiere como **fila con el retorno por
    encima**.
- **Capas y bento** aciertan casi siempre con el tipo, pero no con los detalles.

**Reglas finas que se repiten en las descripciones:**

1. **Simetría y centrado.** Padres centrados sobre sus hijos, ramas de igual longitud, parejas
   equidistantes del eje.
2. **Tamaños iguales.** Mismo ancho para cajas hermanas o paralelas, bordes superiores
   alineados, alturas emparejadas entre columnas paralelas.
3. **Pasillos laterales.** Las conexiones que saltan pasos (residuales, atajos) corren por un
   margen y entran por el costado de la caja de destino.
4. **Una entrada por flecha.** Cada flecha llega por su propio punto; ya está en 2.19.0.
5. **Rótulos junto a su tramo,** con el hueco necesario para ellos.
6. **Flechas entre marcos,** del centro de un borde al centro del otro.
7. **Ida y vuelta en paralelo:** dos líneas, una para cada sentido.
8. **Coherencia entre ediciones:** las versiones en español y en inglés del mismo diagrama, con
   la misma disposición.

**Consecuencias para la ideación:**

- **El techo ya no se mide con arquetipos.** El techo real es el dibujo que sigue la descripción
  del autor.
- **Vía B: las descripciones son su especificación.** Casi todo lo que el autor describe son
  restricciones: misma fila, misma columna, centrado entre, a la izquierda de, mismo ancho,
  entra por el costado, va por el margen. La vía B pasa a ser un motor de disposición con
  restricciones.
- **Vía A: las descripciones son su conjunto de datos.** La vía A pasa a ser inferir, desde el
  Mermaid, el patrón y sus restricciones. Las 92 descripciones son el conjunto de prueba, y los
  ejemplos para un modelo local si llega a hacer falta.

### 2.8 Prototipo de reglas ampliadas (1-dic-2026)

`docs/prototipos/reglas/`: `reglas.mts` propone el boceto, `evaluar.mts` lo mide y
`galeria.mts` arma la ronda 5. A partir del grafo medido, las reglas proponen el boceto que pide
su estructura, siguiendo los patrones del §2.7:

- **Ciclo de todos los nodos:**
  - 3 nodos: un triángulo;
  - 4 nodos: las esquinas de un rectángulo;
  - más: un óvalo sobre la cuadrícula (el primero arriba, baja por la derecha y sube por la
    izquierda).
- **Lo demás, por rangos en la dirección escrita, como un árbol ordenado:**
  - una cadena en una columna o una fila;
  - cada padre centrado sobre sus hijos;
  - el nodo donde se reúnen ramas, centrado entre ellas.
- **Pasillos.** Los retornos corren por un lado, y las aristas que saltan por encima de otros
  nodos, por el otro.
- **Transversales** (bases de datos, registros): en un carril propio, a la altura de quien los
  usa.
- **Subgrafos:** bloques, uno tras otro en el sentido del flujo, o lado a lado cuando el flujo
  no corre entre ellos.

El boceto lo dibuja el realizador. **Cuando no cabe,** con letra por debajo de 0,75 (el mismo
umbral que usa `smart` para «cabe como está escrito»), lo repara la búsqueda de B2 (§3.6):
primero en el eje escrito y, si aun así no cabe, girado.

**Ajuste al realizador.** El espacio para los bordes de los marcos va solo donde un marco
termina o empieza. Antes iba entre cualquier par de filas con cajas de marcos distintos, lo que
separaba de más las filas de los subgrafos lado a lado. Los bocetos del autor siguen igual: 80
de 92 sin fallas.

**Parecido con los bocetos del autor** (por cada par de nodos: si uno está arriba, a la misma
altura o abajo del otro, y a la izquierda, en línea o a la derecha, como en el boceto del autor):

| Dibujo                                      | Parecido medio |
| :------------------------------------------ | -------------: |
| `smart` actual (2.22.0)                     |           0,62 |
| Reglas A, tal como las propone              |           0,85 |
| A con la reparación de B (lo que se dibuja) |           0,70 |
| Ídem, sin contar si está girado             |           0,84 |

**Lo que se dibuja, en los 92 diagramas:**

- **40 tal cual.** Parecido 0,89.
- **32 reparados.** Parecido 0,75.
- **20 girados.** Son filas o árboles anchos que no caben a lo ancho. Por eso el parecido con el
  boceto, que conserva la orientación, baja.

**Resultados:**

- 90 de 92 cumplen las condiciones obligatorias.
- El criterio prefiere A en 52; en 20 de ellos la letra baja más de 0,05.
- Tiempo: 0,17 s de media por diagrama para proponer, reparar y dibujar.

**Galería ciega, ronda 5:** A (con la reparación) frente a `smart`, en los 92 diagramas.

### 2.9 Resultado de la ronda 5: reglas A frente a `smart` (1-dic-2026)

**Votos** (92 pares):

| Lo que se dibujó de A    |   A | `smart` actual (2.22.0) | Iguales |
| :----------------------- | --: | ----------------------: | ------: |
| Tal cual (parecido 0,89) |  12 |                      27 |       1 |
| Reparado por B           |  12 |                      16 |       4 |
| Girado                   |   7 |                      13 |       0 |
| **Total**                |  31 |                      56 |       5 |

- **El autor prefiere el dibujo actual en el 64 % de los pares con preferencia.** Es menos que
  frente a B2 (71 %), pero A tampoco gana.
- **Parecerse al boceto del autor ya no basta.** Donde A se parece a su boceto en 0,9 o más,
  ganó el actual 23 a 11. En la ronda 3, los bocetos ganaron el 72 % frente a `smart` 2.19, pero
  2.20, 2.21 y 2.22 incorporaron las cajas iguales, la retícula y los subgrafos como bloque. El
  dibujo actual ya recoge buena parte de lo que el autor describía, y el realizador de bocetos
  dibuja peor los detalles: rótulos que tapan flechas (d04, d06, d33), flechas bajo cajas (d32),
  el tamaño del «+» (d16).
- **Por patrón:**
  - árbol: 14 A frente a 21 del actual;
  - bloques: 7 frente a 16;
  - fila: 4 frente a 11;
  - columna: 3 frente a 5;
  - rectángulo de cuatro: 0 frente a 3. `smart` ya lo dibuja desde 2.19.2.
- **Otro hallazgo, el orden de lectura** (cinco comentarios, «Orden»): el autor elige el
  dibujo cuyos subgrafos y cajas siguen el orden en que se leen. Ese es un pendiente
  concreto para el producto.

**El criterio en las cinco rondas** (354 votos, umbrales elegidos dejando cada par fuera):

- La regla de 2.21.0 empata como la mejor: 55 %, frente al 51 % de la de 2.19.
- Por ronda: 71 %, 72 % y 63 % en las rondas 1 a 3, pero 51 % en la 4 y 38 % en la 5.
- Entre los dibujos que compiten en el producto (`classic`, girado y los motores) sigue
  acertando. Para juzgar dibujos de los prototipos no sirve: favorece retículas que el autor
  no prefiere.

**Lectura.**

1. **Ni A ni B, tal como están, mejoran el `smart` actual.** No entran al producto.
2. **Lo que pidió el autor en las rondas 3 a 5 ya está en el producto:** cajas iguales,
   retícula, subgrafos como bloque y el rectángulo de cuatro.
3. **Pendientes concretos:**
   - el orden de lectura de los subgrafos;
   - los rótulos que no tapen su flecha;
   - el «+» proporcionado a las cajas.
4. **El modo `ai` no se justifica por ahora.** La estructura que propondría un modelo es la
   que las reglas ya aciertan (0,85 de parecido) y no ganó; lo que falta está en la ejecución
   del dibujo, no en entender el diagrama.

## 3. Vía B: un motor que controla la posición de todos los elementos

### 3.1 Idea

Un motor que trata la disposición como un problema de optimización:

- **Variables:** la posición de cada caja y etiqueta. Las rutas se trazan después.
- **Restricciones duras:** sin solapes, separaciones mínimas, el flujo principal siempre en
  su dirección, y las alineaciones pedidas.
- **Objetivo:** la puntuación del criterio calibrado. Es decir, compacto y centrado, con
  pocos cruces y quiebres, y retornos cortos.

Parte de la salida de un motor actual (ELK, anillo, hub…) y la mejora. **Decisión del
autor: optimizador automático** (las directivas de control del §3.3 quedan para después), con
un límite de tiempo inicial de **5 × `classic`**, más holgado que el de `smart` (2 ×), para
explorar; luego se ve si vale la pena acelerarlo. **No necesita datos de
entrenamiento:** lo que aprende del autor ya está en el criterio, que se sigue calibrando con
la galería.

### 3.2 Cómo

| Opción                                 | Descripción                                                                                                                                                      | A verificar                                                                     |
| :------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
| **B1. Disposición con restricciones**  | Mayorización de estrés con restricciones de separación y alineación (el enfoque de WebCoLa / cola.js, de Adaptagrams), y un enrutador ortogonal para las flechas | Licencia y estado de las bibliotecas; calidad del enrutado de flechas           |
| **B2. Búsqueda local propia**          | Recocido simulado o búsqueda tabú sobre una retícula: mover, intercambiar y alinear cajas, puntuando cada paso con las medidas del criterio calculadas en Node   | Tiempo: el criterio de 7.8 pide `smart` ≤ 2 × `classic`                         |
| **B3. Programación con restricciones** | Expresar el plan como un problema lineal o entero (posiciones en una retícula y orden por capas) y resolverlo                                                    | Peso del solver en el ejecutable; tamaño de los diagramas que resuelve a tiempo |

**Inclinación inicial: B2 sobre la salida de los motores actuales**, con B1 como alternativa si
B2 se queda corto.

- B2 no añade dependencias y reutiliza las medidas del criterio.
- Parte de un dibujo que ya es bueno.
- Ningún paso puede empeorar la puntuación, porque si no mejora, queda el dibujo de partida.

### 3.3 El control del autor

«Control de todos los elementos» también puede significar que el **autor** controle
posiciones, no solo el motor. Con un optimizador de restricciones, eso sale casi gratis:

- `%% @align: A, B, C`: las mismas filas o columnas.
- `%% @order: X, Y, Z`: el orden de hermanos.
- `%% @near: A, B`: mantener cerca.
- `%% @pin: A top-left`: anclar.

Son restricciones adicionales del mismo problema. Además, son justo lo que la vía A podría
escribir.

### 3.4 El boceto: formato de las descripciones y primer realizador (30-nov-2026)

Para que las descripciones del autor se puedan dibujar, se traducen a un **boceto**: dónde va
cada caja en una cuadrícula y cómo corren algunas flechas.

- **`nodos`:** `{ id: [fila, columna] }`. Filas de arriba abajo y columnas de izquierda a
  derecha, desde 1. Una mitad centra una caja entre dos, como `[1, 1.5]`. Una fila o columna
  vacía separa más a sus vecinas.
- **`rutas`:** `{ "A>B": { sale, entra, por } }`.
  - `sale` y `entra` son el lado de cada caja: `arriba`, `abajo`, `izquierda` o `derecha`.
  - `por` lleva la flecha por un pasillo exterior de ese lado del dibujo.
- **`mismo_ancho`:** `[[ids]]`. Cajas que el autor quiere del mismo ancho. Se registra, pero
  todavía no se aplica, porque el tamaño de las cajas lo da Mermaid.
- **Marcos:** los subgrafos se dibujan alrededor de sus cajas, con la banda del título arriba.

**Primer realizador** (`docs/prototipos/techo/boceto.mts`):

- **Cuadrícula.** Cada fila y columna tiene el tamaño de su caja mayor. Los huecos dejan lugar
  para los rótulos que los cruzan.
- **Flechas.** Cada flecha tiene su propio punto en cada lado. El trazado es ortogonal, por el
  lado que dice el boceto o, si no lo dice, por el que mira a la otra caja. Los pasillos corren
  por fuera del dibujo, y el final de cada flecha llega al borde real de la forma.

**Primera muestra revisada por el autor (10 bocetos, 30-nov-2026).** El autor dio por fieles 7 de
los 10 bocetos. Sus otros comentarios piden mejoras del realizador, no de la traducción, y ya
están incorporadas:

- **Marcos como un solo bloque.** Marcos vecinos lado a lado comparten arriba y abajo, y
  apilados comparten izquierda y derecha. Se igualan solo si se solapan en más de la mitad del
  menor, y nunca si eso los hace chocar con otro marco.
- **Anchos de bloque.** Se agregan `abarca: { id: [columna inicial, columna final] }`, para una
  caja que cubre varias columnas, y `mismo_alto`.
  - Mermaid dibuja sus rectángulos al tamaño que pide el plan (`plan.sizes`).
  - Como al recibir un ancho vuelve a partir el texto, el boceto se dibuja dos veces: la
    segunda planifica con los tamaños que Mermaid dibujó en la primera.
- **Abanicos.** Tres o más flechas por un mismo lado de una caja salen en línea recta; con
  codos al mismo nivel se juntaban y costaba seguirlas. `forma: "recta"` pide lo mismo para una
  flecha suelta. Desde un rombo o un círculo, la línea arranca en su borde real.
- **Círculos de un signo** (un «+»): se dibujan pequeños.
- **Lados según la cuadrícula.** Entre filas distintas, la flecha sale por abajo y entra por
  arriba; en la misma fila, de lado.

**Traducción de los 92 (30-nov-2026).** Los otros 82 los tradujeron cuatro agentes en
paralelo, con las convenciones de la muestra. `validar.mts` comprueba que cada boceto ubica todas
las cajas, una vez cada una, y que sus rutas nombran aristas que existen: 92 de 92.

**Medido con las condiciones obligatorias del criterio** (primera versión del realizador):

- 84 de 92 bocetos las cumplen todas.
- 6 imprimen con letra por debajo de 0,5, porque la descripción pide filas muy anchas.
- 2 tienen una arista que atraviesa una caja.

**Segunda revisión del autor (30-nov-2026).** Todos sus comentarios están incorporados:

- **d21:** las dos flechas del óvalo entran o salen por el costado exterior.
- **d18 y d19:** las nueve cajas con el mismo ancho.
- **d57:** la caja de abajo con el ancho del marco de arriba. Para eso, `abarca` acepta también
  el id de un marco: `{ id: "marco" }`.
- **d30:** el marco ya no está estirado y las flechas no se juntan.

Lo de d30 cambió el realizador en tres puntos:

1. **Columnas por restricciones.** Las columnas se ubican por restricciones entre las cajas
   que comparten fila: cada par queda tan lejos como piden sus medios anchos, el hueco y el
   rótulo de la flecha que las une. Así, una caja ancha no ensancha una columna con la que no
   comparte fila, y dos cajas de una misma fila nunca se enciman. Es el principio de la vía B,
   aplicado al eje horizontal.
2. **Bajadas rectas.** Una flecha baja recta cuando su origen está sobre la caja de destino.
   Si no, sus codos van a niveles distintos.
3. **Huecos de marco.** El hueco extra para los marcos va solo entre cajas de marcos
   distintos.

Además, Mermaid suma un margen al ancho pedido cuando el texto es largo. El realizador mide ese
desvío y lo descuenta, repitiendo hasta que los tamaños se estabilizan.

**Resultado:** 80 de 92 bocetos cumplen todas las condiciones obligatorias. De los demás:

- 8 imprimen con letra por debajo de 0,5 o muy cerca, por filas largas que piden las
  descripciones;
- 6 tienen alguna arista que atraviesa una caja. Esto lo resolverá el enrutado del motor.

**Lo que el formato todavía no expresa** (según los agentes que tradujeron):

1. **Posición de los rótulos.** Encima o debajo de su flecha, o junto a su salida. Es lo más
   frecuente: aparece en cerca de la mitad de las descripciones.
2. **Ancho de un marco.**
3. **Alineación del texto dentro de las cajas** (a la izquierda).
4. **Separaciones regulares.** Un mismo hueco entre cajas de altura distinta.
5. **Cuál de dos flechas opuestas va arriba,** en las idas y vueltas paralelas.

`dibujar.mts` arma una página de revisión. En ella, el boceto de cada diagrama aparece junto a
la descripción del autor y al dibujo `smart` actual, para comprobar que la traducción dice lo
mismo que la descripción.

### 3.5 Resultado del techo: galería ciega, ronda 3 (30-nov-2026)

**Qué se votó.** Para cada uno de los 92 diagramas, el boceto (lo que pide la descripción del
autor, dibujado con `boceto.mts`) frente a lo que dibuja hoy `smart`, en A4 con el tema
antigravity. El orden y el lado de cada dibujo se sortearon (`docs/prototipos/techo/galeria.mts`).
No es del todo ciega: el autor escribió las descripciones y puede reconocer el boceto.

**Votos.**

|                           |    Boceto | `smart` actual |   Iguales |
| ------------------------- | --------: | -------------: | --------: |
| Los 92 diagramas          | 59 (64 %) |      23 (25 %) | 10 (11 %) |
| Los 80 bocetos sin fallas | 53 (66 %) |      17 (21 %) | 10 (13 %) |

- Sin contar empates, el boceto gana el **72 %** de los pares (76 % entre los bocetos sin
  fallas).
- `smart` dibuja hoy con `classic` en 69 diagramas. Ahí el boceto gana 40, pierde 19 y empata 10.
- Frente a los motores propios, el boceto gana 19 de 23: anillo 5-0, hub 3-0, capas 7-2,
  bento 2-1 y serpentina 2-1. La descripción del autor supera también a los arquetipos.
- **La forma pesa más que el tamaño.** En 24 de los 59 triunfos el boceto imprime con letra más
  pequeña que `smart` (más de 0,05 de escala). El criterio calibrado (§7.7) no ve la forma, así
  que habría elegido `smart` en esos casos.
- **Motivos marcados.** Cuando gana el boceto: forma 38, espacio 28, centrado 7, flechas 4.
  Cuando gana `smart`: espacio 10, flechas 6, forma 6. Las derrotas del boceto se explican sobre
  todo por letra pequeña (filas largas) y por flechas mal resueltas; 6 de las 23 son bocetos
  con fallas.

**Lo que dicen los comentarios** (28):

1. **Cajas del mismo tamaño** (14 comentarios, en ambos dibujos). Es la petición más repetida, y
   aparece incluso donde el boceto ganó. Una regla barata: igualar el ancho (y el alto) de las
   cajas hermanas, de la misma fila o de la misma cadena.
2. **Marcos homogéneos** (6): misma altura, y si se puede el mismo ancho, para subgrafos
   vecinos; ponerlos lado a lado cuando caben.
3. **Rótulos que tapan su flecha** (3): el realizador los deja sobre segmentos cortos. Es un
   defecto del boceto, no del formato.
4. **Flechas desordenadas o que pasan bajo una caja:** el enrutado del motor B tiene que
   resolverlas.

**Lectura.** El techo es alto: siguiendo la disposición que el autor tiene en mente, el dibujo
mejora en dos de cada tres diagramas, y en tres de cada cuatro cuando hay preferencia. Vale la
pena trabajar las dos vías:

- **Vía A** (estructura): las reglas ampliadas tienen que acercarse a las descripciones. Las
  más frecuentes son filas y columnas alineadas, centrar una raíz sobre sus ramas, y tamaños
  iguales.
- **Vía B** (posiciones): el realizador de bocetos ya es un primer motor de restricciones. Le
  falta lo que hizo perder pares: rótulos, enrutado sin cruces con cajas, y encoger filas largas
  antes de bajar la escala.
- **Criterio:** hay que darle una medida de forma (alineación, tamaños iguales, simetría). Sin
  ella preferiría `smart` en muchos de los pares que el autor eligió.

### 3.6 Prototipo de B2: búsqueda local sobre el boceto (30-nov-2026)

`docs/prototipos/optimizador/` (`optimizador.mts`, `ejecutar.mts`, `galeria.mts`).

**Cómo funciona.**

1. **Punto de partida.** El dibujo que `smart` elige hoy (2.21.0), leído como boceto: cada caja
   en la fila y la columna de su centro. Las cajas se miden con el ancho de ajuste que eligió
   autofit, y en el eje del dibujo (girado, si `classic` se giró).
2. **Movimientos.**
   - Alinear una caja con una vecina, a través del eje principal.
   - Centrar un padre sobre sus hijos.
   - Mover una caja una columna.
   - Intercambiar dos cajas de la misma fila.
   - Partir una fila de cuatro o más en dos.
   - Mandar por un pasillo lateral una arista que va contra el flujo o salta filas.
   - Activar o desactivar las cajas iguales.

   Ninguna arista cambia de sentido a lo largo del eje principal, y dos cajas nunca comparten
   una celda.

3. **Puntuación, en Node, sobre el plan** que hace el realizador de bocetos:
   - las condiciones obligatorias, incluidos los marcos que se pisan;
   - la retícula, la economía y el equilibrio del criterio;
   - la legibilidad, con más peso que en el criterio, porque una letra más chica también hace
     un dibujo más bajo;
   - los rótulos que tocan cajas u otros rótulos.

   Se sube por el mejor movimiento de cada paso mientras mejore, con un máximo de 2000 planes.

4. **Elección.** El mejor plan se dibuja con Mermaid y compite con el dibujo actual por el
   criterio calibrado (2.21.0).

**Primeros resultados en los 92 diagramas del autor:**

- 89 dibujos de B cumplen las condiciones obligatorias. Los bocetos de las descripciones del
  autor cumplían 80.
- El criterio prefiere B en 41: en 22 por la retícula y en 19 por más compacto.
  En 2 de ellos la letra baja más de 0,05.
- Tiempo: 1,4 × `classic` de media y 2,3 × como máximo, dentro del límite de 5 ×.

**Ajustes tras la primera pasada.**

- Sin el ancho de ajuste de autofit, el punto de partida ya perdía letra.
- Con poco peso de la legibilidad, la búsqueda achicaba la letra para ganar «más compacto»:
  d03 pasaba de 0,97 a 0,60.
- Sin revisar los marcos, metía un subgrafo dentro de otro (d61).

**Galería ciega, ronda 4:** B frente al dibujo actual, en los 92 diagramas. Decide si B entra al
producto.

### 3.7 Resultado de la ronda 4: B2 frente a `smart` (1-dic-2026)

**Votos** (92 pares):

|                                           |  B2 | `smart` actual | Iguales |
| ----------------------------------------- | --: | -------------: | ------: |
| Todos                                     |  24 |             59 |       9 |
| Donde el criterio prefería B2 (41)        |  16 |             22 |       3 |
| Donde el criterio prefería el actual (51) |   8 |             37 |       6 |

- **El autor prefiere el dibujo actual en el 71 % de los pares con preferencia.** Incluso
  donde B2 imprime la letra claramente más grande (19 pares), ganó el actual en 12.
- Motivos marcados: con el actual, forma 42, centrado 14, espacio 9, flechas 5; con B2,
  forma 17, espacio 6, flechas 2.
- B2 gana sobre todo donde rescata la letra o rehace un ciclo o un árbol: d10 (de 0,67 a 1,00),
  d21 (de 0,66 a 0,95), d33 (de 0,61 a 0,74).
- **Comentarios:**
  - rótulos de B2 que pisan otras flechas o cajas (d21, d28, d47);
  - subgrafos vecinos que deberían tener la misma altura (d48, d56, d72; ya lo había pedido
    en la ronda 3);
  - subgrafos que se encimen (d69).

**El criterio en las cuatro rondas** (`calibrar.mts`, 262 votos, umbrales elegidos dejando cada
par fuera):

- La regla de 2.21.0 (retícula → compacto → centrado) sigue siendo la mejor: 61 %, frente al
  56 % de la anterior.
- En la ronda 4 acierta solo el 51 %. Las medidas no distinguen lo que el autor ve en la forma
  de B2 frente al actual.

**Lectura.**

1. **B2, tal como está, no entra al producto.** Optimizar el criterio no basta: el criterio
   coincide con el autor en unos dos de cada tres pares, y la búsqueda explota justo lo que no
   ve.
2. **La diferencia está en la estructura.** El boceto del autor ganó el 72 % (ronda 3). B2, que
   solo optimiza medidas desde el dibujo actual, pierde el 71 %. Lo que hace bueno al boceto es
   saber qué es el diagrama (un ciclo, un árbol, dos bloques paralelos), y eso es la **vía A**.
3. **De B2 queda útil:**
   - el realizador de bocetos, como motor para la estructura que proponga la vía A;
   - la búsqueda, para casos acotados donde rescata la letra (escala < 0,7);
   - un pendiente para el producto: subgrafos vecinos de la misma altura.

## 4. Cómo se combinan

```mermaid
flowchart LR
  M[Mermaid del autor] --> A[Vía A: estructura]
  A -->|propone directivas| D[Mermaid con directivas]
  M -.->|el autor las escribe| D
  D --> E[Motores actuales]
  E --> B[Vía B: optimizador]
  B --> P[Plan]
  P --> R[Mermaid dibuja]
  R --> C[Criterio calibrado: classic, girado o smart]
```

- **A** decide **qué** es el diagrama.
- **Los motores** proponen un buen punto de partida.
- **B** lo ajusta al criterio y a las restricciones del autor.

Las directivas `%% @…` son la interfaz entre las tres: se pueden escribir a mano, sugerir con IA
o mezclar.

## 5. Vía C (aplazada): un modelo propio de coordenadas

Un modelo que reciba el grafo y devuelva directamente las posiciones. Hay investigación en
redes neuronales que disponen grafos (por ejemplo DeepDrawing, DeepGD y SmartGD; a revisar si
se retoma). Se deja como línea de investigación, solo si A y B dejan algo sin resolver,
porque:

- necesita miles de disposiciones buenas para aprender, y generarlas con nuestros motores solo
  enseñaría a imitarlos;
- no garantiza las restricciones (solapes, contacto), así que igual haría falta B después;
- habría que empaquetarlo en un ejecutable que funciona sin conexión.

## 6. Preguntas para el autor (respondidas el 29-nov-2026)

1. **¿Dónde corre la IA de la vía A?** Al escribir (A1, propone directivas que el autor
   acepta) o al dibujar (A2). Inclinación: A1.
2. **¿Qué modelo explorar primero?** A-reglas ampliadas; un LLM con salida estructurada (que
   reabre las preguntas de red, clave y privacidad); o un modelo local propio. Inclinación:
   primero el experimento del techo (§2.6), después decidir.
3. **¿El experimento del techo?** Requiere que el autor escriba las directivas correctas en
   ~30 diagramas. ¿Puede aportar además más diagramas reales, para ampliar el corpus?
4. **Vía B: ¿optimizador automático, control del autor, o ambos?** Las directivas de
   alineación, orden y anclaje son baratas una vez que existe el optimizador.
5. **¿Mantener el límite de tiempo** (`smart` ≤ 2 × `classic`) también para el optimizador?

**Respuestas del autor:**

1. **Dónde corre:** en cada conversión (A2).
2. **Qué modelo:** primero, reglas ampliadas. El modelo de lenguaje local se documenta en el
   §2.5.
3. **Experimento del techo:** sí, con unos 60 diagramas reales para ampliar la muestra.
4. **Vía B:** optimizador automático.
5. **Tiempo:** el optimizador puede tardar hasta 5 × `classic`, para tener margen; después se
   ve si vale la pena optimizarlo.

## 7. Próximos pasos propuestos

1. ~~Responder las preguntas del §6.~~ Hecho.
2. ~~**Experimento del techo de A** (§2.6).~~ Hecho: el boceto gana el 72 % de los pares con
   preferencia (§3.5).
3. **Tamaños iguales** en los motores actuales: es la petición más repetida y la más barata.
4. **Prototipo de B** a partir del realizador de bocetos: rótulos, enrutado y filas largas.
5. **Medida de forma en el criterio,** recalibrada con los votos de la ronda 3.
6. **Reglas ampliadas de A** para proponer el boceto sin que el autor lo describa.
7. Con esos resultados, escribir la especificación de lo que se implemente y replanificar el
   7.9.
