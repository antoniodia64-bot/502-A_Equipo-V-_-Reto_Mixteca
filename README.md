# Reto Mixteca · La lámina perdida

Videojuego web 2D del Equipo V (502-A, Ingeniería de Software). El jugador recupera los tres fragmentos de una lámina, uno por nivel, en Apoala, Tilantongo y Yanhuitlán.

## Cómo jugar

Abre `index.html` en Chrome. No necesita instalación ni internet.

- Flechas o W A S D: moverse.
- E, espacio o clic (estando cerca): examinar lo que brilla, leer estelas y abrir el códice. Un globo con la «E» aparece sobre el objeto cercano.
- El texto aparece en un cuadro en la parte inferior del escenario; se cierra con E, espacio o clic. Mientras está abierto, el personaje no se mueve.
- La barra de misión, arriba del escenario, dice qué hacer ahora. Los caminos con huellas llevan a las piezas, las estelas y el códice.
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

Medido el 2026-12-08 sobre la **versión 0.4.0** publicada en GitHub Pages. Se usó Google Chrome 158 en una laptop Lenovo (Intel Core i7-1185G7, 31.7 GB de RAM, Windows 11), con el Wi-Fi de casa. **Esta vez la laptop estaba con batería (72 %)**, no conectada a corriente como en las mediciones anteriores; el equipo decidió conservar esta medición. Los resultados valen solo para ese entorno (PEN-012). Detalle completo en [`tests/resultados_rendimiento/resultados.md`](tests/resultados_rendimiento/resultados.md).

| Requisito | Meta | Medido (5 ejecuciones) | Cumple |
| --- | --- | --- | --- |
| REN-001 · Carga inicial (CA/CP-022) | ≤ 10 s cada carga | 0.45 · 0.49 · 0.35 · 0.38 · 0.34 s | Sí |
| REN-002 · Interacciones del nivel 1 (CA/CP-023) | ≤ 1 s cada interacción | Máximo por ejecución: 541 · 546 · 526 · 527 · 544 ms | Sí |

El máximo de REN-002 es siempre el aviso de nivel completado, que el juego muestra después de una pausa fija de 500 ms. La respuesta inmediata al comprobar («¡Correcto!») tarda de 25 a 27 ms. Sin contar ese aviso, el máximo de cada ejecución fue de 34 a 72 ms.

Mediciones anteriores, en el mismo equipo y conectado a corriente:
- Versión 0.3.1: carga de 0.23 a 0.32 s e interacciones de 528 a 546 ms.
- Versión 0.3.0: carga de 0.26 a 0.86 s e interacciones de 529 a 546 ms.
- Versión 0.2.0: carga de 0.18 a 0.36 s e interacciones de 520 a 546 ms.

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

**La última versión guardada no se pierde.** Cada versión válida que se guarda queda en el navegador. Si después un cambio se rechaza, o si cierras y vuelves a abrir el editor, este recupera la última versión válida guardada y muestra su número (por ejemplo «Guardado: 1.2»). Si el contenido publicado (`js/contenido.js`) cambió desde que se guardó esa versión, el editor no la carga sola: muestra un aviso y abre el contenido publicado. El botón «Descartar la versión guardada» la borra del navegador.

### Probar el contenido exportado sin tocar el repositorio (copia de demostración)

El encabezado del juego muestra la versión del contenido (por ejemplo «v0.3.0 · contenido 1.2»), así que en la demo se ve qué contenido está cargado. Para preparar una copia con el contenido exportado:

1. En el editor, guarda los cambios y pulsa **«Exportar contenido»**. Se descarga `contenido.js` (normalmente en `Descargas`).
2. En PowerShell, desde la carpeta del repositorio, ejecuta:

   ```
   powershell -ExecutionPolicy Bypass -File herramientas\preparar_demo.ps1 -Contenido "$env:USERPROFILE\Downloads\contenido.js" -Abrir
   ```

