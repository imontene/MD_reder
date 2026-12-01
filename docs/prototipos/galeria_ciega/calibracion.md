# Calibración del criterio (§5.3–§5.4)

Generado por `calibrar.mts` con 354 votos (314 con preferencia, 40 «iguales»).

## Coincidencia con el autor

Condiciones obligatorias (letra ≥ 0.5, flechas que tocan su forma, ninguna arista a través de una caja, sin solapes): deciden 23 pares y aciertan en 14.

| Conjunto de medidas (después de las condiciones obligatorias)              | λ    | Margen | Coincidencia, dejando cada par fuera |
| -------------------------------------------------------------------------- | ---- | ------ | ------------------------------------ |
| **todas las medidas**                                                      | 1    | 0      | 59 %                                 |
| las de los motivos del autor (economía, legibilidad, equilibrio, retornos) | 0.03 | 0      | 58 %                                 |
| solo economía                                                              | 0.03 | 0      | 50 %                                 |

**Reglas escalonadas** (condiciones obligatorias y luego los pasos, en orden; si ninguno decide, iguales). Umbrales elegidos con los votos; coincidencia dejando cada par fuera, también al elegir los umbrales:

| Pasos                                                 | Umbrales con todos los votos | Dejando cada par fuera | Con todos |
| ----------------------------------------------------- | ---------------------------- | ---------------------- | --------- |
| más compacto → mejor centrado                         | 0.02, 0.02                   | 51 %                   | 53 %      |
| más compacto → mejor centrado → mejor proporcionado   | 0.3, 0.05, 0.1               | 55 %                   | 56 %      |
| más compacto → mejor proporcionado → mejor centrado   | 0.1, 0.1, 0.02               | 49 %                   | 55 %      |
| más compacto → mejor centrado → salidas más limpias   | 0.02, 0.02, 0                | 51 %                   | 53 %      |
| más compacto → salidas más limpias → mejor centrado   | 0.02, 0, 0.02                | 53 %                   | 53 %      |
| salidas más limpias → más compacto → mejor centrado   | 0, 0.02, 0.02                | 54 %                   | 55 %      |
| **mejor en retícula → más compacto → mejor centrado** | 0.15, 0.02, 0.02             | 55 %                   | 55 %      |
| más compacto → mejor en retícula → mejor centrado     | 0.05, 0.2, 0.02              | 51 %                   | 53 %      |
| aristas más rectas → más compacto → mejor centrado    | 0.3, 0.05, 0.02              | 53 %                   | 55 %      |
| mejor en retícula → aristas más rectas → más compacto | 0.15, 0, 0.02                | 52 %                   | 55 %      |

Regla elegida: mejor en retícula (> 0.15), luego más compacto (> 0.02), luego mejor centrado (> 0.02). Por ronda: ronda 1: 71 % de 49; ronda 2: 72 % de 29; ronda 3: 63 % de 92; ronda 4: 51 % de 92; ronda 5: 38 % de 92. Por tipo de par: smart-alternativa: 80 % de 15; classic-girado: 85 % de 13; classic-smart: 66 % de 47; girado-smart: 67 % de 3; boceto-smart: 63 % de 92; optimizador-smart: 51 % de 92; reglas-smart: 38 % de 92.

Pares omitidos porque sus dos dibujos son iguales (mismas medidas): q07, q09, q15, q28, q30, q31, q34.

| Criterio                                                                                        | Coincidencia |
| ----------------------------------------------------------------------------------------------- | ------------ |
| **Calibrado**, dejando cada par fuera al ajustar (tres opciones: A, B, iguales)                 | **59 %**     |
| Calibrado, solo pares con preferencia, dejando cada par fuera                                   | 67 %         |
| Calibrado, 25 % de pares reservados (89 pares)                                                  | 49 %         |
| Referencia: gana la letra más grande (el piso anterior)                                         | 31 %         |
| Referencia: gana el más bajo                                                                    | 50 %         |
| Referencia: pesos iguales, mejor margen                                                         | 53 %         |
| Referencia: siempre `classic` (solo pares `classic`–`smart`)                                    | 51 %         |
| Referencia: condiciones obligatorias y, si no deciden, `classic` (solo pares `classic`–`smart`) | 51 %         |

## Pesos

Regularización λ = 1 (elegida dejando cada par fuera: 0.03 → 67 %, 0.1 → 67 %, 0.3 → 67 %, 1 → 67 %, 3 → 66 %). Margen para «iguales»: 0 en la escala estandarizada.

