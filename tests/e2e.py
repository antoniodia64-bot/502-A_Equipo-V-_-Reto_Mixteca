"""Pruebas de extremo a extremo en Chromium (python tests/e2e.py).

Ejecuta CA/CP-021 tal como lo pidió el cliente (pista, recarga, terminar el mismo nivel)
y otras pruebas del SRS. Guarda capturas y un resumen en tests/resultados/.
El apoyo RetoMixteca.prueba.irA solo coloca al aprendiz junto a un objeto;
recoger, abrir el códice, pedir pistas, colocar piezas y comprobar se hacen con teclas y clics reales.
"""
import functools, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "tests" / "resultados"
SALIDA.mkdir(parents=True, exist_ok=True)
for f in SALIDA.glob("*.png"):
    f.unlink()

class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


manejador = functools.partial(Silencioso, directory=str(RAIZ))
servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), manejador)
threading.Thread(target=servidor.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{servidor.server_port}/index.html"

RESPUESTAS = {"n1": ["e1", "e2", "e3", "e4"], "n2": ["g8venado", "g5lagarto", "g11agua"], "n3": ["i1", "i2", "i3"]}
resultados, paso_n = [], [0]


def registrar(cacp, descripcion, ok, detalle=""):
    resultados.append((cacp, "APROBADA" if ok else "FALLÓ", descripcion, detalle))
    print(("APROBADA " if ok else "FALLÓ    ") + cacp.ljust(10) + " " + descripcion + (" → " + detalle if detalle else ""))


def captura(pg, nombre):
    paso_n[0] += 1
    pg.screenshot(path=str(SALIDA / f"{paso_n[0]:02d}_{nombre}.png"))


def estado(pg):
    return pg.evaluate("RetoMixteca.estado()")


def guardado(pg):
    return pg.evaluate("JSON.parse(localStorage.getItem('retoMixteca.progreso'))")


def examinar(pg, destino):
    pg.evaluate(f"RetoMixteca.prueba.irA({json.dumps(destino)})")
    pg.wait_for_timeout(60)
    pg.keyboard.press("e")
    pg.wait_for_timeout(60)


def recoger_todo(pg, nivel):
    for pid in RESPUESTAS[nivel]:
        examinar(pg, pid)


def resolver(pg, nivel, orden=None):
    examinar(pg, "altar")
    pg.wait_for_selector("#acertijo:not([hidden])")
    for i, pid in enumerate(orden or RESPUESTAS[nivel]):
        pg.click(f'#ac-piezas [data-pieza="{pid}"]')
        pg.click(f'#ac-casillas [data-casilla="{i}"]')
    pg.click("#ac-comprobar")


def pedir_pista(pg):
    pg.keyboard.press("h")
    pg.click("#pi-pedir")
    pg.wait_for_timeout(80)


with sync_playwright() as p:
    nav = p.chromium.launch()
    pg = nav.new_page(viewport={"width": 1100, "height": 900})
    pg.goto(URL)
    pg.evaluate("localStorage.clear()")
    pg.reload()

    # La versión en pantalla tiene la forma «v0.x.y · contenido x.y» y sus números son los de RetoMixteca.version
    # («juego 0.x.y · contenido x.y»), en lugar de comparar con una versión fija.
    vista, api = pg.inner_text("#version"), pg.evaluate("RetoMixteca.version")
    m_vista = re.fullmatch(r"v(0\.\d+\.\d+) · contenido (\d+\.\d+)", vista)
    m_api = re.fullmatch(r"juego (0\.\d+\.\d+) · contenido (\d+\.\d+)", api)
    registrar("versión", "El juego muestra su versión", bool(m_vista and m_api and m_vista.groups() == m_api.groups()), vista)

    # CA/CP-007: nivel bloqueado en partida nueva
    pg.click('#recorrido [data-nivel="n2"]')
    registrar("007", "Nivel 2 bloqueado sin completar el 1", pg.is_visible("#dialogo") and "bloqueado" in pg.inner_text("#dl-titulo").lower())
    pg.click("#dl-botones button")

    # Inicio de CA/CP-021
    pg.click("#btn-nueva")
    pg.wait_for_selector("#nivel.activa")
    captura(pg, "cacp021_nivel1_inicio")

    # CA/CP-014: movimiento real con teclado
    x0 = pg.evaluate("RetoMixteca.prueba.posicion().x")
    pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(400); pg.keyboard.up("ArrowRight")
    movio = pg.evaluate("RetoMixteca.prueba.posicion().x") > x0 + 30
    examinar(pg, "e1")
    registrar("014", "Moverse con teclado, identificar y recoger una pieza", movio and "e1" in estado(pg)["recogidas"])

    # CA/CP-021 paso 1: usar una pista en el nivel 1
    pedir_pista(pg)
    captura(pg, "cacp021_paso1_pista_usada")
    g1 = guardado(pg)
    pg.click("#pi-cerrar")
    paso1 = g1["enCurso"] == {"nivel": "n1", "pistasVistas": [0]}

    # Volver a consultar la pista no descuenta (RN-006)
    pg.keyboard.press("h"); pg.wait_for_timeout(80)
    rn006 = len(guardado(pg)["enCurso"]["pistasVistas"]) == 1
    pg.click("#pi-cerrar")
    registrar("RN-006", "Volver a ver la pista no descuenta otra vez", rn006)

    # CA/CP-021 paso 2: recargar la página
    pg.reload()
    pg.wait_for_selector("#btn-continuar:not([hidden])")
    captura(pg, "cacp021_paso2_tras_recargar_inicio")
    g2 = guardado(pg)
    pg.click("#btn-continuar")
    pg.wait_for_selector("#nivel.activa")
    hud = pg.inner_text("#hud-pistas")
    captura(pg, "cacp021_paso2_contador_conservado")
    paso2 = g2["enCurso"]["pistasVistas"] == [0] and estado(pg)["recogidas"] == [] and "Pistas usadas: 1" in hud

    # CA/CP-015: no se completa con piezas faltantes
    for pid in RESPUESTAS["n1"][:3]:
        examinar(pg, pid)
    examinar(pg, "altar")
    registrar("015", "Con 3 de 4 piezas no se puede completar el acertijo", pg.is_hidden("#acertijo") and "falta 1 pieza" in pg.inner_text("#mensaje"))
    examinar(pg, "e4")

    # CA/CP-004: respuesta incorrecta
    resolver(pg, "n1", ["e1", "e3", "e2", "e4"])
    pg.wait_for_timeout(100)
    retro = pg.inner_text("#ac-retro")
    captura(pg, "cacp004_respuesta_incorrecta")
    registrar("004", "Respuesta incorrecta: retroalimentación sin solución, reintento y sin descuento",
              "Aún no" in retro and "2 de 4" in retro and guardado(pg)["enCurso"]["pistasVistas"] == [0])

    # CA/CP-021 paso 3: terminar el mismo nivel
    for i in range(4):
        pg.click(f'#ac-casillas [data-casilla="{i}"]')  # vaciar casillas
    for i, pid in enumerate(RESPUESTAS["n1"]):
        pg.click(f'#ac-piezas [data-pieza="{pid}"]')
        pg.click(f'#ac-casillas [data-casilla="{i}"]')
    pg.click("#ac-comprobar")
    pg.wait_for_selector("#dialogo:not([hidden])")
    texto = pg.inner_text("#dl-texto")
    captura(pg, "cacp021_paso3_nivel1_resuelto_90")
    g3 = guardado(pg)
    paso3 = g3["niveles"]["n1"]["puntos"] == 90 and g3["niveles"]["n1"]["pistasUsadas"] == 1 and "90" in texto
    registrar("021", "Pista → recarga → terminar el mismo nivel: contador conservado y 90 puntos", paso1 and paso2 and paso3,
              f"paso1={paso1} paso2={paso2} paso3={paso3}")
    registrar("008", "Nivel 1 completado y guardado con su fragmento", g3["niveles"]["n1"]["completado"] and g3["niveles"]["n1"]["fragmento"])

    # HUD del nivel completado (demo E1): con el diálogo abierto, el HUD conserva las pistas del nivel 1 (1, 90 pts);
    # al pulsar «Ir al siguiente nivel» se reinicia para el nivel 2. Lo guardado ya apunta al nivel 2 sin pistas.
    hud_dialogo = (pg.inner_text("#hud-pistas"), pg.inner_text("#btn-pistas"))
    pg.click("#dl-botones button >> text=Ir al siguiente nivel")
    pg.wait_for_selector("#nivel.activa")
    hud_siguiente = (pg.inner_text("#hud-pistas"), pg.inner_text("#btn-pistas"))
    registrar("HUD", "El HUD conserva las pistas del nivel completado hasta «Ir al siguiente nivel»; ahí se reinicia",
              hud_dialogo == ("Pistas usadas: 1 (90 pts posibles)", "Pistas (2)")
              and hud_siguiente == ("Pistas usadas: 0 (100 pts posibles)", "Pistas (3)")
              and estado(pg)["nivel"] == "n2" and g3["enCurso"] == {"nivel": "n2", "pistasVistas": []},
              f"diálogo: {hud_dialogo[0]} · {hud_dialogo[1]} → nivel 2: {hud_siguiente[0]} · {hud_siguiente[1]}")

    # CA/CP-016: recargar y volver a intentar el nivel 1 no duplica puntos
    pg.reload()
    pg.click('#recorrido [data-nivel="n1"]')
    msg016 = pg.inner_text("#dl-texto")
    pg.click("#dl-botones button")
    registrar("016", "Recargar y reintentar un nivel completado no duplica puntos",
              "no suma puntos" in msg016 and guardado(pg)["niveles"]["n1"]["puntos"] == 90)

    # CA/CP-017: Nueva partida pide confirmación; Cancelar conserva
    pg.click("#btn-nueva")
    titulo = pg.inner_text("#dl-titulo")
    captura(pg, "cacp017_confirmar_nueva_partida")
    pg.click("#dl-botones button >> text=Cancelar")
    registrar("017", "«Nueva partida» pide confirmación y Cancelar conserva el avance",
              "nueva partida" in titulo.lower() and guardado(pg)["niveles"]["n1"]["completado"])

    # CA/CP-018: salir a mitad del nivel 2 con 2 piezas
    pg.click("#btn-continuar")
    pg.wait_for_selector("#nivel.activa")
    examinar(pg, "g8venado"); examinar(pg, "g5lagarto")
    pg.reload()
    pg.click("#btn-continuar")
    e18 = estado(pg)
    registrar("018", "Al continuar, el nivel 2 empieza desde su inicio sin piezas; nivel 1 conservado",
              e18["nivel"] == "n2" and e18["recogidas"] == [] and e18["progreso"]["niveles"]["n1"]["completado"])

    # Niveles 2 y 3 sin pistas (CA/CP-024)
    recoger_todo(pg, "n2")
    resolver(pg, "n2")
    pg.wait_for_selector("#dialogo:not([hidden])")
    pg.click("#dl-botones button")
    pg.wait_for_selector("#nivel.activa")
    recoger_todo(pg, "n3")
    resolver(pg, "n3")
    pg.wait_for_selector("#dialogo:not([hidden])")
    captura(pg, "cacp024_fragmento3")
    pg.click("#dl-botones button")
    pg.wait_for_selector("#final.activa")
    pg.wait_for_timeout(1300)
    captura(pg, "cacp024_final_lamina_reconstruida")
    gf = guardado(pg)
    total = sum(gf["niveles"][n]["puntos"] for n in RESPUESTAS)
    frag = all(gf["niveles"][n]["fragmento"] for n in RESPUESTAS)
    logros_txt = pg.inner_text("#lista-logros")
    registrar("024", "Un fragmento por nivel; los tres reconstruyen la lámina; sin puntos extra (máx. 300)",
              frag and total == 290 and "290 de 300" in pg.inner_text("#tabla-final") and "recreación ficticia" in pg.inner_text("#txt-aviso-final"))
    registrar("021-logro", "Tras usar una pista, no se obtiene el logro (d)", "✗ (d)" in logros_txt and "✓ (a)" in logros_txt)

    # CA/CP-019: partida con versión de contenido incompatible
    pg.evaluate("(() => { const p = JSON.parse(localStorage.getItem('retoMixteca.progreso')); p.versionContenido = '0.9'; p.enCurso = {nivel:'n2', pistasVistas:[]}; localStorage.setItem('retoMixteca.progreso', JSON.stringify(p)); })()")
    pg.reload()
    pg.click("#btn-continuar")
    t19 = pg.inner_text("#dl-titulo")
    captura(pg, "cacp019_partida_incompatible")
    pg.click("#dl-botones button >> text=Cancelar")
    registrar("019", "Partida incompatible: aviso y nada se borra sin confirmar", "cambió" in t19 and guardado(pg)["versionContenido"] == "0.9")

    # Registro de prueba
    pg.click("#btn-registro")
    captura(pg, "registro_de_prueba")
    registro = pg.evaluate("JSON.parse(localStorage.getItem('retoMixteca.registro'))")
    (SALIDA / "registro_eventos.json").write_text(json.dumps(registro, ensure_ascii=False, indent=2), encoding="utf-8")
    nav.close()

servidor.shutdown()
fallas = [r for r in resultados if r[1] != "APROBADA"]
lineas = ["| CA/CP | Resultado | Prueba | Detalle |", "| --- | --- | --- | --- |"] + [f"| {a} | {b} | {c} | {d} |" for a, b, c, d in resultados]
(SALIDA / "resultados.md").write_text("\n".join(lineas) + "\n", encoding="utf-8")
print(f"\n{len(resultados) - len(fallas)} de {len(resultados)} aprobadas")
sys.exit(1 if fallas else 0)
