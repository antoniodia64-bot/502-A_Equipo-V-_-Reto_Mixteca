# Registro de prueba CA/CP-021 y CA/CP-024

**Proyecto:** Reto Mixteca · Equipo V (502-A)
**Requisitos:** RN-008, DAT-001, CAM-014 (CA/CP-021); RN-009, CAM-015, CAM-016 (CA/CP-024)
**Pedido por el cliente:** FUE-012 y mensaje del 26 de noviembre de 2026

## CA/CP-021: pista, recarga y terminar el mismo nivel

| Paso | Acción | Resultado esperado | Resultado obtenido (prueba automática, 28/11/2026) |
| --- | --- | --- | --- |
| 1 | Nueva partida; en el nivel 1 pedir una pista | Pistas usadas: 1; el contador se guarda al momento | Correcto: progreso guardado `enCurso = {nivel: n1, pistasVistas: [0]}` |
| 2 | Volver a ver la misma pista | No descuenta otra vez (RN-006) | Correcto: sigue en 1 pista |
| 3 | Recargar la página y pulsar «Continuar» | El nivel 1 empieza desde su inicio, sin piezas; el contador conserva 1 pista | Correcto: piezas 0/4 y encabezado «Pistas usadas: 1 (90 pts posibles)» |
| 4 | Recoger las 4 escenas y resolver el acertijo sin pedir otra pista | Nivel 1: 90 puntos; fragmento 1 obtenido y guardado | Correcto: 90 puntos, 1 pista, fragmento guardado |
| 5 | Terminar el recorrido | Sin logro (d) «recorrido sin pistas» | Correcto: logros a, b y c; (d) no obtenido |

**Resultado de la prueba automática: APROBADA.** Capturas: `tests/resultados/02` a `06`. La ejecución manual válida es el intento 3 (abajo); el intento 2 fue no válido y se conserva como antecedente. Registro de eventos: `tests/resultados/registro_eventos.json`.

## CA/CP-024: un fragmento por nivel y lámina reconstruida

| Paso | Resultado esperado | Resultado obtenido |
| --- | --- | --- |
| Resolver los niveles 1, 2 y 3 | Un fragmento por acertijo resuelto, guardado en el progreso | Correcto: fragmentos 1, 2 y 3 registrados |
| Pantalla final | Los tres fragmentos reconstruyen la misma lámina, sin acertijo adicional ni puntos extra | Correcto: total 290 de 300 (90 + 100 + 100) |
| Aviso | La lámina se identifica como recreación ficticia | Correcto |

**Resultado: APROBADA.** Capturas: `tests/resultados/08` y `09`.

## Ejecución manual del equipo

### Intento 1 · 28 de noviembre de 2026, 22:00 h · no válido para CA/CP-021

Ejecutó: Edgar Iván Jiménez Martínez, en Windows 11 con Google Chrome. Al revisar el registro de eventos, el cliente observó (FUE-014) que en esa partida se pidió una **segunda pista** después de recargar, por lo que el nivel 1 terminó con **80 puntos**, no con 90. Además, el total de 290 de 300 provino de **otra partida** (100, 100 y 90). La versión anterior de este documento reportó por error 90 puntos. El intento sí confirmó que la primera pista se conserva al recargar, y sirvió para comprobar CA/CP-024, que el cliente dio por cerrada.

### Intento 2 · 29 de noviembre de 2026, 17:30 h · no válido para CA/CP-021

Ejecutó: Edgar Iván Jiménez Martínez, con la versión 0.1.1 (contenido 1.0). Se usó una pista en el nivel 1 y el nivel se cerró con 90 puntos, por lo que el cliente dio por comprobado el descuento de diez puntos. Sin embargo, el registro de eventos muestra el cierre del nivel 1 a las 17:28:12 y la primera recarga a las 17:28:26, cuando el avance ya apuntaba al nivel 2. La recarga no ocurrió antes de resolver el nivel, como exige la prueba. La versión anterior de este documento describió el orden de forma incorrecta (observación del cliente, FUE-015).

### Intento 3 · 29 de noviembre de 2026, 21:55 h · secuencia completa en una sola partida

Orden exigido por el cliente (FUE-015), que el registro de eventos debe mostrar antes de `nivel_resuelto`: `pista_solicitada` (n1) → `carga_pagina` → `continuar` (n1, pistas conservadas: 1) → `nivel_resuelto` (n1: 90 puntos, 1 pista).

| Hora (registro) | Evento | Detalle |
| --- | --- | --- |
| 21:55:51 | partida_nueva | juego 0.1.1 · contenido 1.0 (coincide con la creación del progreso guardado) |
| 21:55:58 | pista_solicitada | n1: pista 1, −10; pistas usadas 1; puntaje posible 90; guardado |
| 21:56:04 | carga_pagina | Recarga antes de resolver: nivel 1 en curso, 1 pista usada |
| 21:56:08 | continuar | n1 desde su inicio; pistas conservadas: 1 |
| 21:56:14 a 21:56:20 | pieza_recogida | Las 4 escenas del nivel 1 |
| 21:56:36 | nivel_resuelto | n1: 90 puntos (1 pista) |

El registro muestra un `partida_nueva` previo, a las 21:54:56, sin ningún otro evento: se reinició la partida antes de empezar la prueba. La prueba corresponde a la partida de las 21:55:51.

| Campo | Valor |
| --- | --- |
| Fecha y hora | 29 de noviembre de 2026, 21:55 h |
| Quién la ejecutó | Edgar Iván Jiménez Martínez |
| Equipo y navegador | Computadora con Windows 11; navegador Google Chrome |
| Versión del juego | 0.1.1 · contenido 1.0 (visible en pantalla y registrada en el TXT) |
| Orden verificado en el registro | Correcto: pista → recarga → continuar con 1 pista → nivel resuelto |
| Pistas usadas en el nivel 1 | 1 |
| Puntos del nivel 1 | 90 puntos (100 − 10) |
| Resultado del equipo | ☑ Aprobada en la ejecución del equipo |
| Evidencia | Clip corto del intento 3 y su TXT, enviados al cliente por Slack |

**Estado de CA/CP-021: aceptada por el cliente en FUE-016** (intento 3, juego 0.1.1 · contenido 1.0). CA/CP-024: aceptada por el cliente.