Conjunto elegido: todas las medidas.

| Medida            | Usada | Peso (unidades de la medida) | Peso estandarizado |
| ----------------- | ----- | ---------------------------- | ------------------ |
| Legibilidad       | sí    | 0.964                        | 0.26               |
| Economía          | sí    | 1.744                        | 0.48               |
| Proporción        | sí    | -0.329                       | -0.26              |
| Equilibrio        | sí    | 4.081                        | 0.60               |
| Contacto          | sí    | 0.000                        | 0.00               |
| Salidas limpias   | sí    | 2.312                        | 0.32               |
| Retornos          | sí    | 0.248                        | 0.12               |
| Cruces y quiebres | sí    | 0.331                        | 0.20               |
| Cajas iguales     | sí    | 1.558                        | 0.22               |
| Retícula          | sí    | 2.270                        | 0.34               |
| Aristas rectas    | sí    | -0.884                       | -0.21              |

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
| t01 | reglas-smart      | d11                                                               | A                                           | iguales                                                                |
| t03 | reglas-smart      | d69                                                               | actual (classic)                            | A                                                                      |
| t05 | reglas-smart      | d41                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t06 | reglas-smart      | d55                                                               | actual (classic, equal boxes)               | A                                                                      |
| t08 | reglas-smart      | d89                                                               | actual (classic turned LR→TB)               | A                                                                      |
| t09 | reglas-smart      | d90                                                               | actual (classic turned LR→TB)               | A                                                                      |
| t10 | reglas-smart      | d34                                                               | actual (classic, equal boxes)               | A                                                                      |
| t11 | reglas-smart      | d82                                                               | A                                           | actual (layered (ELK TB), turned from LR)                              |
| t13 | reglas-smart      | d71                                                               | A                                           | actual (classic turned TD→LR, equal boxes)                             |
| t15 | reglas-smart      | d63                                                               | actual (bento 1×3)                          | A                                                                      |
| t17 | reglas-smart      | d52                                                               | actual (classic, equal boxes)               | A                                                                      |
| t18 | reglas-smart      | d01                                                               | actual (classic, equal boxes)               | A                                                                      |
| t19 | reglas-smart      | d06                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t23 | reglas-smart      | d32                                                               | A                                           | actual (classic)                                                       |
| t24 | reglas-smart      | d23                                                               | actual (classic, equal boxes)               | A                                                                      |
| t26 | reglas-smart      | d62                                                               | actual (classic turned TD→LR, equal boxes)  | A                                                                      |
| t27 | reglas-smart      | d45                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t29 | reglas-smart      | d44                                                               | A                                           | actual (classic turned LR→TB, equal boxes)                             |
| t34 | reglas-smart      | d51                                                               | iguales                                     | A                                                                      |
| t36 | reglas-smart      | d03                                                               | actual (classic, equal boxes)               | iguales                                                                |
| t38 | reglas-smart      | d26                                                               | A                                           | actual (layered (ELK TB))                                              |
| t39 | reglas-smart      | d05                                                               | actual (classic)                            | A                                                                      |
| t40 | reglas-smart      | d68                                                               | actual (flywheel 4, rectangle, equal boxes) | A                                                                      |
| t43 | reglas-smart      | d65                                                               | actual (classic, equal boxes)               | A                                                                      |
| t45 | reglas-smart      | d24                                                               | A                                           | actual (flywheel 6, equal boxes)                                       |
| t46 | reglas-smart      | d53                                                               | A                                           | actual (classic, equal boxes)                                          |
| t47 | reglas-smart      | d29                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t50 | reglas-smart      | d35                                                               | actual (layered (ELK TB), equal boxes)      | A                                                                      |
| t52 | reglas-smart      | d37                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t53 | reglas-smart      | d74                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t54 | reglas-smart      | d75                                                               | actual (layered (ELK TB), equal boxes)      | A                                                                      |
| t56 | reglas-smart      | d54                                                               | actual (classic turned TD→LR, equal boxes)  | A                                                                      |
| t58 | reglas-smart      | d02                                                               | A                                           | actual (classic, equal boxes)                                          |
| t59 | reglas-smart      | d43                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t60 | reglas-smart      | d40                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t62 | reglas-smart      | d84                                                               | A                                           | iguales                                                                |
| t64 | reglas-smart      | d47                                                               | A                                           | actual (layered (ELK TB), turned from LR, equal boxes)                 |
| t65 | reglas-smart      | d60                                                               | actual (bento 3×1, equal boxes)             | A                                                                      |
| t66 | reglas-smart      | d66                                                               | actual (classic turned TD→LR, equal boxes)  | A                                                                      |
| t68 | reglas-smart      | d31                                                               | actual (classic, equal boxes)               | A                                                                      |
| t69 | reglas-smart      | d25                                                               | A                                           | actual (classic turned TD→LR, equal boxes)                             |
| t70 | reglas-smart      | d46                                                               | actual (classic turned LR→TB)               | A                                                                      |
| t71 | reglas-smart      | d86                                                               | actual (flywheel 4, rectangle, equal boxes) | iguales                                                                |
| t72 | reglas-smart      | d49                                                               | actual (classic, equal boxes)               | A                                                                      |
| t73 | reglas-smart      | d58                                                               | actual (classic, equal boxes)               | A                                                                      |
| t75 | reglas-smart      | d72                                                               | actual (classic)                            | A                                                                      |
| t77 | reglas-smart      | d77                                                               | actual (layered (ELK TB), equal boxes)      | A                                                                      |
| t78 | reglas-smart      | d61                                                               | A                                           | iguales                                                                |
| t79 | reglas-smart      | d87                                                               | actual (classic, equal boxes)               | iguales                                                                |
| t82 | reglas-smart      | d83                                                               | actual (classic turned LR→TB, equal boxes)  | iguales                                                                |
| t86 | reglas-smart      | d85                                                               | actual (flywheel 4, rectangle, equal boxes) | iguales                                                                |
| t87 | reglas-smart      | d12                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t88 | reglas-smart      | d04                                                               | actual (classic, equal boxes)               | A                                                                      |
| t89 | reglas-smart      | d79                                                               | iguales                                     | actual (classic turned TB→LR, equal boxes)                             |
| t90 | reglas-smart      | d28                                                               | actual (classic turned LR→TB, equal boxes)  | A                                                                      |
| t91 | reglas-smart      | d80                                                               | A                                           | actual (classic, equal boxes)                                          |
| t92 | reglas-smart      | d81                                                               | A                                           | actual (classic turned LR→TB)                                          |

