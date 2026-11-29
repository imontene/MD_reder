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

**Inclinación inicial: A1.** Encaja con un producto que funciona sin conexión y con las
directivas que ya existen. La IA propone y el autor decide; el dibujo sigue siendo
determinista. A2 puede venir después, apoyada en la misma caché.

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

### 2.4 Primer experimento: el techo de A

Antes de elegir modelo, conviene medir **cuánto ganaría `smart` si la estructura fuera
perfecta**.

1. El autor escribe a mano las directivas correctas en los ~30 diagramas reales y del banco:
   arquetipo, cadena principal y transversales. Si hacen falta directivas nuevas (grupos,
   orden), se agregan.
2. Se regeneran los dibujos y se compara con la galería: ¿cuántos pares que hoy pierde `smart`
   pasan a ganar?
3. Si el techo es alto, vale la pena el modelo. Si es bajo, el límite está en los motores (y
   pesa más la vía B).

**Costo:** media hora del autor, y nada de código, salvo las directivas nuevas que salgan.

## 3. Vía B: un motor que controla la posición de todos los elementos

### 3.1 Idea

Un motor que trata la disposición como un problema de optimización:

- **Variables:** la posición de cada caja y etiqueta. Las rutas se trazan después.
- **Restricciones duras:** sin solapes, separaciones mínimas, el flujo principal siempre en
  su dirección, y las alineaciones pedidas.
- **Objetivo:** la puntuación del criterio calibrado. Es decir, compacto y centrado, con
  pocos cruces y quiebres, y retornos cortos.

Parte de la salida de un motor actual (ELK, anillo, hub…) y la mejora. **No necesita datos de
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

## 6. Preguntas para el autor

1. **¿Dónde corre la IA de la vía A?** Al escribir (A1, propone directivas que el autor
   acepta) o al dibujar (A2). Inclinación: A1.
2. **¿Qué modelo explorar primero?** A-reglas ampliadas; un LLM con salida estructurada (que
   reabre las preguntas de red, clave y privacidad); o un modelo local propio. Inclinación:
   primero el experimento del techo (§2.4), después decidir.
3. **¿El experimento del techo?** Requiere que el autor escriba las directivas correctas en
   ~30 diagramas. ¿Puede aportar además más diagramas reales, para ampliar el corpus?
4. **Vía B: ¿optimizador automático, control del autor, o ambos?** Las directivas de
   alineación, orden y anclaje son baratas una vez que existe el optimizador.
5. **¿Mantener el límite de tiempo** (`smart` ≤ 2 × `classic`) también para el optimizador?

## 7. Próximos pasos propuestos

1. Responder las preguntas del §6.
2. **Experimento del techo de A** (§2.4).
3. **Prototipo de B2** sobre los 5 diagramas reales, en `docs/prototipos/`, comparado con la
   galería ciega como en las rondas anteriores.
4. Con esos dos resultados, escribir la especificación de lo que se implemente y replanificar
   el 7.9.