3. El script comprueba el contenido con las mismas reglas del editor (si Node.js está instalado). Si no es válido, muestra los errores y no crea nada. Si es válido, copia el juego (`index.html`, `css/` y `js/`, sin el editor ni las pruebas) a `Escritorio\demo_reto_mixteca`, reemplaza en esa copia `js/contenido.js` por el exportado y deja un `LEEME_DEMO.txt` con la fecha y la versión.
4. Con `-Abrir`, la copia se abre en una ventana de incógnito de Chrome. Así empieza sin avance guardado, porque Chrome comparte el guardado entre todos los archivos abiertos con doble clic. Comprueba en el encabezado que aparece la versión de contenido nueva.

Para cambiar la carpeta, usa `-Destino "C:\ruta\carpeta"`. Si la carpeta ya existe, el script se detiene. Para crearla de nuevo, agrega `-Reemplazar`; solo borra carpetas creadas por el propio script (las que tienen `LEEME_DEMO.txt`). El repositorio no se modifica: para publicar el contenido hay que reemplazar `js/contenido.js` y hacer commit, como en el paso 4.

## Versiones

- **Juego 0.4.0 · contenido 1.1 · CAM-019: rediseño de presentación y navegación.**
  - **Motivo:** el escenario se veía pequeño y no siempre quedaba claro qué hacer ni a dónde ir. Se toman convenciones generales de los juegos de rol con vista desde arriba (pantalla amplia, personaje en cuatro direcciones, objetivo visible, cuadro de diálogo). No se copia la apariencia, los personajes ni la interfaz de ningún juego existente, y se conserva el estilo códice.
  - **Pantalla más grande:** el escenario ocupa la mayor parte de la ventana, conserva su proporción y se dibuja a la resolución real de la pantalla para verse nítido. El juego sigue usando las mismas coordenadas, así que no cambian las posiciones del contenido.
  - **Personaje en 4 direcciones:** de frente al caminar hacia abajo, de espaldas hacia arriba y de perfil a los lados, con animación de caminar en cada dirección.
  - **Navegación:**
    - Caminos con huellas que unen el inicio con las piezas, las estelas y el códice. Se calculan a partir de las posiciones del contenido, sin modificarlo.
    - Barra de misión siempre visible, por ejemplo «Recoge las escenas 2/4» o «Lleva las escenas al códice».
    - Globo «E» sobre el objeto cercano.
  - **Cuadro de diálogo:** al recoger una pieza, leer una estela o tocar el códice sin todas las piezas, el texto aparece en un cuadro inferior con el nombre del objeto. Se cierra con E, espacio o clic, y mientras está abierto el personaje no se mueve. La introducción del nivel y los avisos breves aparecen como nota que no bloquea.
  - **No cambian:** reglas, puntajes, guardado, `js/contenido.js`, `window.RetoMixteca` ni los identificadores que usan las pruebas. El dibujo sigue sin imágenes externas.
  - **Pruebas que lo respaldan:** `tests/e2e.py` pasa de 15 a 20 comprobaciones. Las nuevas son «Lienzo», «Direcciones», «Caminos», «Diálogo» y «Misión», y las capturas están en `tests/resultados/`.
  - **Cambio en pruebas existentes:** los ayudantes que simulan al jugador cierran el cuadro de diálogo (tecla E) antes de la siguiente acción, como haría una persona. Esto aplica a `examinar` y `pedir_pista` en `tests/e2e.py`, a `examinar` en `tests/editor_e2e.py` y a `ir_a` en `tests/rendimiento.py`, donde el cierre no se mide. Sin este ajuste, la siguiente «E» cerraría el cuadro en lugar de recoger la otra pieza. No cambia ninguna condición de aprobación.
  - **Correcciones tras jugarla (misma versión 0.4.0, aún sin publicar):**
    - **Zonas no caminables** (`js/mapa.js`, nuevo): el aprendiz no entra a la franja de cielo y cerros, no sale del marco del escenario y no cruza el río salvo por un puente. Los puentes se dibujan donde un camino cruza el río; con el contenido actual ningún camino lo cruza, así que no hay puentes. El juego y el dibujo usan la misma geometría.
    - **Inicio:** el aprendiz empieza sobre el pasto, debajo del horizonte, en (70, 230), y ahí empiezan los caminos. El inicio se define en el código del juego, no en `contenido.js`.
    - **Concordancia en la barra de misión:** «las escenas», «los glifos», «las inscripciones», en sus tres frases (Recoge…, Lleva… al códice, Ordena… en el códice).
    - **Nota de introducción:** desaparece al empezar a caminar o, sin moverse, tras unos segundos (según su largo, mínimo 6 s).
    - **Pruebas nuevas en `tests/e2e.py` (de 20 a 27):** «Cielo», «Marco», «Río» (incluye un contenido de prueba con una escena al otro lado del río, servido solo durante la prueba, para comprobar el puente), «Alcance» (búsqueda en el mapa y recorrido real con flechas y E de los tres niveles), «Inicio», «Concordancia» y «Nota».
    - **Prueba «Río» determinista:** en otro equipo (Linux, Chromium headless) fallaba la parte del puente. «Llegar» a la escena (a menos de 52 px) podía dejar al aprendiz sobre el puente, a la mitad del río, y la prueba exigía que estuviera al sur. Ahora camina hasta un punto de la orilla sur cuyo alrededor (10 px) está seco y al sur, y comprueba en cada cuadro que, si pisa el agua, está sobre el puente. Las flechas se sostienen hasta que el aprendiz se detiene (o recorre cierta distancia), no un tiempo fijo, y se exige que haya llegado a la orilla. La tolerancia de esa orilla toma en cuenta el paso por cuadro del equipo. Se comprobó también con la CPU limitada ×6 y ×20. No cambia el juego.
  - **Resultado (2026-12-08):** reglas 12 de 12, validación 24 de 24, juego 27 de 27 y editor 5 de 5.
