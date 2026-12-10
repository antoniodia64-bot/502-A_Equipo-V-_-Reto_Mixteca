# Reto Mixteca · La lámina perdida — guía para Claude Code

Proyecto escolar del Equipo V (502-A, Ingeniería de Software, UTM). Docente: Dr. Mario Alberto Moreno Rocha.
Líder: José Antonio Díaz Jiménez. Integrantes: Isaac Herrera Hernández, Maybelin Quiroz Martínez, Edgar Iván Jiménez Martínez.
Cliente simulado: **Diego Fuentes, productor** (lo opera el docente por Slack). Sus mensajes se identifican como FUE-xxx.

Responde siempre en español.

## Qué es

Videojuego web 2D, un jugador, en español, para computadora con teclado y ratón. Público: jóvenes de 15 a 18 años.
Tres niveles consecutivos: n1 Apoala, n2 Tilantongo, n3 Yanhuitlán. En cada uno el jugador explora, recoge piezas
y resuelve un acertijo para obtener un fragmento de una misma lámina. La pantalla final reúne los 3 fragmentos y
reconstruye la lámina (recreación ficticia, se avisa en pantalla).

Versión actual: **juego 0.4.0 · contenido 1.1** (CAM-019; será la versión entregada). La 0.3.1 tiene la etiqueta `v0.3.1`. Publicado en GitHub Pages:
https://antoniodia64-bot.github.io/502-A_Equipo-V-_-Reto_Mixteca/

## Decisión técnica (CAM-017, aprobada por el cliente en FUE-017)

- **JavaScript sin bibliotecas.** No usar Phaser, frameworks ni dependencias npm en el juego.
- El juego debe abrirse con doble clic en `index.html` y funcionar en GitHub Pages, sin instalación ni servidor.
- La aprobación cubre solo la tecnología: funciones, reglas y criterios de aceptación **no cambian**.

## Estructura

| Archivo | Responsabilidad |
|---|---|
| `index.html`, `css/estilo.css` | Pantallas e interfaz (estilo códice: colores planos, contornos negros, grecas; fondo café oscuro). El editor reutiliza el CSS y pone su propio fondo crema |
| `js/mapa.js` | Geometría pura (objeto `Mapa`): zona caminable (horizonte `HORIZONTE`, marco `AREA`, río, puentes, obstáculos sólidos), `INICIO` (70, 230), caminos (árbol mínimo con tramos recto/L/Z; puente donde cruzan el río). `Mapa.de(nivel)` → `{obstaculos, rios, caminos, puentes, invasion(x,y), libre(x,y)}`, en caché. La usan `juego.js` (colisión) y `dibujo.js` |
| `js/dibujo.js` | Dibujo estilo códice solo con canvas (objeto `Dibujo`): fondo por nivel (cielo, cerros-glifo, caminos, ambiente; se pinta una vez por tamaño y se guarda en caché), estelas, altar, piezas, aprendiz animado en 4 direcciones, globo «E», miniaturas, iconos y lámina final. El tono de n3 (ocre) se define aquí, no en `contenido.js` |
| `js/contenido.js` | Archivo de contenido con versión `mayor.menor`: niveles, piezas, acertijos (con `dificultad` baja/media/alta, solo informativa), 3 pistas por acertijo, `recursos` por nivel, fragmentos, tipo de contenido (hecho / adaptación / ficción) |
| `js/reglas.js` | Reglas puras, sin navegador (objeto `Reglas`): puntaje, pistas, logros, total, evaluar respuesta, compatibilidad de versión |
| `js/validacion.js` | Validación pura del contenido (objeto `Validacion`): RN-004, ERR-005, ERR-006 y versión siguiente (SRS 3.9). La usan el editor y las pruebas |
| `js/guardado.js` | `localStorage` (`retoMixteca.progreso`) y registro de eventos (`retoMixteca.registro`, máx. 500) |
| `js/juego.js` | Exploración, acertijos, pistas, fin de nivel, final, registro de prueba descargable. `VERSION_JUEGO` está aquí |
| `editor/` | Editor de contenido (RF-009): `index.html` y `editor.js`. Herramienta **interna**, sin enlace desde el juego; `_config.yml` la excluye de GitHub Pages. API de prueba: `window.EditorMixteca`. Guarda la última versión válida en `localStorage` (`retoMixteca.editor`, E5) |
| `herramientas/preparar_demo.ps1` | E4: valida un `contenido.js` exportado (Node + `validacion.js`) y crea una copia del juego con él (por defecto `Escritorio\demo_reto_mixteca`); `-Abrir` la abre en incógnito. No toca el repositorio |
| `_config.yml` | GitHub Pages (Jekyll): `exclude: [editor]` |
| `tests/reglas.test.js` | Pruebas unitarias de reglas (Node) |
| `tests/validacion.test.js` | Pruebas unitarias de la validación del contenido (Node) |
| `tests/e2e.py` | Pruebas de extremo a extremo del juego con Playwright (levanta su propio servidor y abre Chromium) |
| `tests/editor_e2e.py` | Pruebas de aceptación del editor con Playwright: CA/CP-009, 010, 011, 020 y E5 (recuperar la versión guardada) |
| `tests/resultados/` | Capturas y resultados de la última ejecución de `e2e.py` |
| `tests/resultados_editor/` | Capturas, contenido exportado y resultados de la última ejecución de `editor_e2e.py` |
| `tests/rendimiento.py` | Medición de REN-001 y REN-002 (CA/CP-022 y 023) con Google Chrome sobre el juego publicado en GitHub Pages |
| `tests/resultados_rendimiento/` | Entorno (PEN-012), tablas meta/medido/cumple (`resultados.md`) y todos los valores (`datos.json`) |
| `docs/` | Registro de la prueba CA/CP-021 aceptada por el cliente. **No modificar** |
| `docs/entregas/` | PDF de las tres entregas (`502_A_5_01_Segundo_parcial.pdf`, `502_A_5_02_Construir_y_validar.pdf`, `502_A_5_03_Entregar_y_demostrar.pdf`), enlazados en la sección «Entregas» del README |

