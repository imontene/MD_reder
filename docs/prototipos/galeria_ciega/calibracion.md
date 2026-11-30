# Calibración del criterio (§5.3–§5.4)

Generado por `calibrar.mts` con 170 votos (144 con preferencia, 26 «iguales»).

## Coincidencia con el autor

Condiciones obligatorias (letra ≥ 0.5, flechas que tocan su forma, ninguna arista a través de una caja, sin solapes): deciden 18 pares y aciertan en 12.

| Conjunto de medidas (después de las condiciones obligatorias)              | λ    | Margen | Coincidencia, dejando cada par fuera |
| -------------------------------------------------------------------------- | ---- | ------ | ------------------------------------ |
| **todas las medidas**                                                      | 1    | 0.2    | 58 %                                 |
| las de los motivos del autor (economía, legibilidad, equilibrio, retornos) | 0.03 | 0.1    | 58 %                                 |
| solo economía                                                              | 0.03 | 0.1    | 56 %                                 |

**Reglas escalonadas** (condiciones obligatorias y luego los pasos, en orden; si ninguno decide, iguales). Umbrales elegidos con los votos; coincidencia dejando cada par fuera, también al elegir los umbrales:

| Pasos                                                 | Umbrales con todos los votos | Dejando cada par fuera | Con todos |
| ----------------------------------------------------- | ---------------------------- | ---------------------- | --------- |
| más compacto → mejor centrado                         | 0.02, 0.02                   | 61 %                   | 61 %      |
| más compacto → mejor centrado → mejor proporcionado   | 0.05, 0.02, 0.1              | 62 %                   | 62 %      |
| más compacto → mejor proporcionado → mejor centrado   | 0.02, 0.2, 0.02              | 58 %                   | 61 %      |
| más compacto → mejor centrado → salidas más limpias   | 0.02, 0.02, 0                | 61 %                   | 61 %      |
| más compacto → salidas más limpias → mejor centrado   | 0.02, 0, 0.02                | 61 %                   | 61 %      |
| salidas más limpias → más compacto → mejor centrado   | 0.2, 0.02, 0.02              | 60 %                   | 61 %      |
| **mejor en retícula → más compacto → mejor centrado** | 0.15, 0.02, 0.02             | 67 %                   | 67 %      |
| más compacto → mejor en retícula → mejor centrado     | 0.05, 0.1, 0.02              | 60 %                   | 62 %      |
| aristas más rectas → más compacto → mejor centrado    | 0, 0.02, 0.02                | 61 %                   | 62 %      |
| mejor en retícula → aristas más rectas → más compacto | 0.15, 0, 0.02                | 65 %                   | 66 %      |

Regla elegida: mejor en retícula (> 0.15), luego más compacto (> 0.02), luego mejor centrado (> 0.02). Por ronda: ronda 1: 71 % de 49; ronda 2: 72 % de 29; ronda 3: 63 % de 92. Por tipo de par: smart-alternativa: 80 % de 15; classic-girado: 85 % de 13; classic-smart: 66 % de 47; girado-smart: 67 % de 3; boceto-smart: 63 % de 92.

Pares omitidos porque sus dos dibujos son iguales (mismas medidas): q07, q09, q15, q28, q30, q31, q34.

| Criterio                                                                                        | Coincidencia |
| ----------------------------------------------------------------------------------------------- | ------------ |
| **Calibrado**, dejando cada par fuera al ajustar (tres opciones: A, B, iguales)                 | **58 %**     |
| Calibrado, solo pares con preferencia, dejando cada par fuera                                   | 65 %         |
| Calibrado, 25 % de pares reservados (43 pares)                                                  | 51 %         |
| Referencia: gana la letra más grande (el piso anterior)                                         | 30 %         |
| Referencia: gana el más bajo                                                                    | 54 %         |
| Referencia: pesos iguales, mejor margen                                                         | 51 %         |
| Referencia: siempre `classic` (solo pares `classic`–`smart`)                                    | 51 %         |
| Referencia: condiciones obligatorias y, si no deciden, `classic` (solo pares `classic`–`smart`) | 51 %         |

