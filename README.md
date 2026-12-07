# Reto Mixteca · La lámina perdida

Videojuego web 2D del Equipo V (502-A, Ingeniería de Software). El jugador recupera los tres fragmentos de una lámina, uno por nivel, en Apoala, Tilantongo y Yanhuitlán.

## Cómo jugar

Abre `index.html` en Chrome. No necesita instalación ni internet.

- Flechas o W A S D: moverse.
- E, espacio o clic (estando cerca): examinar lo que brilla, leer estelas y abrir el códice.
- H: pistas. Hay 3 por acertijo; cada pista nueva descuenta 10 puntos de ese nivel.

## Qué incluye esta versión

Proceso principal completo (nivel 1, cinco tareas):

1. Moverse y explorar el escenario (RF-001).
2. Recoger las 4 escenas; sin todas, el acertijo no se completa (RF-001, CA/CP-014 y 015).
3. Resolver el acertijo en zigzag, con retroalimentación sin revelar la solución (RF-002, RF-003).
4. Pedir pistas y calcular el puntaje (RF-004, RF-005, RN-001, RN-006).
5. Guardar el avance al completar el nivel y al pedir cada pista (RF-008, CAM-014).

También: niveles 2 y 3 jugables, un fragmento por nivel y pantalla final con la lámina reconstruida sin puntos adicionales (RN-009), logros (RF-006), confirmación de «Nueva partida» (ERR-007), aviso de partida incompatible (ERR-008) y un **Registro de prueba** (botón arriba a la derecha) que se puede descargar.

## Rendimiento (REN-001 y REN-002)

Medido sobre la versión 0.2.0 publicada en GitHub Pages, con Google Chrome 158 en una laptop Lenovo (Intel Core i7-1185G7, 31.7 GB de RAM, Windows 11), Wi-Fi de casa y conectada a corriente. Los resultados valen solo para ese entorno (PEN-012). Detalle completo en [`tests/resultados_rendimiento/resultados.md`](tests/resultados_rendimiento/resultados.md).

| Requisito | Meta | Medido (5 ejecuciones) | Cumple |
| --- | --- | --- | --- |
| REN-001 · Carga inicial (CA/CP-022) | ≤ 10 s cada carga | 0.36 · 0.18 · 0.19 · 0.18 · 0.18 s | Sí |
| REN-002 · Interacciones del nivel 1 (CA/CP-023) | ≤ 1 s cada interacción | Máximo por ejecución: 529 · 530 · 531 · 520 · 546 ms | Sí |

El máximo de REN-002 es siempre el aviso de nivel completado, que el juego muestra tras una pausa fija de 500 ms; la respuesta inmediata al comprobar («¡Correcto!») tarda unos 30 ms.

Para repetir la medición (requiere Google Chrome instalado y la versión ya publicada en GitHub Pages):

```
python tests/rendimiento.py --conexion "Wi-Fi de casa"
```

Cada ejecución usa un perfil de Chrome nuevo y sin caché. Los tiempos se toman con el reloj del navegador: la carga, desde que inicia la navegación hasta que la pantalla de inicio está lista para usarse; cada interacción, desde la tecla o el clic hasta que el resultado se ve en pantalla.

## Editor de contenido (herramienta interna)

`editor/index.html` es una **herramienta interna del equipo** (RF-009). **No forma parte del juego publicado**: el juego no tiene ningún enlace a ella y los jugadores no la usan.

1. Abre `editor/index.html` en Chrome (doble clic; no necesita servidor). Carga una copia de `js/contenido.js`.
2. Edita por formularios los enunciados, respuestas, pistas, dificultad, recursos (imágenes) y textos de cada nivel. La dificultad (baja, media o alta) es solo informativa: no cambia el puntaje ni cómo se juega.
3. Pulsa **«Validar y guardar»**. El editor valida antes de guardar (RN-004):
   - Si el cambio no es válido, no se guarda y se conserva el contenido anterior. Cada error dice el campo y el motivo (ERR-005); un recurso sin fuente, permiso o tipo de contenido no se puede guardar (ERR-006).
   - Si es válido, se guarda con la versión que le corresponde: sube la menor si solo cambian textos, pistas, respuestas, dificultad o recursos; la mayor si cambian acertijos, piezas o niveles (SRS 3.9).
