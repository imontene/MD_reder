# Calibración del criterio (§5.3–§5.4)

Generado por `calibrar.mts` con 78 votos (62 con preferencia, 16 «iguales»).

## Coincidencia con el autor

Condiciones obligatorias (letra ≥ 0.5, flechas que tocan su forma, ninguna arista a través de una caja, sin solapes): deciden 6 pares y aciertan en 6.

| Conjunto de medidas (después de las condiciones obligatorias)                  | λ    | Margen | Coincidencia, dejando cada par fuera |
| ------------------------------------------------------------------------------ | ---- | ------ | ------------------------------------ |
| todas las medidas                                                              | 0.03 | 0.1    | 64 %                                 |
| **las de los motivos del autor (economía, legibilidad, equilibrio, retornos)** | 0.03 | 0.2    | 67 %                                 |
| solo economía                                                                  | 0.03 | 0.2    | 67 %                                 |

**Reglas escalonadas** (condiciones obligatorias y luego los pasos, en orden; si ninguno decide, iguales). Umbrales elegidos con los votos; coincidencia dejando cada par fuera, también al elegir los umbrales:

| Pasos                                               | Umbrales con todos los votos | Dejando cada par fuera | Con todos |
| --------------------------------------------------- | ---------------------------- | ---------------------- | --------- |
| **más compacto → mejor centrado**                   | 0.02, 0.02                   | 72 %                   | 72 %      |
| más compacto → mejor centrado → mejor proporcionado | 0.05, 0.02, 0.1              | 69 %                   | 73 %      |
| más compacto → mejor proporcionado → mejor centrado | 0.02, 0.3, 0.02              | 71 %                   | 72 %      |
| más compacto → mejor centrado → salidas más limpias | 0.02, 0.02, 0                | 72 %                   | 72 %      |
| más compacto → salidas más limpias → mejor centrado | 0.02, 0, 0.02                | 72 %                   | 72 %      |
| salidas más limpias → más compacto → mejor centrado | 0, 0.02, 0.02                | 72 %                   | 72 %      |

Regla elegida: más compacto (> 0.02), luego mejor centrado (> 0.02). Por ronda: ronda 1: 71 % de 49; ronda 2: 72 % de 29. Por tipo de par: smart-alternativa: 80 % de 15; classic-girado: 77 % de 13; classic-smart: 68 % de 47; girado-smart: 67 % de 3.

Pares omitidos porque sus dos dibujos son iguales (mismas medidas): q07, q09, q15, q28, q30, q31, q34.

| Criterio                                                                                        | Coincidencia |
| ----------------------------------------------------------------------------------------------- | ------------ |
| **Calibrado**, dejando cada par fuera al ajustar (tres opciones: A, B, iguales)                 | **67 %**     |
| Calibrado, solo pares con preferencia, dejando cada par fuera                                   | 73 %         |
| Calibrado, 25 % de pares reservados (20 pares)                                                  | 75 %         |
| Referencia: gana la letra más grande (el piso anterior)                                         | 22 %         |
| Referencia: gana el más bajo                                                                    | 56 %         |
| Referencia: pesos iguales, mejor margen                                                         | 41 %         |
| Referencia: siempre `classic` (solo pares `classic`–`smart`)                                    | 51 %         |
| Referencia: condiciones obligatorias y, si no deciden, `classic` (solo pares `classic`–`smart`) | 51 %         |

## Pesos

Regularización λ = 0.03 (elegida dejando cada par fuera: 0.03 → 73 %, 0.1 → 73 %, 0.3 → 73 %, 1 → 73 %, 3 → 73 %). Margen para «iguales»: 0.2 en la escala estandarizada.

Conjunto elegido: las de los motivos del autor (economía, legibilidad, equilibrio, retornos).

| Medida            | Usada | Peso (unidades de la medida) | Peso estandarizado |
| ----------------- | ----- | ---------------------------- | ------------------ |
| Legibilidad       | sí    | -2.671                       | -0.82              |
| Economía          | sí    | 3.863                        | 1.17               |
| Proporción        | no    | —                            | —                  |
| Equilibrio        | sí    | 1.265                        | 0.21               |
| Contacto          | no    | —                            | —                  |
| Salidas limpias   | no    | —                            | —                  |
| Retornos          | sí    | -0.604                       | -0.47              |
| Cruces y quiebres | no    | —                            | —                  |

No se quitó ninguna medida.

## Pares en que la regla escalonada no coincide