## Pesos

Regularización λ = 1 (elegida dejando cada par fuera: 0.03 → 63 %, 0.1 → 63 %, 0.3 → 63 %, 1 → 65 %, 3 → 65 %). Margen para «iguales»: 0.2 en la escala estandarizada.

Conjunto elegido: todas las medidas.

| Medida            | Usada | Peso (unidades de la medida) | Peso estandarizado |
| ----------------- | ----- | ---------------------------- | ------------------ |
| Legibilidad       | sí    | 0.509                        | 0.17               |
| Economía          | sí    | 1.145                        | 0.39               |
| Proporción        | sí    | -0.398                       | -0.40              |
| Equilibrio        | sí    | 0.757                        | 0.11               |
| Contacto          | sí    | 0.000                        | 0.00               |
| Salidas limpias   | sí    | -0.251                       | -0.04              |
| Retornos          | sí    | 0.050                        | 0.03               |
| Cruces y quiebres | sí    | 0.911                        | 0.40               |
| Cajas iguales     | sí    | -0.337                       | -0.05              |
| Retícula          | sí    | 5.612                        | 0.82               |
| Aristas rectas    | sí    | 1.656                        | 0.38               |

No se quitó ninguna medida.

## Pares en que la regla escalonada no coincide

| Par | Tipo              | Diagrama                                                          | Voto                            | Regla                           |
| --- | ----------------- | ----------------------------------------------------------------- | ------------------------------- | ------------------------------- |
| p04 | classic-smart     | 15. Arquitectura general grande                                   | iguales                         | classic                         |
| p07 | smart-alternativa | 13. TD corto con explicación                                      | iguales                         | smart                           |
| p10 | smart-alternativa | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre… | smart                           | smartAlt                        |
| p12 | classic-smart     | 4. Cadena graph LR de 6 pasos                                     | iguales                         | smart                           |
| p13 | classic-smart     | 11. TD de comparación de arquitecturas                            | classic                         | iguales                         |
| p19 | classic-smart     | 6. Cadena LR de 7 pasos con etiquetas cortas                      | classic                         | smart                           |
| p20 | classic-smart     | E3. Caso 8 con look handDrawn                                     | classic                         | smart                           |
| p25 | classic-smart     | E1. Formas, classDef y style                                      | classic                         | smart                           |
| p29 | classic-girado    | 5. Cadena RL de 6 pasos                                           | iguales                         | classicAlt                      |
| p31 | classic-smart     | 8. TB con subgrafos horizontales                                  | classic                         | smart                           |
| p35 | classic-smart     | 5. Cadena RL de 6 pasos                                           | classic                         | smart                           |
| p44 | classic-smart     | 14. TD de cabezas de red                                          | classic                         | smart                           |
| p45 | classic-smart     | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre… | classic                         | smart                           |
| p47 | classic-girado    | 11. TD de comparación de arquitecturas                            | classicAlt                      | classic                         |
| q02 | smart-alternativa | mermaid-autofit · 9. TD ancho de varias ramas                     | iguales                         | hub 3+3                         |
| q04 | girado-smart      | mermaid-autofit · 13. TD corto con explicación                    | iguales                         | classic turned TD→LR            |
| q06 | classic-smart     | mermaid · Flujo                                                   | classic turned LR→TB            | iguales                         |
| q12 | classic-smart     | mermaid-autofit · 9. TD ancho de varias ramas                     | iguales                         | hub 3+3                         |
| q13 | classic-smart     | ejemplo · Diagramas                                               | classic turned LR→TB            | iguales                         |
| q16 | classic-smart     | mermaid-autofit · 8. TB con subgrafos horizontales                | classic                         | bento 2×1                       |
| q21 | classic-smart     | mermaid-autofit · 7. TD con subgrafos en paralelo                 | classic turned TD→LR            | iguales                         |
| q26 | classic-smart     | mermaid-autofit · 17. Representación del tablero                  | classic                         | iguales                         |
| r03 | boceto-smart      | d41                                                               | smart actual (classic)          | boceto                          |
| r09 | boceto-smart      | d84                                                               | smart actual (classic)          | boceto                          |
| r10 | boceto-smart      | d26                                                               | boceto                          | smart actual (layered (ELK TB)) |
| r12 | boceto-smart      | d07                                                               | iguales                         | smart actual (classic)          |
| r21 | boceto-smart      | d71                                                               | boceto                          | smart actual (hub 1+4)          |
| r27 | boceto-smart      | d79                                                               | boceto                          | smart actual (classic)          |
| r28 | boceto-smart      | d80                                                               | boceto                          | smart actual (classic)          |
| r29 | boceto-smart      | d89                                                               | smart actual (classic)          | boceto                          |
| r32 | boceto-smart      | d90                                                               | iguales                         | boceto                          |
| r33 | boceto-smart      | d30                                                               | boceto                          | smart actual (classic)          |
| r34 | boceto-smart      | d03                                                               | boceto                          | smart actual (classic)          |
| r35 | boceto-smart      | d72                                                               | boceto                          | smart actual (classic)          |
| r36 | boceto-smart      | d75                                                               | smart actual (layered (ELK TB)) | boceto                          |
| r37 | boceto-smart      | d04                                                               | boceto                          | iguales                         |
| r38 | boceto-smart      | d69                                                               | smart actual (classic)          | boceto                          |
| r39 | boceto-smart      | d32                                                               | boceto                          | smart actual (classic)          |
| r42 | boceto-smart      | d37                                                               | boceto                          | smart actual (classic)          |
| r43 | boceto-smart      | d01                                                               | boceto                          | smart actual (classic)          |
| r44 | boceto-smart      | d19                                                               | boceto                          | smart actual (serpentine 2×5)   |
| r46 | boceto-smart      | d29                                                               | boceto                          | smart actual (classic)          |
| r49 | boceto-smart      | d18                                                               | boceto                          | smart actual (serpentine 2×5)   |
| r52 | boceto-smart      | d16                                                               | boceto                          | smart actual (classic)          |
| r55 | boceto-smart      | d65                                                               | smart actual (classic)          | iguales                         |
| r58 | boceto-smart      | d08                                                               | boceto                          | smart actual (classic)          |
| r66 | boceto-smart      | d11                                                               | smart actual (classic)          | iguales                         |
| r69 | boceto-smart      | d10                                                               | boceto                          | smart actual (hub 3+2)          |
| r71 | boceto-smart      | d25                                                               | boceto                          | smart actual (classic)          |
| r72 | boceto-smart      | d83                                                               | iguales                         | boceto                          |
| r77 | boceto-smart      | d15                                                               | boceto                          | smart actual (hub 1+3)          |
| r81 | boceto-smart      | d66                                                               | smart actual (classic)          | boceto                          |
| r85 | boceto-smart      | d40                                                               | iguales                         | boceto                          |
| r86 | boceto-smart      | d14                                                               | iguales                         | smart actual (classic)          |
| r89 | boceto-smart      | d27                                                               | boceto                          | smart actual (classic)          |
| r90 | boceto-smart      | d45                                                               | smart actual (classic)          | boceto                          |