## Pares en que el modelo de pesos no coincide

| Par | Tipo              | Diagrama                                                                            | Voto                                                                         | Puntuación |
| --- | ----------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------- |
| p01 | smart-alternativa | 11. TD de comparación de arquitecturas                                              | iguales                                                                      | 0.41       |
| p04 | classic-smart     | 15. Arquitectura general grande                                                     | iguales                                                                      | -0.47      |
| p07 | smart-alternativa | 13. TD corto con explicación                                                        | iguales                                                                      | -0.37      |
| p10 | smart-alternativa | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre…                   | smart                                                                        | 0.12       |
| p12 | classic-smart     | 4. Cadena graph LR de 6 pasos                                                       | iguales                                                                      | -1.11      |
| p13 | classic-smart     | 11. TD de comparación de arquitecturas                                              | classic                                                                      | -0.06      |
| p19 | classic-smart     | 6. Cadena LR de 7 pasos con etiquetas cortas                                        | classic                                                                      | -1.08      |
| p21 | classic-smart     | 9. TD ancho de varias ramas                                                         | smart                                                                        | 3.79       |
| p23 | classic-girado    | E2. Aristas: etiquetas, punteada, gruesa, invisible, retorno y subgrafo             | classicAlt                                                                   | 0.02       |
| p25 | classic-smart     | E1. Formas, classDef y style                                                        | classic                                                                      | 0.81       |
| p28 | classic-smart     | 17. Representación del tablero                                                      | iguales                                                                      | 0.02       |
| p29 | classic-girado    | 5. Cadena RL de 6 pasos                                                             | iguales                                                                      | 1.16       |
| p31 | classic-smart     | 8. TB con subgrafos horizontales                                                    | classic                                                                      | -0.25      |
| p34 | classic-girado    | 9. TD ancho de varias ramas                                                         | classicAlt                                                                   | -2.55      |
| p35 | classic-smart     | 5. Cadena RL de 6 pasos                                                             | classic                                                                      | -1.58      |
| p47 | classic-girado    | 11. TD de comparación de arquitecturas                                              | classicAlt                                                                   | 0.50       |
| p48 | classic-girado    | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre…                   | classicAlt                                                                   | -0.36      |
| q02 | smart-alternativa | mermaid-autofit · 9. TD ancho de varias ramas                                       | iguales                                                                      | 1.80       |
| q04 | girado-smart      | mermaid-autofit · 13. TD corto con explicación                                      | iguales                                                                      | -0.16      |
| q08 | girado-smart      | mermaid-autofit · 11. TD de comparación de arquitecturas                            | classic turned TD→LR                                                         | -0.12      |
| q10 | classic-smart     | casos-reales · diagrama 1                                                           | layered (ELK TB)                                                             | -0.44      |
| q11 | classic-smart     | mermaid-autofit · 15. Arquitectura general grande                                   | iguales                                                                      | 0.06       |
| q12 | classic-smart     | mermaid-autofit · 9. TD ancho de varias ramas                                       | iguales                                                                      | -1.67      |
| q17 | classic-smart     | mermaid-autofit · 2. Cadena LR de 5 pasos con etiquetas medianas                    | iguales                                                                      | -0.03      |
| q18 | classic-smart     | articulo-academico · Discusión                                                      | iguales                                                                      | -0.01      |
| q19 | classic-smart     | casos-reales · diagrama 4                                                           | iguales                                                                      | 0.04       |
| q20 | classic-smart     | mermaid-autofit · 14. TD de cabezas de red                                          | iguales                                                                      | 0.01       |
| q21 | classic-smart     | mermaid-autofit · 7. TD con subgrafos en paralelo                                   | classic turned TD→LR                                                         | -0.02      |
| q27 | classic-smart     | IDEACION_DIAGRAMACION_MERMAID · 3.1 Arquitectura del Motor Reintérprete en 6 Etapas | iguales                                                                      | 0.09       |
| q29 | classic-smart     | mermaid-autofit · 11. TD de comparación de arquitecturas                            | iguales                                                                      | 0.01       |
| q36 | classic-smart     | IDEACION_DIAGRAMACION_MERMAID · 2.3 Ejemplo Comparativo del Efecto del Skill        | layered (ELK TB) for a serpentine diagram (a step with more than one branch) | 0.92       |
| r03 | boceto-smart      | d41                                                                                 | smart actual (classic)                                                       | -1.28      |
| r08 | boceto-smart      | d88                                                                                 | iguales                                                                      | 0.10       |
| r09 | boceto-smart      | d84                                                                                 | smart actual (classic)                                                       | 1.03       |
| r12 | boceto-smart      | d07                                                                                 | iguales                                                                      | 0.47       |
| r13 | boceto-smart      | d70                                                                                 | boceto                                                                       | -0.20      |
| r20 | boceto-smart      | d57                                                                                 | boceto                                                                       | 1.20       |
| r27 | boceto-smart      | d79                                                                                 | boceto                                                                       | 0.68       |
| r28 | boceto-smart      | d80                                                                                 | boceto                                                                       | -0.35      |
| r29 | boceto-smart      | d89                                                                                 | smart actual (classic)                                                       | 1.43       |
| r32 | boceto-smart      | d90                                                                                 | iguales                                                                      | 1.29       |
| r33 | boceto-smart      | d30                                                                                 | boceto                                                                       | -0.28      |
| r34 | boceto-smart      | d03                                                                                 | boceto                                                                       | 0.65       |
| r35 | boceto-smart      | d72                                                                                 | boceto                                                                       | -0.31      |
| r36 | boceto-smart      | d75                                                                                 | smart actual (layered (ELK TB))                                              | -0.60      |
| r37 | boceto-smart      | d04                                                                                 | boceto                                                                       | -2.13      |
| r38 | boceto-smart      | d69                                                                                 | smart actual (classic)                                                       | -1.41      |
| r39 | boceto-smart      | d32                                                                                 | boceto                                                                       | 1.72       |
| r42 | boceto-smart      | d37                                                                                 | boceto                                                                       | -0.62      |
| r43 | boceto-smart      | d01                                                                                 | boceto                                                                       | 1.18       |
| r44 | boceto-smart      | d19                                                                                 | boceto                                                                       | 0.56       |
| r46 | boceto-smart      | d29                                                                                 | boceto                                                                       | 1.17       |
| r49 | boceto-smart      | d18                                                                                 | boceto                                                                       | -0.70      |
| r50 | boceto-smart      | d50                                                                                 | boceto                                                                       | 0.10       |
| r52 | boceto-smart      | d16                                                                                 | boceto                                                                       | -1.77      |
| r53 | boceto-smart      | d92                                                                                 | iguales                                                                      | -0.01      |
| r54 | boceto-smart      | d13                                                                                 | boceto                                                                       | -0.10      |
| r59 | boceto-smart      | d05                                                                                 | boceto                                                                       | 0.10       |
| r64 | boceto-smart      | d87                                                                                 | iguales                                                                      | -0.26      |
| r65 | boceto-smart      | d91                                                                                 | iguales                                                                      | -0.01      |
| r66 | boceto-smart      | d11                                                                                 | smart actual (classic)                                                       | 0.20       |
| r67 | boceto-smart      | d49                                                                                 | boceto                                                                       | -0.84      |
| r68 | boceto-smart      | d22                                                                                 | boceto                                                                       | 0.28       |
| r69 | boceto-smart      | d10                                                                                 | boceto                                                                       | 0.57       |
| r71 | boceto-smart      | d25                                                                                 | boceto                                                                       | -1.93      |
| r72 | boceto-smart      | d83                                                                                 | iguales                                                                      | -0.98      |
| r79 | boceto-smart      | d21                                                                                 | boceto                                                                       | -0.21      |
| r85 | boceto-smart      | d40                                                                                 | iguales                                                                      | 0.48       |
| r86 | boceto-smart      | d14                                                                                 | iguales                                                                      | 2.38       |
| r90 | boceto-smart      | d45                                                                                 | smart actual (classic)                                                       | 1.79       |
| r91 | boceto-smart      | d42                                                                                 | iguales                                                                      | -0.08      |
| s02 | optimizador-smart | d76                                                                                 | B                                                                            | 0.03       |
| s04 | optimizador-smart | d29                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 0.17       |
| s08 | optimizador-smart | d73                                                                                 | actual (layered (ELK TB))                                                    | 0.41       |
| s23 | optimizador-smart | d38                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | -0.46      |
| s26 | optimizador-smart | d24                                                                                 | iguales                                                                      | 0.43       |
| s30 | optimizador-smart | d67                                                                                 | iguales                                                                      | 0.53       |
| s31 | optimizador-smart | d85                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | 0.00       |
| s34 | optimizador-smart | d50                                                                                 | B                                                                            | 0.06       |
| s36 | optimizador-smart | d19                                                                                 | B                                                                            | -0.20      |
| s37 | optimizador-smart | d23                                                                                 | iguales                                                                      | -0.34      |
| s42 | optimizador-smart | d17                                                                                 | B                                                                            | 0.43       |
| s45 | optimizador-smart | d69                                                                                 | B                                                                            | 1.08       |
| s51 | optimizador-smart | d64                                                                                 | B                                                                            | -0.12      |
| s54 | optimizador-smart | d11                                                                                 | iguales                                                                      | 0.03       |
| s55 | optimizador-smart | d75                                                                                 | actual (layered (ELK TB), equal boxes)                                       | -0.55      |
| s56 | optimizador-smart | d51                                                                                 | iguales                                                                      | -0.02      |
| s57 | optimizador-smart | d61                                                                                 | actual (classic turned TD→LR, equal boxes)                                   | 0.02       |
| s61 | optimizador-smart | d18                                                                                 | iguales                                                                      | -0.20      |
| s64 | optimizador-smart | d91                                                                                 | iguales                                                                      | -0.15      |
| s66 | optimizador-smart | d16                                                                                 | iguales                                                                      | -2.51      |
| s69 | optimizador-smart | d86                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | -0.03      |
| s70 | optimizador-smart | d37                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 0.33       |
| s76 | optimizador-smart | d62                                                                                 | iguales                                                                      | -0.02      |
| s81 | optimizador-smart | d53                                                                                 | actual (classic, equal boxes)                                                | -0.20      |
| s82 | optimizador-smart | d77                                                                                 | actual (layered (ELK TB), equal boxes)                                       | -0.56      |
| s84 | optimizador-smart | d01                                                                                 | actual (classic, equal boxes)                                                | 0.25       |
| s89 | optimizador-smart | d68                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | 0.26       |
| t01 | reglas-smart      | d11                                                                                 | A                                                                            | 0.01       |
| t03 | reglas-smart      | d69                                                                                 | actual (classic)                                                             | 0.86       |
| t04 | reglas-smart      | d38                                                                                 | A                                                                            | 0.47       |
| t05 | reglas-smart      | d41                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 0.72       |
| t06 | reglas-smart      | d55                                                                                 | actual (classic, equal boxes)                                                | 0.08       |
| t10 | reglas-smart      | d34                                                                                 | actual (classic, equal boxes)                                                | 0.38       |
| t13 | reglas-smart      | d71                                                                                 | A                                                                            | 0.16       |
| t15 | reglas-smart      | d63                                                                                 | actual (bento 1×3)                                                           | -0.21      |
| t17 | reglas-smart      | d52                                                                                 | actual (classic, equal boxes)                                                | -0.19      |
| t18 | reglas-smart      | d01                                                                                 | actual (classic, equal boxes)                                                | 0.37       |
| t19 | reglas-smart      | d06                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | -0.14      |
| t20 | reglas-smart      | d70                                                                                 | A                                                                            | -0.70      |
| t21 | reglas-smart      | d92                                                                                 | iguales                                                                      | 0.26       |
| t23 | reglas-smart      | d32                                                                                 | A                                                                            | 1.38       |
| t24 | reglas-smart      | d23                                                                                 | actual (classic, equal boxes)                                                | 0.47       |
| t25 | reglas-smart      | d88                                                                                 | iguales                                                                      | 0.10       |
| t26 | reglas-smart      | d62                                                                                 | actual (classic turned TD→LR, equal boxes)                                   | -0.30      |
| t29 | reglas-smart      | d44                                                                                 | A                                                                            | 1.54       |
| t30 | reglas-smart      | d91                                                                                 | iguales                                                                      | -0.15      |
| t33 | reglas-smart      | d30                                                                                 | A                                                                            | 1.57       |
| t34 | reglas-smart      | d51                                                                                 | iguales                                                                      | -1.24      |
| t35 | reglas-smart      | d07                                                                                 | actual (classic turned TD→LR)                                                | 0.01       |
| t37 | reglas-smart      | d17                                                                                 | A                                                                            | 0.86       |
| t40 | reglas-smart      | d68                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | 0.26       |
| t42 | reglas-smart      | d20                                                                                 | actual (classic, equal boxes)                                                | 0.02       |
| t45 | reglas-smart      | d24                                                                                 | A                                                                            | 1.21       |
| t46 | reglas-smart      | d53                                                                                 | A                                                                            | -0.06      |
| t50 | reglas-smart      | d35                                                                                 | actual (layered (ELK TB), equal boxes)                                       | -0.26      |
| t53 | reglas-smart      | d74                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 1.42       |
| t54 | reglas-smart      | d75                                                                                 | actual (layered (ELK TB), equal boxes)                                       | 0.45       |
| t58 | reglas-smart      | d02                                                                                 | A                                                                            | 0.49       |
| t59 | reglas-smart      | d43                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 0.15       |
| t60 | reglas-smart      | d40                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | -0.98      |
| t62 | reglas-smart      | d84                                                                                 | A                                                                            | -0.08      |
| t64 | reglas-smart      | d47                                                                                 | A                                                                            | -3.09      |
| t65 | reglas-smart      | d60                                                                                 | actual (bento 3×1, equal boxes)                                              | -0.19      |
| t68 | reglas-smart      | d31                                                                                 | actual (classic, equal boxes)                                                | 1.21       |
| t69 | reglas-smart      | d25                                                                                 | A                                                                            | -1.26      |
| t71 | reglas-smart      | d86                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | 0.03       |
| t73 | reglas-smart      | d58                                                                                 | actual (classic, equal boxes)                                                | 0.02       |
| t77 | reglas-smart      | d77                                                                                 | actual (layered (ELK TB), equal boxes)                                       | -0.46      |
| t78 | reglas-smart      | d61                                                                                 | A                                                                            | -0.01      |
| t86 | reglas-smart      | d85                                                                                 | actual (flywheel 4, rectangle, equal boxes)                                  | -0.00      |
| t89 | reglas-smart      | d79                                                                                 | iguales                                                                      | 0.59       |
| t90 | reglas-smart      | d28                                                                                 | actual (classic turned LR→TB, equal boxes)                                   | 0.39       |
| t91 | reglas-smart      | d80                                                                                 | A                                                                            | -0.32      |
