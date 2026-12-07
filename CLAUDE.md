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

Versión actual: **juego 0.1.1 · contenido 1.0**. Publicado en GitHub Pages:
https://antoniodia64-bot.github.io/502-A_Equipo-V-_-Reto_Mixteca/

## Decisión técnica (CAM-017, aprobada por el cliente en FUE-017)

- **JavaScript sin bibliotecas.** No usar Phaser, frameworks ni dependencias npm en el juego.
- El juego debe abrirse con doble clic en `index.html` y funcionar en GitHub Pages, sin instalación ni servidor.
- La aprobación cubre solo la tecnología: funciones, reglas y criterios de aceptación **no cambian**.

## Estructura

| Archivo | Responsabilidad |
|---|---|
| `index.html`, `css/estilo.css` | Pantallas e interfaz (tema terracota) |
| `js/contenido.js` | Archivo de contenido con versión `mayor.menor`: niveles, piezas, acertijos, 3 pistas por acertijo, fragmentos, tipo de contenido (hecho / adaptación / ficción) |
| `js/reglas.js` | Reglas puras, sin navegador (objeto `Reglas`): puntaje, pistas, logros, total, evaluar respuesta, compatibilidad de versión |
| `js/guardado.js` | `localStorage` (`retoMixteca.progreso`) y registro de eventos (`retoMixteca.registro`, máx. 500) |
| `js/juego.js` | Exploración, acertijos, pistas, fin de nivel, final, registro de prueba descargable. `VERSION_JUEGO` está aquí |
| `tests/reglas.test.js` | Pruebas unitarias de reglas (Node) |
| `tests/e2e.py` | Pruebas de extremo a extremo con Playwright (levanta su propio servidor y abre Chromium) |
| `tests/resultados/` | Capturas y resultados de la última ejecución de `e2e.py` |
| `docs/` | Registro de la prueba CA/CP-021 aceptada por el cliente. **No modificar** |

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
node tests/reglas.test.js     # 12 pruebas de reglas
python tests/e2e.py           # 14 pruebas en navegador
```

- Antes de dar por terminado cualquier cambio, ejecuta **las dos** y muestra el resultado. Todas deben pasar.
- `e2e.py` borra y reescribe `tests/resultados/`. No hagas commit de esos archivos sin que el equipo lo pida.
- Si un cambio requiere modificar una prueba existente, explica por qué antes de hacerlo.

## Siguiente incremento (lo pidió el cliente en FUE-017)

1. **RF-009 · Editor de contenido, funcionando.** Herramienta **separada** del juego (por ejemplo `editor.html`), por
   formularios, que edita el contenido y exporta una nueva versión del archivo de contenido que el equipo publica.
   - RN-004: rechazar un acertijo sin respuesta correcta o que use una pieza o recurso inexistente (ERR-005),
     conservando el contenido anterior.
   - ERR-006: rechazar una imagen sin fuente, permiso o tipo de contenido.
   - Pruebas de aceptación: CA/CP-009 (cambio válido publicado, los 3 niveles siguen completables),
     CA/CP-010 (sin respuesta → rechazo), CA/CP-011 (imagen sin datos → rechazo), CA/CP-020 (pieza inexistente → rechazo).
2. **REN-001 y REN-002 · Rendimiento medido frente a cada meta.**
   - REN-001: carga inicial ≤ 10 s, cinco ejecuciones (CA/CP-022). Reportar los cinco tiempos.
   - REN-002: cada interacción medida del nivel 1 responde en ≤ 1 s, cinco ejecuciones (CA/CP-023). Reportar el máximo de cada ejecución.
   - Registrar antes el entorno de prueba (equipo, navegador, conexión) (PEN-012). No generalizar a otros equipos.
   - El cliente quiere ver el **resultado frente a cada meta**: tabla con meta, valores medidos y si cumple.

Al cambiar el juego, sube `VERSION_JUEGO` (por ejemplo 0.2.0) y anótalo en el README.

## Forma de trabajar

- **No inventes resultados.** Toda cifra que se reporte (pruebas, tiempos) debe salir de una ejecución real.
- Pide permiso antes de editar; explica en pocas líneas qué vas a cambiar y por qué.
- **No hagas commit ni push** a menos que el equipo lo pida. Los commits los hace un integrante que revisó el cambio.
- Mensajes de commit en español, describiendo qué cambió.
- El uso de IA se declara en las entregas: el equipo revisa, ejecuta y prueba todo lo que generes.
