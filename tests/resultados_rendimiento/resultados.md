# Rendimiento · REN-001 y REN-002 (CA/CP-022 y CA/CP-023)

Medición del 2026-12-08 00:19 sobre el juego publicado: https://antoniodia64-bot.github.io/502-A_Equipo-V-_-Reto_Mixteca/

## Entorno de prueba (PEN-012)

Los resultados valen para este entorno y no se generalizan a otros equipos.

| Elemento | Valor |
| --- | --- |
| Sistema operativo | Microsoft Windows 11 Pro 26H2 (compilación 26300.9974, 64 bits) |
| Equipo | LENOVO 20XXS1PE00 |
| Procesador | 11th Gen Intel(R) Core(TM) i7-1185G7 @ 3.00GHz (4 núcleos, 8 hilos) |
| Memoria RAM | 31.7 GB |
| Navegador | Google Chrome 158.0.8127.108 (channel="chrome", ventana visible, perfil temporal) |
| Adaptador de red | Intel(R) Wi-Fi 6 AX201 160MHz, enlace 65 Mbps |
| Conexión | Wi-Fi de casa |
| Alimentación | conectado a corriente (batería 72%) |
| Plan de energía de Windows | Equilibrado |
| Python (Playwright) | 3.14.7 |

Cada ejecución usa un perfil de Chrome nuevo y la caché desactivada (Network.setCacheDisabled).

## REN-001 · Carga inicial (CA/CP-022)

Meta: cada carga inicial ≤ 10 s, desde que inicia la navegación hasta que la pantalla de inicio está lista para usarse.

| Carga | Tiempo hasta pantalla lista | HTML recibido | DOM listo | Archivos descargados de la red | Meta | Cumple |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **0.32 s** | 0.10 s | 0.32 s | 7 de 7 (29 KB) | ≤ 10 s | Sí |
| 2 | **0.26 s** | 0.08 s | 0.26 s | 7 de 7 (29 KB) | ≤ 10 s | Sí |
| 3 | **0.23 s** | 0.10 s | 0.23 s | 7 de 7 (29 KB) | ≤ 10 s | Sí |
| 4 | **0.27 s** | 0.09 s | 0.27 s | 7 de 7 (29 KB) | ≤ 10 s | Sí |
| 5 | **0.24 s** | 0.10 s | 0.24 s | 7 de 7 (29 KB) | ≤ 10 s | Sí |

**Resultado REN-001: cumple.** Máximo 0.32 s; mínimo 0.23 s; promedio 0.26 s.

## REN-002 · Interacciones del nivel 1 (CA/CP-023)

Meta: cada interacción medida ≤ 1 s, desde la acción del jugador hasta que la pantalla muestra el resultado.

| Ejecución | Interacciones medidas | Máximo | Interacción del máximo | Nivel 1 completado | Meta | Cumple |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 29 | **528 ms** | comprobar: clic en «Comprobar» con orden correcto → aviso de nivel completado (incluye la pausa de 500 ms del juego) | Sí | ≤ 1 s | Sí |
| 2 | 29 | **528 ms** | comprobar: clic en «Comprobar» con orden correcto → aviso de nivel completado (incluye la pausa de 500 ms del juego) | Sí | ≤ 1 s | Sí |
| 3 | 29 | **544 ms** | comprobar: clic en «Comprobar» con orden correcto → aviso de nivel completado (incluye la pausa de 500 ms del juego) | Sí | ≤ 1 s | Sí |
| 4 | 29 | **546 ms** | comprobar: clic en «Comprobar» con orden correcto → aviso de nivel completado (incluye la pausa de 500 ms del juego) | Sí | ≤ 1 s | Sí |
| 5 | 29 | **543 ms** | comprobar: clic en «Comprobar» con orden correcto → aviso de nivel completado (incluye la pausa de 500 ms del juego) | Sí | ≤ 1 s | Sí |

**Resultado REN-002: cumple.**

### Máximo por tipo de interacción (ms)

| Interacción | Ejec. 1 | Ejec. 2 | Ejec. 3 | Ejec. 4 | Ejec. 5 |
| --- | --- | --- | --- | --- | --- |
| iniciar nivel | 24 | 30 | 28 | 28 | 27 |
| moverse | 34 | 33 | 24 | 25 | 27 |
| recoger pieza | 33 | 28 | 30 | 32 | 30 |
| abrir acertijo | 29 | 30 | 69 | 25 | 31 |
| pedir pista | 28 | 29 | 27 | 29 | 28 |
| colocar pieza | 34 | 33 | 32 | 31 | 30 |
| comprobar | 528 | 528 | 544 | 546 | 543 |

Todos los valores de cada interacción están en `datos.json`.

## Cómo se mide

- **Reloj:** `performance.now()` del navegador, en milisegundos. No incluye el tiempo de comunicación entre Playwright y Chrome.
- **REN-001:** el inicio es el comienzo de la navegación (origen de Navigation Timing). El fin es el primer cuadro en que la pantalla de inicio está lista para usarse: pantalla de inicio activa, botón «Nueva partida» visible y habilitado, versión escrita en pantalla (último paso de la inicialización del juego) y `window.RetoMixteca` disponible.
- **REN-002:** el inicio es la marca de tiempo del primer evento real de la acción (`keydown` o `mousedown`), capturado antes de que el juego lo procese. El fin es cuando el resultado ya se pintó: se revisa en cada cuadro si apareció el resultado esperado y, cuando aparece, se espera al siguiente cuadro (`requestAnimationFrame` + `setTimeout 0`). En los clics se mide desde `mousedown`, antes del `click` al que responde el juego, así que el tiempo nunca es menor que el real.
- **Sin caché:** perfil nuevo en cada ejecución y caché desactivada; la columna «Archivos descargados de la red» lo comprueba con Resource Timing.
- **Acciones reales:** teclas y clics de Playwright. `RetoMixteca.prueba.irA` solo coloca al aprendiz junto a un objeto antes de medir.
