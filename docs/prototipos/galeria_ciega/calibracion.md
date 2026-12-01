# Calibración del criterio (§5.3–§5.4)

Generado por `calibrar.mts` con 262 votos (227 con preferencia, 35 «iguales»).

## Coincidencia con el autor

Condiciones obligatorias (letra ≥ 0.5, flechas que tocan su forma, ninguna arista a través de una caja, sin solapes): deciden 21 pares y aciertan en 14.

| Conjunto de medidas (después de las condiciones obligatorias)              | λ    | Margen | Coincidencia, dejando cada par fuera |
| -------------------------------------------------------------------------- | ---- | ------ | ------------------------------------ |
| **todas las medidas**                                                      | 0.03 | 0      | 61 %                                 |
| las de los motivos del autor (economía, legibilidad, equilibrio, retornos) | 0.1  | 0.1    | 60 %                                 |
| solo economía                                                              | 0.03 | 0      | 53 %                                 |

**Reglas escalonadas** (condiciones obligatorias y luego los pasos, en orden; si ninguno decide, iguales). Umbrales elegidos con los votos; coincidencia dejando cada par fuera, también al elegir los umbrales:

| Pasos                                                 | Umbrales con todos los votos | Dejando cada par fuera | Con todos |
| ----------------------------------------------------- | ---------------------------- | ---------------------- | --------- |
| más compacto → mejor centrado                         | 0.02, 0.02                   | 56 %                   | 58 %      |
| más compacto → mejor centrado → mejor proporcionado   | 0.05, 0.02, 0.1              | 60 %                   | 60 %      |
| más compacto → mejor proporcionado → mejor centrado   | 0.02, 0.1, 0.02              | 58 %                   | 58 %      |
| más compacto → mejor centrado → salidas más limpias   | 0.02, 0.02, 0                | 56 %                   | 58 %      |
| más compacto → salidas más limpias → mejor centrado   | 0.02, 0, 0.02                | 58 %                   | 58 %      |
| salidas más limpias → más compacto → mejor centrado   | 0.1, 0.02, 0.02              | 56 %                   | 58 %      |
| **mejor en retícula → más compacto → mejor centrado** | 0.15, 0.02, 0.02             | 61 %                   | 61 %      |
| más compacto → mejor en retícula → mejor centrado     | 0.05, 0.2, 0.02              | 55 %                   | 58 %      |
| aristas más rectas → más compacto → mejor centrado    | 0.3, 0.05, 0.02              | 58 %                   | 60 %      |
| mejor en retícula → aristas más rectas → más compacto | 0.15, 0.3, 0.02              | 60 %                   | 60 %      |

Regla elegida: mejor en retícula (> 0.15), luego más compacto (> 0.02), luego mejor centrado (> 0.02). Por ronda: ronda 1: 71 % de 49; ronda 2: 72 % de 29; ronda 3: 63 % de 92; ronda 4: 51 % de 92. Por tipo de par: smart-alternativa: 80 % de 15; classic-girado: 85 % de 13; classic-smart: 66 % de 47; girado-smart: 67 % de 3; boceto-smart: 63 % de 92; optimizador-smart: 51 % de 92.

Pares omitidos porque sus dos dibujos son iguales (mismas medidas): q07, q09, q15, q28, q30, q31, q34.

| Criterio                                                                                        | Coincidencia |
| ----------------------------------------------------------------------------------------------- | ------------ |
| **Calibrado**, dejando cada par fuera al ajustar (tres opciones: A, B, iguales)                 | **61 %**     |
| Calibrado, solo pares con preferencia, dejando cada par fuera                                   | 71 %         |
| Calibrado, 25 % de pares reservados (66 pares)                                                  | 56 %         |
| Referencia: gana la letra más grande (el piso anterior)                                         | 28 %         |
| Referencia: gana el más bajo                                                                    | 53 %         |
| Referencia: pesos iguales, mejor margen                                                         | 54 %         |
| Referencia: siempre `classic` (solo pares `classic`–`smart`)                                    | 51 %         |
| Referencia: condiciones obligatorias y, si no deciden, `classic` (solo pares `classic`–`smart`) | 51 %         |

