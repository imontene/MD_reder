---
title: Diagramas con disposición inteligente
subtitle: El mismo Mermaid, dispuesto según la forma de cada diagrama
author: imontene
date: 2026-11-28
mermaidLayout: smart
---

Este documento usa `mermaidLayout: smart` en el front matter. mdrender reconoce la forma de cada
diagrama de flujo, lo dispone con el motor que le corresponde y lo compara con el dibujo de
Mermaid: se queda con el que imprime mejor. Con `mdrender -v` se ve qué eligió para cada uno y
por qué.

## Una cadena larga

```mermaid
flowchart LR
  A[Recolectar partidas de autojuego] --> B[Generar tensores de entrenamiento]
  B --> C[Muestrear minibatch del buffer]
  C --> D[Calcular pérdida de política y valor]
  D --> E[Actualizar pesos con AdamW]
  E --> F[Evaluar contra la red anterior]
  F --> G[Promover si gana más del 55 %]
  G --> H[Publicar checkpoint]
```

Ocho pasos seguidos en horizontal no caben en la columna. En lugar de achicarlos, la serpentina
los pliega en filas que se leen siempre de izquierda a derecha.

## Un ciclo

```mermaid
flowchart TD
%% @layout: smart
  S[Inicio de la partida] -->|archivo de posiciones| P[Jugar un turno: búsqueda MCTS]
  P -->|menos simulaciones si está decidida| M[Elegir la jugada]
  M --> P
  M -->|fin de la partida| R[Registrar posiciones y resultado]
  R --> B[Replay de 500 000 posiciones]
  B --> T[Entrenar la red]
  T --> N[Red nueva]
  N --> P
```

Un proceso que vuelve a empezar se entiende mejor como un anillo. El anillo aprovecha el alto
de la página, con letra más grande; el dibujo de Mermaid ocupa menos alto, así que el criterio lo
habría preferido. El comentario `%% @layout: smart` pide el anillo de todos modos.

## Un nodo central

```mermaid
flowchart TD
  C[Comparar aperturas] --> A1[Siciliana]
  C --> A2[Francesa]
  C --> A3[Caro-Kann]
  C --> A4[Española]
  C --> A5[Italiana]
  C --> A6[Escocesa]
  A1 --> R1[Más tablas]
  A4 --> R4[Más victorias]
```

Cuando casi todo cuelga de un nodo, el hub lo pone en el centro, con sus ramas a los dos lados.

## Decisiones, retornos y bases de datos

```mermaid
flowchart TD
%% @layout: smart
  A([Inicio]) --> B[Leer lote]
  B --> C{¿Válido?}
  C -->|Sí| D((Procesar))
  C -->|No| E{{Rechazar}}
  D --> F[Guardar]
  F --> G([Fin])
  F -->|reintento| B
  B --> DB[(Base de datos)]
  D --> DB
  F --> DB
```

En el caso general, las capas llevan el «no» de cada decisión hacia el costado y los reintentos
por un canal lateral. La base de datos, a la que escriben varios pasos, va en un carril aparte,
con una flecha por paso.

## Y si se prefiere el dibujo de Mermaid

```mermaid
flowchart LR
%% @layout: classic
  A[Markdown] --> B{¿Tiene diagramas?}
  B -->|Sí| C[Mermaid → SVG]
  B -->|No| D[HTML]
  C --> D --> E[PDF]
```

Un comentario `%% @layout: classic` en el diagrama lo deja como lo dibuja Mermaid.
