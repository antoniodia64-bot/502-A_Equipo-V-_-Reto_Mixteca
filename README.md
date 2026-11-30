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

Pendiente para la siguiente entrega: el editor de contenido (RF-009) y la medición de rendimiento (REN-001, REN-002).

## Estructura

| Archivo | Contenido |
| --- | --- |
| `index.html`, `css/estilo.css` | Pantallas e interfaz |
| `js/contenido.js` | Archivo de contenido con versión (niveles, piezas, acertijos, pistas) |
| `js/reglas.js` | Reglas del juego, sin dependencias del navegador |
| `js/guardado.js` | Guardado en el navegador y registro de eventos |
| `js/juego.js` | Exploración, acertijos, pistas, fin de nivel y final |
| `tests/reglas.test.js` | Pruebas aisladas de las reglas: `node tests/reglas.test.js` |
| `tests/e2e.py` | Pruebas en navegador (Playwright): `python tests/e2e.py` |
| `tests/resultados/` | Resultados, capturas y registro de la última ejecución |

## Decisión técnica

El cliente sugirió Phaser como orientación (DEC-09). Esta versión usa JavaScript sin bibliotecas: el juego se abre sin instalar nada, se publica igual en GitHub Pages y todas las reglas se prueban de forma automática. Si se migra a Phaser, `reglas.js`, `guardado.js` y `contenido.js` se conservan sin cambios.

## Uso de IA

El código se generó con apoyo de Claude (Anthropic). El Equipo V lo revisó, lo ejecutó y lo probó, y asume la responsabilidad de la versión final.