- **Juego 0.3.1 · contenido 1.1.** Corrección visual: al completar un nivel, el HUD conserva las pistas usadas en ese nivel (por ejemplo «Pistas usadas: 1 (90 pts posibles)») mientras se muestra «¡Recuperaste un fragmento!». Se reinicia al pulsar «Ir al siguiente nivel». No cambian reglas, puntajes ni lo que se guarda. `tests/e2e.py` tiene una comprobación nueva para esto (prueba «HUD»).
- **Juego 0.3.0 · contenido 1.1** (FUE-018).
  - **Nuevo diseño visual inspirado en los códices mixtecos**, dibujado con canvas y CSS, sin imágenes externas (RES-003): colores planos, contornos negros gruesos y grecas.
  - Cada escenario tiene cielo y una franja de horizonte con cerros que siguen el signo de cerro de los códices, además de ambiente propio de cada lugar: río y vegetación en Apoala, cerros y piedras en Tilantongo, arquitectura y tierra en Yanhuitlán (tono ocre).
  - El aprendiz camina con animación. Las piezas del acertijo tienen icono y el registro tiene iconos.
  - La lámina final se arma en tres paneles, con una línea roja de lectura que no tapa los signos. Se indica en grande que es una **recreación ficticia**.
  - El fondo de cada nivel se pinta una sola vez.
  - No cambian reglas, flujo, contenido ni identificadores. El dibujo está en `js/dibujo.js`.
  - Editor: recupera la última versión válida guardada (E5) y hay un script para crear una copia de demostración con el contenido exportado (E4, `herramientas/preparar_demo.ps1`).
- **Juego 0.2.0 · contenido 1.1.** Se agregan el editor de contenido (RF-009) y la validación del contenido (`js/validacion.js`). El contenido sube a 1.1 (versión menor: las partidas guardadas siguen siendo compatibles) porque cada acertijo tiene ahora `dificultad` (n1 baja, n2 media, n3 alta) y cada nivel una lista `recursos`, vacía por ahora. No cambian piezas, acertijos ni reglas.
- **Cambio en una prueba existente:** `tests/e2e.py` ya no busca el texto fijo «0.1.1». Ahora comprueba que la versión en pantalla tenga la forma «v0.x.y · contenido x.y» y que sus números sean los de `RetoMixteca.version`, para que la prueba no tenga que cambiar en cada versión.
- **Juego 0.1.1 · contenido 1.0.** Versión de la prueba CA/CP-021 aceptada por el cliente (`docs/`).