## Pares en que el modelo de pesos no coincide

| Par | Tipo              | Diagrama                                                                     | Voto                                                                         | Puntuación |
| --- | ----------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------- |
| p07 | smart-alternativa | 13. TD corto con explicación                                                 | iguales                                                                      | -0.54      |
| p11 | classic-smart     | R4. entrada del bloque, 256 x 8 x 8…                                         | classic                                                                      | 0.02       |
| p12 | classic-smart     | 4. Cadena graph LR de 6 pasos                                                | iguales                                                                      | -1.83      |
| p13 | classic-smart     | 11. TD de comparación de arquitecturas                                       | classic                                                                      | -0.15      |
| p19 | classic-smart     | 6. Cadena LR de 7 pasos con etiquetas cortas                                 | classic                                                                      | -1.58      |
| p21 | classic-smart     | 9. TD ancho de varias ramas                                                  | smart                                                                        | 1.37       |
| p23 | classic-girado    | E2. Aristas: etiquetas, punteada, gruesa, invisible, retorno y subgrafo      | classicAlt                                                                   | -0.08      |
| p25 | classic-smart     | E1. Formas, classDef y style                                                 | classic                                                                      | 0.79       |
| p29 | classic-girado    | 5. Cadena RL de 6 pasos                                                      | iguales                                                                      | 1.28       |
| p31 | classic-smart     | 8. TB con subgrafos horizontales                                             | classic                                                                      | -0.11      |
| p35 | classic-smart     | 5. Cadena RL de 6 pasos                                                      | classic                                                                      | -2.25      |
| p42 | classic-girado    | 3. Cadena LR con decisión                                                    | classicAlt                                                                   | -0.11      |
| p44 | classic-smart     | 14. TD de cabezas de red                                                     | classic                                                                      | 0.39       |
| p47 | classic-girado    | 11. TD de comparación de arquitecturas                                       | classicAlt                                                                   | 0.01       |
| p48 | classic-girado    | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre…            | classicAlt                                                                   | -0.71      |
| q02 | smart-alternativa | mermaid-autofit · 9. TD ancho de varias ramas                                | iguales                                                                      | -1.71      |
| q03 | smart-alternativa | casos-reales · diagrama 3                                                    | flywheel 6                                                                   | -0.61      |
| q04 | girado-smart      | mermaid-autofit · 13. TD corto con explicación                               | iguales                                                                      | -0.60      |
| q05 | classic-smart     | mermaid-autofit · 3. Cadena LR con decisión                                  | classic turned LR→TB                                                         | 0.18       |
| q06 | classic-smart     | mermaid · Flujo                                                              | classic turned LR→TB                                                         | 0.08       |
| q12 | classic-smart     | mermaid-autofit · 9. TD ancho de varias ramas                                | iguales                                                                      | 1.81       |
| q13 | classic-smart     | ejemplo · Diagramas                                                          | classic turned LR→TB                                                         | -0.10      |
| q14 | smart-alternativa | mermaid-autofit · 16. Flujo de datos con etiquetas de código                 | serpentine 2×6                                                               | 0.04       |
| q16 | classic-smart     | mermaid-autofit · 8. TB con subgrafos horizontales                           | classic                                                                      | 0.03       |
| q21 | classic-smart     | mermaid-autofit · 7. TD con subgrafos en paralelo                            | classic turned TD→LR                                                         | -0.03      |
| q26 | classic-smart     | mermaid-autofit · 17. Representación del tablero                             | classic                                                                      | 0.00       |
| q32 | classic-smart     | mermaid-autofit · 16. Flujo de datos con etiquetas de código                 | serpentine 2×6                                                               | -0.04      |
| q35 | classic-smart     | casos-reales · diagrama 5                                                    | layered (ELK LR), turned from TB                                             | 0.08       |
| q36 | classic-smart     | IDEACION_DIAGRAMACION_MERMAID · 2.3 Ejemplo Comparativo del Efecto del Skill | layered (ELK TB) for a serpentine diagram (a step with more than one branch) | 0.29       |
| r03 | boceto-smart      | d41                                                                          | smart actual (classic)                                                       | -2.18      |
| r05 | boceto-smart      | d63                                                                          | smart actual (bento 1×3)                                                     | 0.52       |
| r09 | boceto-smart      | d84                                                                          | smart actual (classic)                                                       | 1.36       |
| r10 | boceto-smart      | d26                                                                          | boceto                                                                       | -1.12      |
| r11 | boceto-smart      | d39                                                                          | boceto                                                                       | 0.07       |
| r12 | boceto-smart      | d07                                                                          | iguales                                                                      | 0.37       |
| r14 | boceto-smart      | d20                                                                          | smart actual (classic)                                                       | -0.04      |
| r20 | boceto-smart      | d57                                                                          | boceto                                                                       | 0.07       |
| r21 | boceto-smart      | d71                                                                          | boceto                                                                       | -0.05      |
| r22 | boceto-smart      | d54                                                                          | smart actual (classic)                                                       | -0.44      |
| r27 | boceto-smart      | d79                                                                          | boceto                                                                       | 1.68       |
| r28 | boceto-smart      | d80                                                                          | boceto                                                                       | -0.47      |
| r29 | boceto-smart      | d89                                                                          | smart actual (classic)                                                       | 1.46       |
| r32 | boceto-smart      | d90                                                                          | iguales                                                                      | 1.23       |
| r33 | boceto-smart      | d30                                                                          | boceto                                                                       | -3.24      |
| r34 | boceto-smart      | d03                                                                          | boceto                                                                       | 0.09       |
| r36 | boceto-smart      | d75                                                                          | smart actual (layered (ELK TB))                                              | -0.87      |
| r37 | boceto-smart      | d04                                                                          | boceto                                                                       | -0.74      |
| r38 | boceto-smart      | d69                                                                          | smart actual (classic)                                                       | -2.90      |
| r39 | boceto-smart      | d32                                                                          | boceto                                                                       | 3.72       |
| r42 | boceto-smart      | d37                                                                          | boceto                                                                       | -2.78      |
| r43 | boceto-smart      | d01                                                                          | boceto                                                                       | 4.54       |
| r44 | boceto-smart      | d19                                                                          | boceto                                                                       | 1.13       |
| r46 | boceto-smart      | d29                                                                          | boceto                                                                       | 3.40       |
| r49 | boceto-smart      | d18                                                                          | boceto                                                                       | -0.67      |
| r52 | boceto-smart      | d16                                                                          | boceto                                                                       | -0.26      |
| r54 | boceto-smart      | d13                                                                          | boceto                                                                       | -0.08      |
| r55 | boceto-smart      | d65                                                                          | smart actual (classic)                                                       | -0.39      |
| r58 | boceto-smart      | d08                                                                          | boceto                                                                       | 0.03       |
| r61 | boceto-smart      | d02                                                                          | smart actual (classic)                                                       | 0.06       |
| r66 | boceto-smart      | d11                                                                          | smart actual (classic)                                                       | 0.83       |
| r69 | boceto-smart      | d10                                                                          | boceto                                                                       | 2.85       |
| r70 | boceto-smart      | d31                                                                          | boceto                                                                       | 3.28       |
| r71 | boceto-smart      | d25                                                                          | boceto                                                                       | -0.56      |
| r72 | boceto-smart      | d83                                                                          | iguales                                                                      | -1.19      |
| r73 | boceto-smart      | d55                                                                          | smart actual (classic)                                                       | -0.12      |
| r76 | boceto-smart      | d62                                                                          | smart actual (classic)                                                       | -0.13      |
| r81 | boceto-smart      | d66                                                                          | smart actual (classic)                                                       | 0.64       |
| r85 | boceto-smart      | d40                                                                          | iguales                                                                      | 0.45       |
| r86 | boceto-smart      | d14                                                                          | iguales                                                                      | 1.13       |
| r89 | boceto-smart      | d27                                                                          | boceto                                                                       | 0.02       |
| r90 | boceto-smart      | d45                                                                          | smart actual (classic)                                                       | 2.84       |