4. Pulsa **«Exportar contenido»** y reemplaza `js/contenido.js` con el archivo descargado (`contenido.js`). Publicar sigue siendo tarea del equipo (commit y GitHub Pages); el editor no publica nada.

`_config.yml` excluye la carpeta `editor/` de GitHub Pages, así que el editor no se publica con el juego.

## Versiones

- **Juego 0.2.0 · contenido 1.1.** Se agregan el editor de contenido (RF-009) y la validación del contenido (`js/validacion.js`). El contenido sube a 1.1 (versión menor: las partidas guardadas siguen siendo compatibles) porque cada acertijo tiene ahora `dificultad` (n1 baja, n2 media, n3 alta) y cada nivel una lista `recursos`, vacía por ahora. No cambian piezas, acertijos ni reglas.
- **Cambio en una prueba existente:** `tests/e2e.py` ya no busca el texto fijo «0.1.1». Ahora comprueba que la versión en pantalla tenga la forma «v0.x.y · contenido x.y» y que sus números sean los de `RetoMixteca.version`, para que la prueba no tenga que cambiar en cada versión.
- **Juego 0.1.1 · contenido 1.0.** Versión de la prueba CA/CP-021 aceptada por el cliente (`docs/`).

## Estructura

| Archivo | Contenido |
| --- | --- |
| `index.html`, `css/estilo.css` | Pantallas e interfaz |
| `js/contenido.js` | Archivo de contenido con versión (niveles, piezas, acertijos, pistas) |
| `js/reglas.js` | Reglas del juego, sin dependencias del navegador |
| `js/guardado.js` | Guardado en el navegador y registro de eventos |
| `js/juego.js` | Exploración, acertijos, pistas, fin de nivel y final |
| `js/validacion.js` | Validación del contenido (RN-004, ERR-005, ERR-006), sin dependencias del navegador |
| `editor/` | Editor de contenido: herramienta interna, no forma parte del juego publicado |
| `tests/reglas.test.js` | Pruebas aisladas de las reglas: `node tests/reglas.test.js` |
| `tests/validacion.test.js` | Pruebas aisladas de la validación: `node tests/validacion.test.js` |
| `tests/e2e.py` | Pruebas en navegador (Playwright): `python tests/e2e.py` |
| `tests/resultados/` | Resultados, capturas y registro de la última ejecución |
| `tests/editor_e2e.py` | Pruebas del editor en navegador (CA/CP-009, 010, 011 y 020): `python tests/editor_e2e.py` |
| `tests/resultados_editor/` | Resultados, capturas y contenido exportado de la última ejecución de `editor_e2e.py` |
| `tests/rendimiento.py` | Medición de REN-001 y REN-002 en Google Chrome sobre el juego publicado: `python tests/rendimiento.py --conexion "…"` |
| `tests/resultados_rendimiento/` | Entorno de prueba, tablas meta / medido / cumple y datos en JSON de la última medición |
| `_config.yml` | Configuración de GitHub Pages: excluye `editor/` |

## Decisión técnica

El cliente sugirió Phaser como orientación (DEC-09). Esta versión usa JavaScript sin bibliotecas: el juego se abre sin instalar nada, se publica igual en GitHub Pages y todas las reglas se prueban de forma automática. Si se migra a Phaser, `reglas.js`, `guardado.js` y `contenido.js` se conservan sin cambios.

## Uso de IA

El código se generó con apoyo de Claude (Anthropic). El Equipo V lo revisó, lo ejecutó y lo probó, y asume la responsabilidad de la versión final.
