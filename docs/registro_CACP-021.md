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

**Resultado: APROBADA.** Capturas: `tests/resultados/02` a `06`. Registro de eventos: `tests/resultados/registro_eventos.json`.

## CA/CP-024: un fragmento por nivel y lámina reconstruida

| Paso | Resultado esperado | Resultado obtenido |
| --- | --- | --- |
| Resolver los niveles 1, 2 y 3 | Un fragmento por acertijo resuelto, guardado en el progreso | Correcto: fragmentos 1, 2 y 3 registrados |
| Pantalla final | Los tres fragmentos reconstruyen la misma lámina, sin acertijo adicional ni puntos extra | Correcto: total 290 de 300 (90 + 100 + 100) |
| Aviso | La lámina se identifica como recreación ficticia | Correcto |

**Resultado: APROBADA.** Capturas: `tests/resultados/08` y `09`.

## Ejecución manual del equipo

### Intento 1 · 28 de noviembre de 2026, 22:00 h · no válido para CA/CP-021

Ejecutó: Edgar Iván Jiménez Martínez, en Windows 11 con Google Chrome. Al revisar el registro de eventos, el cliente observó (FUE-013) que en esa partida se pidió una **segunda pista** después de recargar, por lo que el nivel 1 terminó con **80 puntos**, no con 90. Además, el total de 290 de 300 provino de **otra partida** (100, 100 y 90). La versión anterior de este documento reportó por error 90 puntos. El intento sí confirmó que la primera pista se conserva al recargar, y sirvió para comprobar CA/CP-024, que el cliente dio por cerrada.

### Intento 2 · repetición en una sola partida (versión del juego 0.1.1, contenido 1.0)

Antes de empezar: «Registro de prueba» → «Borrar registro». Después: Nueva partida → una pista en el nivel 1 → recargar (F5) → Continuar → resolver el nivel 1 **sin pedir otra pista** → «Descargar registro».

| Campo | Valor |
| --- | --- |
| Fecha y hora | |
| Quién la ejecutó | |
| Equipo y navegador | |
| Versión del juego | 0.1.1 · contenido 1.0 |
| Pistas usadas en el nivel 1 | |
| Puntos del nivel 1 | |
| Resultado | ☐ Aprobada ☐ Falló (paso y resultado obtenido): |
| Video | |