API de prueba expuesta: `window.RetoMixteca = { version, estado(), prueba: { posicion(), irA(destino) } }`.

## Reglas del juego (no cambiarlas)

- **RN-001** Puntaje por acertijo = `max(0, 100 − 10 × pistas usadas)`. Máximo 3 pistas por acertijo.
- **RN-006** Volver a ver una pista ya pedida no descuenta otra vez.
- **RN-008** Los puntos de un nivel se otorgan una sola vez (recargar y repetir no duplica).
- **RN-009** La reconstrucción final no es un acertijo ni da puntos. Total máximo: 300.
- **CAM-014** El contador de pistas del nivel en curso se guarda al pedir cada pista, para que recargar no anule el descuento.
- **Guardado (RF-008):** al completar un nivel. «Continuar» abre el siguiente nivel no completado **desde su inicio**
  (no se guardan posición ni piezas dentro del nivel). «Nueva partida» pide confirmación si hay avance (ERR-007).
- **Compatibilidad (ERR-008):** si cambia la versión **mayor** del contenido, se avisa y no se borra nada sin confirmar.
- **Logros (RF-006):** (a)(b)(c) por completar cada nivel; (d) si los tres se completan sin pistas.

## Pruebas

```
node tests/reglas.test.js       # 12 pruebas de reglas
node tests/validacion.test.js   # 24 pruebas de validación del contenido
python tests/e2e.py             # 27 pruebas del juego en navegador
python tests/editor_e2e.py      # 5 pruebas de aceptación del editor en navegador
```

- Antes de dar por terminado cualquier cambio, ejecuta **las cuatro** y muestra el resultado. Todas deben pasar.
- `e2e.py` borra y reescribe `tests/resultados/`; `editor_e2e.py` hace lo mismo con `tests/resultados_editor/`.
  No hagas commit de esos archivos sin que el equipo lo pida.
- Si un cambio requiere modificar una prueba existente, explica por qué antes de hacerlo.

Medición de rendimiento (no es una de las cuatro suites; se ejecuta sobre la versión **publicada**, así que primero hay que
hacer push y esperar a que GitHub Pages muestre la versión nueva):

```
python tests/rendimiento.py --conexion "Wi-Fi de casa"   # 5 cargas (REN-001) y 5 ejecuciones del nivel 1 (REN-002)
```

- Requiere Google Chrome instalado (`channel="chrome"`); abre ventanas de Chrome mientras mide. Equipo conectado a corriente.
- Registra el entorno automáticamente; lo que no se puede obtener del equipo (conexión) se pasa con `--conexion` o se pregunta.
- Reescribe `tests/resultados_rendimiento/`. Termina con código 0 solo si se cumplen las dos metas.

## Hecho en el incremento 2 (juego 0.2.0 · contenido 1.1)