## Pesos

Regularización λ = 0.03 (elegida dejando cada par fuera: 0.03 → 71 %, 0.1 → 71 %, 0.3 → 70 %, 1 → 69 %, 3 → 69 %). Margen para «iguales»: 0 en la escala estandarizada.

Conjunto elegido: todas las medidas.

| Medida            | Usada | Peso (unidades de la medida) | Peso estandarizado |
| ----------------- | ----- | ---------------------------- | ------------------ |
| Legibilidad       | sí    | 0.990                        | 0.29               |
| Economía          | sí    | 2.460                        | 0.72               |
| Proporción        | sí    | -0.181                       | -0.15              |
| Equilibrio        | sí    | 4.616                        | 0.71               |
| Contacto          | sí    | 0.000                        | 0.00               |
| Salidas limpias   | sí    | -0.198                       | -0.03              |
| Retornos          | sí    | 0.148                        | 0.08               |
| Cruces y quiebres | sí    | 1.091                        | 0.54               |
| Cajas iguales     | sí    | 2.598                        | 0.39               |
| Retícula          | sí    | 3.446                        | 0.50               |
| Aristas rectas    | sí    | 0.031                        | 0.01               |

No se quitó ninguna medida.

## Pares en que la regla escalonada no coincide

| Par | Tipo              | Diagrama                                                          | Voto                                        | Regla                                                                  |
| --- | ----------------- | ----------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------- |
| p04 | classic-smart     | 15. Arquitectura general grande                                   | iguales                                     | classic                                                                |
| p07 | smart-alternativa | 13. TD corto con explicación                                      | iguales                                     | smart                                                                  |
| p10 | smart-alternativa | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre… | smart                                       | smartAlt                                                               |
| p12 | classic-smart     | 4. Cadena graph LR de 6 pasos                                     | iguales                                     | smart                                                                  |
| p13 | classic-smart     | 11. TD de comparación de arquitecturas                            | classic                                     | iguales                                                                |
| p19 | classic-smart     | 6. Cadena LR de 7 pasos con etiquetas cortas                      | classic                                     | smart                                                                  |
| p20 | classic-smart     | E3. Caso 8 con look handDrawn                                     | classic                                     | smart                                                                  |
| p25 | classic-smart     | E1. Formas, classDef y style                                      | classic                                     | smart                                                                  |
| p29 | classic-girado    | 5. Cadena RL de 6 pasos                                           | iguales                                     | classicAlt                                                             |
| p31 | classic-smart     | 8. TB con subgrafos horizontales                                  | classic                                     | smart                                                                  |
| p35 | classic-smart     | 5. Cadena RL de 6 pasos                                           | classic                                     | smart                                                                  |
| p44 | classic-smart     | 14. TD de cabezas de red                                          | classic                                     | smart                                                                  |
| p45 | classic-smart     | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre… | classic                                     | smart                                                                  |
| p47 | classic-girado    | 11. TD de comparación de arquitecturas                            | classicAlt                                  | classic                                                                |
| q02 | smart-alternativa | mermaid-autofit · 9. TD ancho de varias ramas                     | iguales                                     | hub 3+3                                                                |
| q04 | girado-smart      | mermaid-autofit · 13. TD corto con explicación                    | iguales                                     | classic turned TD→LR                                                   |
| q06 | classic-smart     | mermaid · Flujo                                                   | classic turned LR→TB                        | iguales                                                                |
| q12 | classic-smart     | mermaid-autofit · 9. TD ancho de varias ramas                     | iguales                                     | hub 3+3                                                                |
| q13 | classic-smart     | ejemplo · Diagramas                                               | classic turned LR→TB                        | iguales                                                                |
| q16 | classic-smart     | mermaid-autofit · 8. TB con subgrafos horizontales                | classic                                     | bento 2×1                                                              |
| q21 | classic-smart     | mermaid-autofit · 7. TD con subgrafos en paralelo                 | classic turned TD→LR                        | iguales                                                                |
| q26 | classic-smart     | mermaid-autofit · 17. Representación del tablero                  | classic                                     | iguales                                                                |
| r03 | boceto-smart      | d41                                                               | smart actual (classic)                      | boceto                                                                 |
| r09 | boceto-smart      | d84                                                               | smart actual (classic)                      | boceto                                                                 |
| r10 | boceto-smart      | d26                                                               | boceto                                      | smart actual (layered (ELK TB))                                        |
| r12 | boceto-smart      | d07                                                               | iguales                                     | smart actual (classic)                                                 |
| r21 | boceto-smart      | d71                                                               | boceto                                      | smart actual (hub 1+4)                                                 |
| r27 | boceto-smart      | d79                                                               | boceto                                      | smart actual (classic)                                                 |
| r28 | boceto-smart      | d80                                                               | boceto                                      | smart actual (classic)                                                 |
| r29 | boceto-smart      | d89                                                               | smart actual (classic)                      | boceto                                                                 |
| r32 | boceto-smart      | d90                                                               | iguales                                     | boceto                                                                 |
| r33 | boceto-smart      | d30                                                               | boceto                                      | smart actual (classic)                                                 |
| r34 | boceto-smart      | d03                                                               | boceto                                      | smart actual (classic)                                                 |
| r35 | boceto-smart      | d72                                                               | boceto                                      | smart actual (classic)                                                 |
| r36 | boceto-smart      | d75                                                               | smart actual (layered (ELK TB))             | boceto                                                                 |
| r37 | boceto-smart      | d04                                                               | boceto                                      | iguales                                                                |
| r38 | boceto-smart      | d69                                                               | smart actual (classic)                      | boceto                                                                 |
| r39 | boceto-smart      | d32                                                               | boceto                                      | smart actual (classic)                                                 |
| r42 | boceto-smart      | d37                                                               | boceto                                      | smart actual (classic)                                                 |
| r43 | boceto-smart      | d01                                                               | boceto                                      | smart actual (classic)                                                 |
| r44 | boceto-smart      | d19                                                               | boceto                                      | smart actual (serpentine 2×5)                                          |
| r46 | boceto-smart      | d29                                                               | boceto                                      | smart actual (classic)                                                 |
| r49 | boceto-smart      | d18                                                               | boceto                                      | smart actual (serpentine 2×5)                                          |
| r52 | boceto-smart      | d16                                                               | boceto                                      | smart actual (classic)                                                 |
| r55 | boceto-smart      | d65                                                               | smart actual (classic)                      | iguales                                                                |
| r58 | boceto-smart      | d08                                                               | boceto                                      | smart actual (classic)                                                 |
| r66 | boceto-smart      | d11                                                               | smart actual (classic)                      | iguales                                                                |
| r69 | boceto-smart      | d10                                                               | boceto                                      | smart actual (hub 3+2)                                                 |
| r71 | boceto-smart      | d25                                                               | boceto                                      | smart actual (classic)                                                 |
| r72 | boceto-smart      | d83                                                               | iguales                                     | boceto                                                                 |
| r77 | boceto-smart      | d15                                                               | boceto                                      | smart actual (hub 1+3)                                                 |
| r81 | boceto-smart      | d66                                                               | smart actual (classic)                      | boceto                                                                 |
| r85 | boceto-smart      | d40                                                               | iguales                                     | boceto                                                                 |
| r86 | boceto-smart      | d14                                                               | iguales                                     | smart actual (classic)                                                 |
| r89 | boceto-smart      | d27                                                               | boceto                                      | smart actual (classic)                                                 |
| r90 | boceto-smart      | d45                                                               | smart actual (classic)                      | boceto                                                                 |
| s02 | optimizador-smart | d76                                                               | B                                           | iguales                                                                |
| s03 | optimizador-smart | d81                                                               | B                                           | iguales                                                                |
| s04 | optimizador-smart | d29                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s05 | optimizador-smart | d70                                                               | actual (classic)                            | B                                                                      |
| s10 | optimizador-smart | d25                                                               | actual (classic turned TD→LR, equal boxes)  | B                                                                      |
| s11 | optimizador-smart | d05                                                               | actual (classic)                            | B                                                                      |
| s12 | optimizador-smart | d40                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s14 | optimizador-smart | d92                                                               | actual (classic, equal boxes)               | iguales                                                                |
| s16 | optimizador-smart | d78                                                               | actual (classic)                            | iguales                                                                |
| s17 | optimizador-smart | d12                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s19 | optimizador-smart | d52                                                               | actual (classic, equal boxes)               | B                                                                      |
| s22 | optimizador-smart | d54                                                               | actual (classic turned TD→LR, equal boxes)  | B                                                                      |
| s23 | optimizador-smart | d38                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s26 | optimizador-smart | d24                                                               | iguales                                     | B                                                                      |
| s27 | optimizador-smart | d26                                                               | B                                           | actual (layered (ELK TB))                                              |
| s30 | optimizador-smart | d67                                                               | iguales                                     | B                                                                      |
| s31 | optimizador-smart | d85                                                               | actual (flywheel 4, rectangle, equal boxes) | iguales                                                                |
| s32 | optimizador-smart | d43                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s33 | optimizador-smart | d46                                                               | actual (classic turned LR→TB)               | B                                                                      |
| s34 | optimizador-smart | d50                                                               | B                                           | actual (classic, equal boxes)                                          |
| s36 | optimizador-smart | d19                                                               | B                                           | actual (classic, equal boxes)                                          |
| s37 | optimizador-smart | d23                                                               | iguales                                     | B                                                                      |
| s45 | optimizador-smart | d69                                                               | B                                           | actual (classic)                                                       |
| s46 | optimizador-smart | d65                                                               | actual (classic, equal boxes)               | iguales                                                                |
| s48 | optimizador-smart | d41                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s51 | optimizador-smart | d64                                                               | B                                           | actual (bento 2×1 for the subgraphs of a layered diagram, equal boxes) |
| s55 | optimizador-smart | d75                                                               | actual (layered (ELK TB), equal boxes)      | B                                                                      |
| s57 | optimizador-smart | d61                                                               | actual (classic turned TD→LR, equal boxes)  | iguales                                                                |
| s58 | optimizador-smart | d60                                                               | B                                           | iguales                                                                |
| s59 | optimizador-smart | d66                                                               | actual (classic turned TD→LR, equal boxes)  | iguales                                                                |
| s61 | optimizador-smart | d18                                                               | iguales                                     | actual (classic, equal boxes)                                          |
| s66 | optimizador-smart | d16                                                               | iguales                                     | actual (classic turned TD→LR)                                          |
| s67 | optimizador-smart | d06                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s68 | optimizador-smart | d84                                                               | actual (classic turned LR→TB, equal boxes)  | iguales                                                                |
| s69 | optimizador-smart | d86                                                               | actual (flywheel 4, rectangle, equal boxes) | iguales                                                                |
| s70 | optimizador-smart | d37                                                               | actual (classic turned LR→TB, equal boxes)  | B                                                                      |
| s72 | optimizador-smart | d39                                                               | actual (classic turned LR→TB)               | B                                                                      |
| s73 | optimizador-smart | d49                                                               | actual (classic, equal boxes)               | B                                                                      |
| s75 | optimizador-smart | d04                                                               | actual (classic, equal boxes)               | B                                                                      |
| s77 | optimizador-smart | d83                                                               | actual (classic turned LR→TB, equal boxes)  | iguales                                                                |
| s81 | optimizador-smart | d53                                                               | actual (classic, equal boxes)               | B                                                                      |
| s82 | optimizador-smart | d77                                                               | actual (layered (ELK TB), equal boxes)      | B                                                                      |
| s84 | optimizador-smart | d01                                                               | actual (classic, equal boxes)               | B                                                                      |
| s85 | optimizador-smart | d58                                                               | actual (classic, equal boxes)               | iguales                                                                |
| s89 | optimizador-smart | d68                                                               | actual (flywheel 4, rectangle, equal boxes) | B                                                                      |