| Par | Tipo              | Diagrama                                                          | Voto                 | Regla                |
| --- | ----------------- | ----------------------------------------------------------------- | -------------------- | -------------------- |
| p04 | classic-smart     | 15. Arquitectura general grande                                   | iguales              | classic              |
| p07 | smart-alternativa | 13. TD corto con explicación                                      | iguales              | smart                |
| p10 | smart-alternativa | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre… | smart                | smartAlt             |
| p12 | classic-smart     | 4. Cadena graph LR de 6 pasos                                     | iguales              | smart                |
| p13 | classic-smart     | 11. TD de comparación de arquitecturas                            | classic              | iguales              |
| p19 | classic-smart     | 6. Cadena LR de 7 pasos con etiquetas cortas                      | classic              | smart                |
| p20 | classic-smart     | E3. Caso 8 con look handDrawn                                     | classic              | smart                |
| p25 | classic-smart     | E1. Formas, classDef y style                                      | classic              | smart                |
| p29 | classic-girado    | 5. Cadena RL de 6 pasos                                           | iguales              | classicAlt           |
| p31 | classic-smart     | 8. TB con subgrafos horizontales                                  | classic              | smart                |
| p32 | classic-girado    | 14. TD de cabezas de red                                          | classicAlt           | classic              |
| p35 | classic-smart     | 5. Cadena RL de 6 pasos                                           | classic              | smart                |
| p45 | classic-smart     | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre… | classic              | smart                |
| p47 | classic-girado    | 11. TD de comparación de arquitecturas                            | classicAlt           | classic              |
| q02 | smart-alternativa | mermaid-autofit · 9. TD ancho de varias ramas                     | iguales              | hub 3+3              |
| q04 | girado-smart      | mermaid-autofit · 13. TD corto con explicación                    | iguales              | classic turned TD→LR |
| q06 | classic-smart     | mermaid · Flujo                                                   | classic turned LR→TB | iguales              |
| q12 | classic-smart     | mermaid-autofit · 9. TD ancho de varias ramas                     | iguales              | hub 3+3              |
| q13 | classic-smart     | ejemplo · Diagramas                                               | classic turned LR→TB | iguales              |
| q16 | classic-smart     | mermaid-autofit · 8. TB con subgrafos horizontales                | classic              | bento 2×1            |
| q21 | classic-smart     | mermaid-autofit · 7. TD con subgrafos en paralelo                 | classic turned TD→LR | iguales              |
| q26 | classic-smart     | mermaid-autofit · 17. Representación del tablero                  | classic              | iguales              |

## Pares en que el modelo de pesos no coincide

| Par | Tipo              | Diagrama                                                                            | Voto                             | Puntuación |
| --- | ----------------- | ----------------------------------------------------------------------------------- | -------------------------------- | ---------- |
| p07 | smart-alternativa | 13. TD corto con explicación                                                        | iguales                          | -0.43      |
| p09 | smart-alternativa | 16. Flujo de datos con etiquetas de código                                          | smart                            | 0.19       |
| p10 | smart-alternativa | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre…                   | smart                            | 2.62       |
| p12 | classic-smart     | 4. Cadena graph LR de 6 pasos                                                       | iguales                          | -1.07      |
| p13 | classic-smart     | 11. TD de comparación de arquitecturas                                              | classic                          | -0.00      |
| p19 | classic-smart     | 6. Cadena LR de 7 pasos con etiquetas cortas                                        | classic                          | -2.31      |
| p20 | classic-smart     | E3. Caso 8 con look handDrawn                                                       | classic                          | 0.40       |
| p21 | classic-smart     | 9. TD ancho de varias ramas                                                         | smart                            | 3.29       |
| p25 | classic-smart     | E1. Formas, classDef y style                                                        | classic                          | 2.11       |
| p29 | classic-girado    | 5. Cadena RL de 6 pasos                                                             | iguales                          | 3.25       |
| p31 | classic-smart     | 8. TB con subgrafos horizontales                                                    | classic                          | -0.50      |
| p32 | classic-girado    | 14. TD de cabezas de red                                                            | classicAlt                       | 0.09       |
| p35 | classic-smart     | 5. Cadena RL de 6 pasos                                                             | classic                          | -1.72      |
| p45 | classic-smart     | R5. Defecto: la red no absorbe la mejora que la busqueda le ofre…                   | classic                          | -0.03      |
| p47 | classic-girado    | 11. TD de comparación de arquitecturas                                              | classicAlt                       | 0.09       |
| q02 | smart-alternativa | mermaid-autofit · 9. TD ancho de varias ramas                                       | iguales                          | -1.27      |
| q04 | girado-smart      | mermaid-autofit · 13. TD corto con explicación                                      | iguales                          | -1.52      |
| q05 | classic-smart     | mermaid-autofit · 3. Cadena LR con decisión                                         | classic turned LR→TB             | 0.11       |
| q06 | classic-smart     | mermaid · Flujo                                                                     | classic turned LR→TB             | -0.01      |
| q12 | classic-smart     | mermaid-autofit · 9. TD ancho de varias ramas                                       | iguales                          | 1.51       |
| q13 | classic-smart     | ejemplo · Diagramas                                                                 | classic turned LR→TB             | 0.02       |
| q16 | classic-smart     | mermaid-autofit · 8. TB con subgrafos horizontales                                  | classic                          | 0.44       |
| q21 | classic-smart     | mermaid-autofit · 7. TD con subgrafos en paralelo                                   | classic turned TD→LR             | -0.05      |
| q26 | classic-smart     | mermaid-autofit · 17. Representación del tablero                                    | classic                          | -0.46      |
| q27 | classic-smart     | IDEACION_DIAGRAMACION_MERMAID · 3.1 Arquitectura del Motor Reintérprete en 6 Etapas | iguales                          | -0.24      |
| q35 | classic-smart     | casos-reales · diagrama 5                                                           | layered (ELK LR), turned from TB | 0.07       |