- **RF-009 · Editor de contenido** en `editor/`, por formularios: enunciados, respuestas, pistas, dificultad, recursos y textos.
  Botones «Validar y guardar» y «Exportar contenido» (INT-002). Valida antes de guardar (RN-004): un cambio inválido no se
  guarda y se conserva el anterior; cada error dice el campo y el motivo (ERR-005); un recurso sin fuente, permiso o tipo
  no se guarda (ERR-006). Calcula la versión: menor si cambian textos, pistas, respuestas, dificultad o recursos; mayor si
  cambian acertijos, piezas o niveles (SRS 3.9). El equipo publica reemplazando `js/contenido.js` por el exportado.
- Pruebas de aceptación aprobadas: CA/CP-009 (cambio de respuesta y pista publicado, los 3 niveles completables con 300),
  CA/CP-010, CA/CP-011 y CA/CP-020.
- `tests/e2e.py` comprueba la versión por formato («v0.x.y · contenido x.y») y que sus números coincidan con
  `RetoMixteca.version`, en lugar de un número fijo.

- **REN-001 y REN-002 medidos en v0.2.0** (2026-12-07, `tests/resultados_rendimiento/`), con Chrome 158 en una laptop
  Lenovo (i7-1185G7, 31.7 GB), Wi-Fi de casa, conectada a corriente (PEN-012). Ambos **cumplen**:
  - REN-001 (CA/CP-022, meta ≤ 10 s): 0.36 / 0.18 / 0.19 / 0.18 / 0.18 s.
  - REN-002 (CA/CP-023, meta ≤ 1 s): máximo por ejecución 529 / 530 / 531 / 520 / 546 ms, siempre «Comprobar» correcto →
    aviso de nivel completado, que incluye una pausa fija de 500 ms del juego (`setTimeout` en `completarNivel`). La respuesta
    inmediata («¡Correcto!») tarda 28–31 ms; sin esa pausa, el máximo de cada ejecución fue de 31 a 35 ms.
  - Valen solo para ese entorno; no generalizar.

## Hecho en v0.3.0 (FUE-018)

- Rediseño visual estilo códice (`js/dibujo.js`, `css/estilo.css`). No cambian reglas, flujo, ids del DOM, textos que
  revisan las pruebas ni `window.RetoMixteca`. La pantalla final dice «RECREACIÓN FICTICIA» en la lámina y en un aviso.
- E4: el encabezado muestra la versión del contenido; `herramientas/preparar_demo.ps1` crea la copia de demostración.
- E5: tras un rechazo o al reabrir, el editor recupera la última versión válida guardada con su número. Si cambió el
  contenido publicado (`base` distinta), no la carga y muestra un aviso.
- **REN-001 y REN-002 medidos en v0.3.0 publicada** (2026-12-07, `tests/resultados_rendimiento/`), mismo entorno que en
  v0.2.0: Chrome 158, Lenovo i7-1185G7, Wi-Fi de casa, conectada a corriente (PEN-012). Ambos **cumplen**:
  - REN-001 (meta ≤ 10 s): 0.86 / 0.26 / 0.34 / 0.52 / 0.42 s.
  - REN-002 (meta ≤ 1 s): máximo por ejecución 544 / 544 / 546 / 545 / 529 ms, siempre el aviso de nivel completado
    (incluye la pausa fija de 500 ms). «¡Correcto!» tarda 27–29 ms. Sin esa pausa, el máximo fue de 31 a 36 ms en las
    ejecuciones 1–4; en la 5, una colocación de pieza tardó 163 ms (caso aislado, dentro de la meta).
  - Las cifras de v0.2.0 y v0.3.0 quedan como historial.

## Hecho en v0.3.1

- Corrección del HUD: al completar un nivel, `progreso.enCurso` ya apunta al siguiente, pero el HUD conserva las
  pistas del nivel completado (`pistasCompletado` en `juego.js`) hasta «Ir al siguiente nivel». Solo afecta a la pantalla:
  no cambian reglas, puntajes ni lo guardado. Prueba «HUD» en `tests/e2e.py`.
- **REN-001 y REN-002 medidos en v0.3.1 publicada** (2026-12-08, `tests/resultados_rendimiento/`; historial,
  la vigente es la de v0.4.0), mismo entorno (Chrome 158, Lenovo i7-1185G7, Wi-Fi de casa, conectada a corriente; PEN-012). Ambos **cumplen**:
  - REN-001 (meta ≤ 10 s): 0.32 / 0.26 / 0.23 / 0.27 / 0.24 s.
  - REN-002 (meta ≤ 1 s): máximo por ejecución 528 / 528 / 544 / 546 / 543 ms, siempre el aviso de nivel completado
    (incluye la pausa fija de 500 ms). «¡Correcto!» tarda 27–30 ms. Sin esa pausa, el máximo fue de 31 a 35 ms, salvo
    una apertura del acertijo de 69 ms en la ejecución 3.