## Pares en que el modelo de pesos no coincide

| Par | Tipo              | Diagrama                                                                            | Voto                                                                         | Puntuación |
| --- | ----------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------- |
| p01 | smart-alternativa | 11. TD de comparación de arquitecturas                                              | iguales                                                                      | 0.71       |
| p04 | classic-smart     | 15. Arquitectura general grande                                                     | iguales                                                                      | -0.59      |
| p07 | smart-alternativa | 13. TD corto con explicación                                                        | iguales                                                                      | -0.22      |
| p10 | smart-alternativa | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre…                   | smart                                                                        | 0.18       |
| p12 | classic-smart     | 4. Cadena graph LR de 6 pasos                                                       | iguales                                                                      | -1.34      |
| p13 | classic-smart     | 11. TD de comparación de arquitecturas                                              | classic                                                                      | -0.20      |
| p19 | classic-smart     | 6. Cadena LR de 7 pasos con etiquetas cortas                                        | classic                                                                      | -1.53      |
| p21 | classic-smart     | 9. TD ancho de varias ramas                                                         | smart                                                                        | 4.59       |
| p23 | classic-girado    | E2. Aristas: etiquetas, punteada, gruesa, invisible, retorno y subgrafo             | classicAlt                                                                   | 0.04       |
| p25 | classic-smart     | E1. Formas, classDef y style                                                        | classic                                                                      | 1.35       |
| p28 | classic-smart     | 17. Representación del tablero                                                      | iguales                                                                      | 0.02       |
| p29 | classic-girado    | 5. Cadena RL de 6 pasos                                                             | iguales                                                                      | 1.10       |
| p31 | classic-smart     | 8. TB con subgrafos horizontales                                                    | classic                                                                      | -0.35      |
| p34 | classic-girado    | 9. TD ancho de varias ramas                                                         | classicAlt                                                                   | -3.01      |
| p35 | classic-smart     | 5. Cadena RL de 6 pasos                                                             | classic                                                                      | -2.06      |
| p47 | classic-girado    | 11. TD de comparación de arquitecturas                                              | classicAlt                                                                   | 0.83       |
| p48 | classic-girado    | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre…                   | classicAlt                                                                   | -0.41      |
| q02 | smart-alternativa | mermaid-autofit · 9. TD ancho de varias ramas                                       | iguales                                                                      | -0.61      |
| q03 | smart-alternativa | casos-reales · diagrama 3                                                           | flywheel 6                                                                   | -0.18      |
| q04 | girado-smart      | mermaid-autofit · 13. TD corto con explicación                                      | iguales                                                                      | 0.10       |
| q06 | classic-smart     | mermaid · Flujo                                                                     | classic turned LR→TB                                                         | 0.06       |
| q08 | girado-smart      | mermaid-autofit · 11. TD de comparación de arquitecturas                            | classic turned TD→LR                                                         | -0.40      |
| q11 | classic-smart     | mermaid-autofit · 15. Arquitectura general grande                                   | iguales                                                                      | 0.10       |
| q12 | classic-smart     | mermaid-autofit · 9. TD ancho de varias ramas                                       | iguales                                                                      | 0.78       |
| q13 | classic-smart     | ejemplo · Diagramas                                                                 | classic turned LR→TB                                                         | -0.08      |
| q16 | classic-smart     | mermaid-autofit · 8. TB con subgrafos horizontales                                  | classic                                                                      | 0.00       |
| q17 | classic-smart     | mermaid-autofit · 2. Cadena LR de 5 pasos con etiquetas medianas                    | iguales                                                                      | -0.03      |
| q18 | classic-smart     | articulo-academico · Discusión                                                      | iguales                                                                      | -0.01      |
| q19 | classic-smart     | casos-reales · diagrama 4                                                           | iguales                                                                      | 0.07       |
| q20 | classic-smart     | mermaid-autofit · 14. TD de cabezas de red                                          | iguales                                                                      | 0.01       |
| q21 | classic-smart     | mermaid-autofit · 7. TD con subgrafos en paralelo                                   | classic turned TD→LR                                                         | -0.01      |
| q27 | classic-smart     | IDEACION_DIAGRAMACION_MERMAID · 3.1 Arquitectura del Motor Reintérprete en 6 Etapas | iguales                                                                      | 0.08       |
| q29 | classic-smart     | mermaid-autofit · 11. TD de comparación de arquitecturas                            | iguales                                                                      | 0.01       |
| q36 | classic-smart     | IDEACION_DIAGRAMACION_MERMAID · 2.3 Ejemplo Comparativo del Efecto del Skill        | layered (ELK TB) for a serpentine diagram (a step with more than one branch) | 2.26       |
| r02 | boceto-smart      | d77                                                                                 | boceto                                                                       | -0.11      |
| r03 | boceto-smart      | d41                                                                                 | smart actual (classic)                                                       | -1.50      |
| r08 | boceto-smart      | d88                                                                                 | iguales                                                                      | 0.10       |
| r09 | boceto-smart      | d84                                                                                 | smart actual (classic)                                                       | 1.07       |
| r12 | boceto-smart      | d07                                                                                 | iguales                                                                      | 0.20       |
| r13 | boceto-smart      | d70                                                                                 | boceto                                                                       | -0.25      |
| r20 | boceto-smart      | d57                                                                                 | boceto                                                                       | 2.25       |
| r27 | boceto-smart      | d79                                                                                 | boceto                                                                       | 0.45       |
| r28 | boceto-smart      | d80                                                                                 | boceto                                                                       | -0.17      |
| r29 | boceto-smart      | d89                                                                                 | smart actual (classic)                                                       | 1.60       |
| r32 | boceto-smart      | d90                                                                                 | iguales                                                                      | 1.38       |
| r33 | boceto-smart      | d30                                                                                 | boceto                                                                       | -0.23      |
| r34 | boceto-smart      | d03                                                                                 | boceto                                                                       | 0.84       |
| r35 | boceto-smart      | d72                                                                                 | boceto                                                                       | -0.30      |
| r36 | boceto-smart      | d75                                                                                 | smart actual (layered (ELK TB))                                              | -0.65      |
| r37 | boceto-smart      | d04                                                                                 | boceto                                                                       | -0.81      |
| r38 | boceto-smart      | d69                                                                                 | smart actual (classic)                                                       | -2.85      |
| r39 | boceto-smart      | d32                                                                                 | boceto                                                                       | 3.53       |
| r42 | boceto-smart      | d37                                                                                 | boceto                                                                       | -1.67      |
| r43 | boceto-smart      | d01                                                                                 | boceto                                                                       | 2.76       |
| r44 | boceto-smart      | d19                                                                                 | boceto                                                                       | 0.46       |
| r46 | boceto-smart      | d29                                                                                 | boceto                                                                       | 2.32       |
| r49 | boceto-smart      | d18                                                                                 | boceto                                                                       | -0.67      |
| r50 | boceto-smart      | d50                                                                                 | boceto                                                                       | 0.16       |
| r52 | boceto-smart      | d16                                                                                 | boceto                                                                       | -1.44      |
| r53 | boceto-smart      | d92                                                                                 | iguales                                                                      | -0.01      |
| r58 | boceto-smart      | d08                                                                                 | boceto                                                                       | 0.09       |
| r64 | boceto-smart      | d87                                                                                 | iguales                                                                      | -0.37      |
| r65 | boceto-smart      | d91                                                                                 | iguales                                                                      | -0.01      |
| r66 | boceto-smart      | d11                                                                                 | smart actual (classic)                                                       | 0.35       |
| r67 | boceto-smart      | d49                                                                                 | boceto                                                                       | -0.27      |
| r68 | boceto-smart      | d22                                                                                 | boceto                                                                       | 0.59       |
| r69 | boceto-smart      | d10                                                                                 | boceto                                                                       | -0.23      |
| r70 | boceto-smart      | d31                                                                                 | boceto                                                                       | 3.01       |
| r71 | boceto-smart      | d25                                                                                 | boceto                                                                       | -2.22      |
| r72 | boceto-smart      | d83                                                                                 | iguales                                                                      | -0.99      |
| r85 | boceto-smart      | d40                                                                                 | iguales                                                                      | 0.93       |
| r86 | boceto-smart      | d14                                                                                 | iguales                                                                      | 1.93       |
| r89 | boceto-smart      | d27                                                                                 | boceto                                                                       | -0.16      |
| r90 | boceto-smart      | d45                                                                                 | smart actual (classic)                                                       | 2.33       |
| r91 | boceto-smart      | d42                                                                                 | iguales                                                                      | -0.09      |
| s02 | optimizador-smart | d76                                                                                 | B                                                                            | 0.04       |
| s08 | optimizador-smart | d73                                                                                 | actual (layered (ELK TB))                                                    | 0.87       |
| s12 | optimizador-smart | d40                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 0.07       |
| s23 | optimizador-smart | d38                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | -0.56      |
| s26 | optimizador-smart | d24                                                                                 | iguales                                                                      | -0.24      |
| s30 | optimizador-smart | d67                                                                                 | iguales                                                                      | 0.70       |
| s33 | optimizador-smart | d46                                                                                 | actual (classic turned LR→TB)                                                | 0.59       |
| s36 | optimizador-smart | d19                                                                                 | B                                                                            | -0.29      |
| s37 | optimizador-smart | d23                                                                                 | iguales                                                                      | -1.06      |
| s41 | optimizador-smart | d09                                                                                 | actual (classic turned LR→TB)                                                | 0.45       |
| s42 | optimizador-smart | d17                                                                                 | B                                                                            | 0.71       |
| s45 | optimizador-smart | d69                                                                                 | B                                                                            | 1.02       |
| s48 | optimizador-smart | d41                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | -0.03      |
| s54 | optimizador-smart | d11                                                                                 | iguales                                                                      | 0.03       |
| s55 | optimizador-smart | d75                                                                                 | actual (layered (ELK TB), equal boxes)                                       | -0.98      |
| s56 | optimizador-smart | d51                                                                                 | iguales                                                                      | -0.02      |
| s57 | optimizador-smart | d61                                                                                 | actual (classic turned TD→LR, equal boxes)                                   | 0.02       |
| s61 | optimizador-smart | d18                                                                                 | iguales                                                                      | -0.29      |
| s64 | optimizador-smart | d91                                                                                 | iguales                                                                      | -0.25      |
| s66 | optimizador-smart | d16                                                                                 | iguales                                                                      | -3.11      |
| s69 | optimizador-smart | d86                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | -0.02      |
| s70 | optimizador-smart | d37                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 0.41       |
| s76 | optimizador-smart | d62                                                                                 | iguales                                                                      | -0.03      |
| s81 | optimizador-smart | d53                                                                                 | actual (classic, equal boxes)                                                | -0.88      |
| s82 | optimizador-smart | d77                                                                                 | actual (layered (ELK TB), equal boxes)                                       | -0.99      |
| s84 | optimizador-smart | d01                                                                                 | actual (classic, equal boxes)                                                | 0.04       |
| s89 | optimizador-smart | d68                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | 0.29       |