## Entregas

Documentos entregados por el Equipo V, en `docs/entregas/`:

1. [Segundo parcial](docs/entregas/502_A_5_01_Segundo_parcial.pdf) (`502_A_5_01_Segundo_parcial.pdf`)
2. [Construir y validar](docs/entregas/502_A_5_02_Construir_y_validar.pdf) (`502_A_5_02_Construir_y_validar.pdf`)
3. [Entregar y demostrar](docs/entregas/502_A_5_03_Entregar_y_demostrar.pdf) (`502_A_5_03_Entregar_y_demostrar.pdf`)

La versión entregada del juego es la etiqueta `v0.4.0` (juego 0.4.0 · contenido 1.1).

## Estructura

| Archivo | Contenido |
| --- | --- |
| `index.html`, `css/estilo.css` | Pantallas e interfaz |
| `js/contenido.js` | Archivo de contenido con versión (niveles, piezas, acertijos, pistas) |
| `js/reglas.js` | Reglas del juego, sin dependencias del navegador |
| `js/guardado.js` | Guardado en el navegador y registro de eventos |
| `js/juego.js` | Exploración, acertijos, pistas, fin de nivel y final |
| `js/mapa.js` | Geometría del escenario: zona caminable (horizonte, marco, río, puentes, obstáculos), inicio y caminos; sin dependencias del navegador |
| `js/dibujo.js` | Dibujo estilo códice (escenarios, caminos, personaje en 4 direcciones, piezas, globo «E», iconos, lámina final), solo canvas |
| `js/validacion.js` | Validación del contenido (RN-004, ERR-005, ERR-006), sin dependencias del navegador |
| `editor/` | Editor de contenido: herramienta interna, no forma parte del juego publicado |
| `herramientas/preparar_demo.ps1` | Crea una copia de demostración del juego con un contenido exportado, sin tocar el repositorio |
| `tests/reglas.test.js` | Pruebas aisladas de las reglas: `node tests/reglas.test.js` |
| `tests/validacion.test.js` | Pruebas aisladas de la validación: `node tests/validacion.test.js` |
| `tests/e2e.py` | Pruebas en navegador (Playwright): `python tests/e2e.py` |
| `tests/resultados/` | Resultados, capturas y registro de la última ejecución |
| `tests/editor_e2e.py` | Pruebas del editor en navegador (CA/CP-009, 010, 011, 020 y recuperación de la versión guardada): `python tests/editor_e2e.py` |
| `tests/resultados_editor/` | Resultados, capturas y contenido exportado de la última ejecución de `editor_e2e.py` |
| `tests/rendimiento.py` | Medición de REN-001 y REN-002 en Google Chrome sobre el juego publicado: `python tests/rendimiento.py --conexion "…"` |
| `tests/resultados_rendimiento/` | Entorno de prueba, tablas meta / medido / cumple y datos en JSON de la última medición |
| `_config.yml` | Configuración de GitHub Pages: excluye `editor/` |
| `docs/entregas/` | Documentos PDF de las tres entregas |

## Decisión técnica

El cliente sugirió Phaser como orientación (DEC-09). Esta versión usa JavaScript sin bibliotecas: el juego se abre sin instalar nada, se publica igual en GitHub Pages y todas las reglas se prueban de forma automática. Si se migra a Phaser, `reglas.js`, `guardado.js` y `contenido.js` se conservan sin cambios.

## Uso de IA

El código se generó con apoyo de Claude (Anthropic). El Equipo V lo revisó, lo ejecutó y lo probó, y asume la responsabilidad de la versión final.
