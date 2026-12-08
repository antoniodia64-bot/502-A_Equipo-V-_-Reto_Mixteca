| CA/CP | Resultado | Prueba | Detalle |
| --- | --- | --- | --- |
| versión | APROBADA | El juego muestra su versión | v0.4.0 · contenido 1.1 |
| 007 | APROBADA | Nivel 2 bloqueado sin completar el 1 |  |
| Lienzo | APROBADA | El escenario ocupa la mayor parte de la ventana, sin deformarse y nítido (1100×900 y 1600×1000) | 1100×900: lienzo 1078×629 (68 % de la ventana), memoria 1078×629 · 1600×1000: lienzo 1404×819 (72 % de la ventana), memoria 1404×819 |
| Direcciones | APROBADA | Aprendiz de frente, de espaldas y de perfil a cada lado, con animación al caminar | 4 vistas distintas=True · animación en cada dirección=True · capturas v040_direccion_*.png |
| Caminos | APROBADA | Los caminos unen el inicio con piezas, estelas y códice sin cruzar obstáculos (3 niveles) | n1: conectado=True cruza=False · n2: conectado=True cruza=False · n3: conectado=True cruza=False |
| 014 | APROBADA | Moverse con teclado, identificar y recoger una pieza |  |
| Diálogo | APROBADA | Cuadro inferior con nombre; el aprendiz no se mueve; se cierra con E, espacio o clic | pieza=True quieto=True E=True estela=True espacio=True clic=True |
| RN-006 | APROBADA | Volver a ver la pista no descuenta otra vez |  |
| 015 | APROBADA | Con 3 de 4 piezas no se puede completar el acertijo |  |
| 004 | APROBADA | Respuesta incorrecta: retroalimentación sin solución, reintento y sin descuento |  |
| 021 | APROBADA | Pista → recarga → terminar el mismo nivel: contador conservado y 90 puntos | paso1=True paso2=True paso3=True |
| 008 | APROBADA | Nivel 1 completado y guardado con su fragmento |  |
| Misión | APROBADA | La barra de misión dice qué hacer ahora (recoger, llevar al códice, ordenar, fragmento) | Recoge las escenas 0/4 → Recoge las escenas 0/4 → Recoge las escenas 3/4 → Lleva las escenas al códice → Ordena las escenas en el códice → ¡Fragmento recuperado! |
| HUD | APROBADA | El HUD conserva las pistas del nivel completado hasta «Ir al siguiente nivel»; ahí se reinicia | diálogo: Pistas usadas: 1 (90 pts posibles) · Pistas (2) → nivel 2: Pistas usadas: 0 (100 pts posibles) · Pistas (3) |
| 016 | APROBADA | Recargar y reintentar un nivel completado no duplica puntos |  |
| 017 | APROBADA | «Nueva partida» pide confirmación y Cancelar conserva el avance |  |
| 018 | APROBADA | Al continuar, el nivel 2 empieza desde su inicio sin piezas; nivel 1 conservado |  |
| 024 | APROBADA | Un fragmento por nivel; los tres reconstruyen la lámina; sin puntos extra (máx. 300) |  |
| 021-logro | APROBADA | Tras usar una pista, no se obtiene el logro (d) |  |
| 019 | APROBADA | Partida incompatible: aviso y nada se borra sin confirmar |  |
| Cielo | APROBADA | No se puede entrar a la franja de cielo y cerros: todo el aprendiz queda debajo del horizonte | cabeza más alta a 2.5 px bajo la raya del horizonte; se detuvo a 2.5 y 4.3 px de ella |
| Marco | APROBADA | El aprendiz no sale del marco: se detiene en los bordes izquierdo, derecho e inferior y en las esquinas | 368 posiciones revisadas, 0 fuera; se detuvo a 0.8 / 1.2 / 2.8 px del marco (izq. / der. / abajo) |
| Río | APROBADA | No se cruza el río fuera de un puente; donde el camino lo cruza hay un puente y por ahí sí se pasa | publicado: 117 posiciones, 0 en el agua, se detuvo a 9.8/8.5/9.2/8.5 px del agua (tope 17.3) · con escena al otro lado: puente [[[358, 440], [330, 505]]], 0 cruces fuera de él (se detuvo a 9.8/8.7 px del agua, tope 14.2) · cruzó hasta (330, 505): 32 cuadros sobre el agua, 0 fuera del puente, al sur=True, la recogió=True  |
| Alcance | APROBADA | Todas las piezas, estelas y el códice se alcanzan caminando desde el inicio (3 niveles) | búsqueda: n1 7/7, n2 8/8, n3 7/7 · recorrido con flechas y E: n1 7 objetos en 8.7 s, n2 8 objetos en 11.1 s, n3 7 objetos en 10.8 s |
| Inicio | APROBADA | El aprendiz empieza sobre el pasto, debajo del horizonte, y ahí empieza el camino (3 niveles) | inicio {'x': 70, 'y': 230}; cabeza a 98 px bajo el horizonte; camino desde el inicio en cada nivel: [True, True, True] |
| Concordancia | APROBADA | La barra de misión usa el artículo correcto: las escenas, los glifos, las inscripciones | Recoge las escenas 0/4 · Lleva las escenas al códice · Ordena las escenas en el códice · Recoge los glifos 0/3 · Lleva los glifos al códice · Ordena los glifos en el códice · Recoge las inscripciones 0/3 · Lleva las inscripciones al códice · Ordena las inscripciones en el códice |
| Nota | APROBADA | La nota de introducción se va al empezar a caminar o, sin moverse, tras unos segundos | nivel 1: visible al inicio=True, oculta al caminar=True · nivel 3 sin moverse: se ocultó a los 7.0 s |
