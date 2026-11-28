# Disposición inteligente de diagramas

Diagramas para `--mermaid-layout smart`: uno por motor, transversales y casos que vuelven a
`classic`. Los que llevan `%% @layout: smart` usan siempre el dibujo `smart`; los demás compiten
con `classic` según el criterio calibrado.

## 1. Cadena larga (serpentina)

```mermaid
flowchart LR
  A[Recolectar partidas] --> B[Generar tensores]
  B --> C[Muestrear minibatch]
  C --> D[Calcular pérdida]
  D --> E[Actualizar pesos]
  E --> F[Evaluar contra la red anterior]
  F --> G[Promover si gana]
  G --> H[Publicar checkpoint]
```

## 2. Ciclo (anillo)

```mermaid
flowchart TD
%% @layout: smart
  S[Inicio] --> P[Jugar una partida]
  P --> R[Registrar posiciones]
  R --> B[Llenar el buffer]
  B --> T[Entrenar la red]
  T --> N[Publicar la red nueva]
  N --> P
```

## 3. Un nodo central (hub)

```mermaid
flowchart TD
%% @layout: smart
  H[Orquestador] --> A[Autojuego]
  H --> B[Entrenador]
  H --> C[Evaluador]
  H --> D[Panel]
  H --> E[Registro]
  H --> F[Copias de seguridad]
```

## 4. Subgrafos (bento)

```mermaid
flowchart TD
%% @layout: smart
  subgraph Datos
    A[Leer] --> B[Limpiar]
  end
  subgraph Modelo
    C[Entrenar] --> D[Evaluar]
  end
  B --> C
```

## 5. Decisión con retorno y base de datos (capas)

```mermaid
flowchart TD
%% @layout: smart
  A([Inicio]) --> B[Leer lote]
  B --> C{¿Válido?}
  C -->|Sí| D[Procesar]
  C -->|No| E[Rechazar]
  D --> F[Guardar]
  F --> G([Fin])
  F -->|reintento| B
  B --> DB[(Base de datos)]
  D --> DB
  F --> DB
```

## 6. Pedido de `classic`

```mermaid
flowchart LR
%% @layout: classic
  A[Uno] --> B[Dos] --> C[Tres]
```

## 7. Configuración del autor

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 150}}}%%
flowchart LR
  A[Uno] --> B[Dos] --> C[Tres]
```

## 8. Subgrafos anidados

```mermaid
flowchart TD
  subgraph S[Externo]
    subgraph T[Interno]
      A --> B
    end
  end
```

## 9. Otro tipo de diagrama

```mermaid
sequenceDiagram
  Autor->>mdrender: documento.md
  mdrender-->>Autor: documento.pdf
```