- Etiqueta anotada `v0.3.1` («Versión entregada · Entrega final») sobre el commit de esta medición.

## Hecho en v0.4.0 (CAM-019)

- Rediseño de presentación y navegación, sin cambiar reglas, puntajes, guardado, `contenido.js`, `window.RetoMixteca`
  ni ids: lienzo escalado a la ventana (`ajustarLienzo` en `juego.js`; coordenadas lógicas siguen en 960 × 560; el
  fondo se cachea por `factor` de resolución), aprendiz en 4 direcciones (`anim.dir` = abajo/arriba/izquierda/derecha),
  caminos calculados de las posiciones (`Dibujo.caminos`), barra de misión (`#mision-actual`), globo «E»
  (`Dibujo.globo`) y cuadro inferior `#cuadro` (`#cuadro-nombre` + `#mensaje`): modo `dialogo` bloquea y se cierra con
  E/espacio/Enter/Escape/clic; modo `nota` no bloquea (introducción, avisos breves).
- Las pruebas que simulan al jugador cierran `#cuadro.dialogo` antes de la siguiente acción (`e2e.py`, `editor_e2e.py`,
  `rendimiento.py`). `e2e.py` agrega Lienzo, Direcciones, Caminos, Diálogo y Misión.
- Correcciones tras jugarla (siguen en 0.4.0, no publicada): zonas no caminables en `js/mapa.js` (cielo, marco, río salvo
  puente), inicio en el pasto (`Mapa.INICIO`, no en `contenido.js`), artículo correcto en la misión (`PLURALES` en
  `juego.js`), la nota se cierra al caminar o tras `caja.vence`. Movimiento: se acepta un paso si la invasión queda en 0 o
  disminuye (así se sale de una posición inválida, p. ej. `irA("e3")`). `e2e.py` agrega Cielo, Marco, Río (con contenido
  sintético servido por `route` para probar el puente), Alcance, Inicio, Concordancia y Nota: 27 en total.
- «Río» es determinista: `sostener_hasta_parar` (espera por cuadros con `PARADO_JS`, no por tiempo), tope de orilla
  `tope_orilla` = máx(14, 11 + paso máximo por cuadro de cada tanda) y cruce hacia un punto seguro de la orilla sur
  (`caminar_a` acepta un punto `{x, y}`). Probado con CPU limitada ×6 y ×20 (CDP `Emulation.setCPUThrottlingRate`).
  Cielo y Marco aún usan `sostener` con tiempo fijo.
- `tests/resultados/` se conserva con la evidencia de la 0.4.0 (versión que se entrega).
- `docs/registro_CACP-021.md`: corregidas las líneas 17 (válido = intento 3) y 66 (aceptada en FUE-016), a pedido del equipo.

- **REN-001 y REN-002 medidos en v0.4.0 publicada** (2026-12-08, medición vigente, `tests/resultados_rendimiento/`):
  Chrome 158, Lenovo i7-1185G7, Wi-Fi de casa, **con batería (72 %)**, no conectada a corriente; el equipo decidió
  conservarla (PEN-012: no comparable directamente con las anteriores). Ambos **cumplen**:
  - REN-001 (meta ≤ 10 s): 0.45 / 0.49 / 0.35 / 0.38 / 0.34 s.
  - REN-002 (meta ≤ 1 s): máximo por ejecución 541 / 546 / 526 / 527 / 544 ms, siempre el aviso de nivel completado
    (incluye la pausa fija de 500 ms). «¡Correcto!» tarda 25–27 ms. Sin esa pausa, el máximo fue de 34 a 72 ms
    (72 ms: «Nueva partida» → nivel 1 en la ejecución 1).
- Etiqueta anotada `v0.4.0` («Versión entregada · Entrega final») sobre el commit de esta medición.

## Siguiente pendiente

- Al cambiar el juego, sube `VERSION_JUEGO` y anótalo en el README.

## Forma de trabajar

- **No inventes resultados.** Toda cifra que se reporte (pruebas, tiempos) debe salir de una ejecución real.
- Pide permiso antes de editar; explica en pocas líneas qué vas a cambiar y por qué.
- **No hagas commit ni push** a menos que el equipo lo pida. Los commits los hace un integrante que revisó el cambio.
- Mensajes de commit en español, describiendo qué cambió.
- El uso de IA se declara en las entregas: el equipo revisa, ejecuta y prueba todo lo que generes.
