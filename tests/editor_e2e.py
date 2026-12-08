"""Pruebas de aceptación del editor de contenido en Chromium (python tests/editor_e2e.py).

RF-009, RN-004, ERR-005, ERR-006: CA/CP-009, CA/CP-010, CA/CP-011 y CA/CP-020.
Guarda capturas, el contenido exportado y un resumen en tests/resultados_editor/.

En CA/CP-009 el juego se abre con el archivo exportado por el editor en lugar de js/contenido.js
(se intercepta la petición con page.route): el repositorio no se modifica.
Cada prueba usa un contexto de navegador nuevo (sin localStorage compartido).
"""
import functools, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "tests" / "resultados_editor"
SALIDA.mkdir(parents=True, exist_ok=True)
for f in list(SALIDA.glob("*.png")) + list(SALIDA.glob("*.js")):
    f.unlink()


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


manejador = functools.partial(Silencioso, directory=str(RAIZ))
servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), manejador)
threading.Thread(target=servidor.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{servidor.server_port}"
URL_EDITOR = BASE + "/editor/index.html"
URL_JUEGO = BASE + "/index.html"

# Respuestas del contenido publicado y la nueva del nivel 1 (casillas 2 y 3 intercambiadas).
RESPUESTAS = {"n1": ["e1", "e2", "e3", "e4"], "n2": ["g8venado", "g5lagarto", "g11agua"], "n3": ["i1", "i2", "i3"]}
RESPUESTA_NUEVA_N1 = ["e1", "e3", "e2", "e4"]
PISTA_NUEVA_N1 = "Pista nueva del editor: la ofrenda va antes de que nazca la pareja."

resultados, paso_n = [], [0]


def registrar(cacp, descripcion, ok, detalle=""):
    resultados.append((cacp, "APROBADA" if ok else "FALLÓ", descripcion, detalle))
    print(("APROBADA " if ok else "FALLÓ    ") + cacp.ljust(10) + " " + descripcion + (" → " + detalle if detalle else ""))


def captura(pg, nombre, arriba=False):
    paso_n[0] += 1
    if arriba:  # en el editor, mostrar el resultado de «Validar y guardar», que está al inicio de la página
        pg.evaluate("window.scrollTo(0, 0)")
    pg.screenshot(path=str(SALIDA / f"{paso_n[0]:02d}_{nombre}.png"))


# ---------- Editor ----------

def abrir_editor(nav):
    ctx = nav.new_context(viewport={"width": 1200, "height": 900}, accept_downloads=True)
    pg = ctx.new_page()
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL_EDITOR)
    pg.wait_for_selector("#ed-paneles [data-ruta]")
    return ctx, pg, errores


def pestana(pg, nivel):
    pg.click(f'[data-pestana="{nivel}"]')


def validar_y_guardar(pg):
    pg.click("#ed-validar")
    pg.wait_for_selector("#ed-resultado:not([hidden])")
    return pg.inner_text("#ed-resultado")


def error_en(pg, codigo, campo):
    """Texto del error mostrado para ese código y campo, o None."""
    li = pg.query_selector(f'#ed-errores li[data-codigo="{codigo}"][data-campo="{campo}"]')
    return li.inner_text() if li else None


def guardado(pg):
    return pg.evaluate("EditorMixteca.guardado()")


def publicado(pg):
    return pg.evaluate("EditorMixteca.publicado()")


def rechazo_conserva(pg):
    """Tras un rechazo: el contenido guardado es el anterior y lo exportable no incluye el cambio."""
    return guardado(pg) == publicado(pg) and pg.evaluate("EditorMixteca.textoExportado()").count('"version": "1.1"') == 1


# ---------- Juego ----------

def abrir_juego(nav, contenido_js):
    ctx = nav.new_context(viewport={"width": 1100, "height": 900})
    pg = ctx.new_page()
    pg.route("**/js/contenido.js", lambda r: r.fulfill(status=200, body=contenido_js,
                                                       content_type="text/javascript; charset=utf-8"))
    pg.goto(URL_JUEGO)
    return ctx, pg


def examinar(pg, destino):
    # Juego v0.4.0: al recoger una pieza se abre un cuadro de diálogo que bloquea al aprendiz; se cierra (tecla E)
    # antes de la siguiente acción, como haría una persona. No cambia ninguna condición de aprobación.
    if pg.is_visible("#cuadro.dialogo"):
        pg.keyboard.press("e")
        pg.wait_for_timeout(40)
    pg.evaluate(f"RetoMixteca.prueba.irA({json.dumps(destino)})")
    pg.wait_for_timeout(60)
    pg.keyboard.press("e")
    pg.wait_for_timeout(60)


def colocar(pg, orden):
    for i, pid in enumerate(orden):
        pg.click(f'#ac-piezas [data-pieza="{pid}"]')
        pg.click(f'#ac-casillas [data-casilla="{i}"]')
    pg.click("#ac-comprobar")
    pg.wait_for_timeout(100)


def progreso(pg):
    return pg.evaluate("JSON.parse(localStorage.getItem('retoMixteca.progreso'))")


with sync_playwright() as p:
    nav = p.chromium.launch()

    # ===== CA/CP-009: cambio válido (respuesta y pista) publicado; los 3 niveles siguen completables =====
    ctx, pg, errores = abrir_editor(nav)
    version_publicada = publicado(pg)["version"]
    pestana(pg, "n1")
    pg.select_option("#c-niveles-0-acertijo-respuesta-1", RESPUESTA_NUEVA_N1[1])
    pg.select_option("#c-niveles-0-acertijo-respuesta-2", RESPUESTA_NUEVA_N1[2])
    pg.fill("#c-niveles-0-acertijo-pistas-0", PISTA_NUEVA_N1)
    msg = validar_y_guardar(pg)
    captura(pg, "cacp009_editor_cambio_guardado", arriba=True)
    g = guardado(pg)
    guardado_ok = ("válido y guardado" in msg and g["version"] == "1.2"
                   and g["niveles"][0]["acertijo"]["respuesta"] == RESPUESTA_NUEVA_N1
                   and g["niveles"][0]["acertijo"]["pistas"][0] == PISTA_NUEVA_N1)
    with pg.expect_download() as descarga:
        pg.click("#ed-exportar")
    archivo = SALIDA / "contenido_exportado.js"
    descarga.value.save_as(str(archivo))
    exportado_js = archivo.read_text(encoding="utf-8")
    ctx.close()

    # Partida completa con el contenido exportado.
    ctx, pg = abrir_juego(nav, exportado_js)
    version_vista = pg.inner_text("#version")
    pg.click("#btn-nueva")
    pg.wait_for_selector("#nivel.activa")
    for pid in RESPUESTAS["n1"]:
        examinar(pg, pid)
    examinar(pg, "altar")
    pg.wait_for_selector("#acertijo:not([hidden])")
    colocar(pg, RESPUESTAS["n1"])                       # respuesta anterior
    retro_anterior = pg.inner_text("#ac-retro")
    captura(pg, "cacp009_juego_respuesta_anterior_rechazada")
    anterior_rechazada = "Aún no" in retro_anterior and not (progreso(pg) or {}).get("niveles", {}).get("n1", {}).get("completado")
    for i in range(len(RESPUESTAS["n1"])):
        pg.click(f'#ac-casillas [data-casilla="{i}"]')  # vaciar casillas
    colocar(pg, RESPUESTA_NUEVA_N1)                     # respuesta nueva
    pg.wait_for_selector("#dialogo:not([hidden])")
    captura(pg, "cacp009_juego_respuesta_nueva_aceptada")
    nueva_aceptada = progreso(pg)["niveles"]["n1"]["completado"] and progreso(pg)["niveles"]["n1"]["puntos"] == 100
    pg.click("#dl-botones button")
    for nivel in ("n2", "n3"):
        pg.wait_for_selector("#nivel.activa")
        for pid in RESPUESTAS[nivel]:
            examinar(pg, pid)
        examinar(pg, "altar")
        pg.wait_for_selector("#acertijo:not([hidden])")
        colocar(pg, RESPUESTAS[nivel])
        pg.wait_for_selector("#dialogo:not([hidden])")
        pg.click("#dl-botones button")
    pg.wait_for_selector("#final.activa")
    pg.wait_for_timeout(1300)
    captura(pg, "cacp009_juego_final_300")
    pf = progreso(pg)
    total = sum(pf["niveles"][n]["puntos"] for n in RESPUESTAS)
    completables = all(pf["niveles"][n]["completado"] for n in RESPUESTAS) and total == 300 and "300 de 300" in pg.inner_text("#tabla-final")
    ctx.close()

    # La pista nueva se ve en el juego (partida aparte, para no descontar puntos en la anterior).
    ctx, pg = abrir_juego(nav, exportado_js)
    pg.click("#btn-nueva")
    pg.wait_for_selector("#nivel.activa")
    pg.keyboard.press("h")
    pg.click("#pi-pedir")
    pg.wait_for_timeout(80)
    pista_vista = PISTA_NUEVA_N1 in pg.inner_text("#lista-pistas")
    captura(pg, "cacp009_juego_pista_nueva")
    ctx.close()

    registrar("009", "Cambio válido (respuesta y pista) guardado, exportado y publicado; los 3 niveles siguen completables",
              guardado_ok and "contenido 1.2" in version_vista and anterior_rechazada and nueva_aceptada and completables and pista_vista and not errores,
              f"guardado={guardado_ok} versión «{version_vista}» anterior_rechazada={anterior_rechazada} "
              f"nueva_aceptada={nueva_aceptada} total={total} pista_vista={pista_vista}")

    # ===== CA/CP-010: acertijo sin respuesta correcta → rechazo =====
    ctx, pg, errores = abrir_editor(nav)
    pestana(pg, "n2")
    pg.select_option("#c-niveles-1-acertijo-respuesta-1", "")
    msg = validar_y_guardar(pg)
    err = error_en(pg, "ERR-005", "n2.acertijo.respuesta[1]")
    captura(pg, "cacp010_sin_respuesta_rechazado", arriba=True)
    marcado = pg.evaluate("document.getElementById('c-niveles-1-acertijo-respuesta-1').classList.contains('invalido')")
    registrar("010", "Acertijo sin respuesta correcta: ERR-005 con campo y motivo; no se guarda y se conserva el anterior",
              bool(err) and "Campo: n2.acertijo.respuesta[1]" in err and "Motivo:" in err and "No se guardó" in msg
              and marcado and rechazo_conserva(pg) and not errores,
              (err or "sin ERR-005").split("Motivo: ")[-1])
    ctx.close()

    # ===== CA/CP-011: recurso (imagen) sin fuente → rechazo; al completar la procedencia se guarda =====
    ctx, pg, errores = abrir_editor(nav)
    pestana(pg, "n1")
    pg.click('[data-panel="n1"] button:text-is("Agregar recurso")')
    pg.fill("#c-niveles-0-recursos-0-texto", "Ilustración del árbol de origen")
    pg.fill("#c-niveles-0-recursos-0-imagen", "img/arbol.png")
    pg.fill("#c-niveles-0-recursos-0-permiso", "Ilustración propia del equipo")
    pg.select_option("#c-niveles-0-recursos-0-tipo", "adaptacion")
    msg = validar_y_guardar(pg)
    err = error_en(pg, "ERR-006", "n1.recursos[0].fuente")
    captura(pg, "cacp011_recurso_sin_fuente_rechazado", arriba=True)
    rechazado = bool(err) and "No se guardó" in msg and rechazo_conserva(pg) and len(pg.query_selector_all("#ed-errores li")) == 1
    pg.fill("#c-niveles-0-recursos-0-fuente", "Equipo V, 2026")    # recuperación: se completa la procedencia
    msg2 = validar_y_guardar(pg)
    recurso = (guardado(pg)["niveles"][0]["recursos"] or [{}])[0]
    recuperado = "válido y guardado" in msg2 and recurso.get("fuente") == "Equipo V, 2026"
    registrar("011", "Recurso sin fuente: ERR-006 y no se guarda; al completar la procedencia se guarda",
              rechazado and recuperado and not errores,
              f"rechazado={rechazado} recuperado={recuperado} · " + (err or "sin ERR-006").split("Motivo: ")[-1])
    ctx.close()

    # ===== CA/CP-020: el acertijo usa una pieza inexistente → rechazo =====
    ctx, pg, errores = abrir_editor(nav)
    pestana(pg, "n1")
    pg.click('[data-panel="n1"] tr:has(#c-niveles-0-piezas-3-id) button:text-is("Quitar")')   # quitar e4, que la respuesta usa
    msg = validar_y_guardar(pg)
    err = error_en(pg, "ERR-005", "n1.acertijo.respuesta[3]")
    captura(pg, "cacp020_pieza_inexistente_rechazado", arriba=True)
    opcion = pg.inner_text("#c-niveles-0-acertijo-respuesta-3 option:checked")
    registrar("020", "Respuesta con una pieza inexistente: ERR-005 con campo y motivo; no se guarda y se conserva el anterior",
              bool(err) and "e4" in err and "e4 (no existe)" in opcion and "No se guardó" in msg
              and rechazo_conserva(pg) and len(guardado(pg)["niveles"][0]["piezas"]) == 4 and not errores,
              (err or "sin ERR-005").split("Motivo: ")[-1])
    ctx.close()

    # ===== E5 (FUE-018): tras un rechazo, al volver a abrir el editor se ve la última versión válida guardada =====
    PISTA_E5 = "Pista guardada antes del rechazo (E5)."
    ctx, pg, errores = abrir_editor(nav)                 # contexto nuevo: localStorage vacío
    ctx.on("page", lambda pagina: pagina.on("dialog", lambda d: d.accept()))
    pg.on("dialog", lambda d: d.accept())                # aviso de salida (beforeunload) al recargar
    pestana(pg, "n1")
    pg.fill("#c-niveles-0-acertijo-pistas-1", PISTA_E5)
    msg = validar_y_guardar(pg)
    guardo = "válido y guardado" in msg and guardado(pg)["version"] == "1.2" and (pg.evaluate("EditorMixteca.almacenado()") or {}).get("version") == "1.2"
    # Cambio inválido con ERR-005 (casilla vacía) y ERR-006 (recurso sin fuente): se rechaza
    pestana(pg, "n2")
    pg.select_option("#c-niveles-1-acertijo-respuesta-0", "")
    pestana(pg, "n3")
    pg.click('[data-panel="n3"] button:text-is("Agregar recurso")')
    pg.fill("#c-niveles-2-recursos-0-texto", "Fachada"); pg.fill("#c-niveles-2-recursos-0-imagen", "img/fachada.png")
    pg.fill("#c-niveles-2-recursos-0-permiso", "Propia"); pg.select_option("#c-niveles-2-recursos-0-tipo", "hecho")
    msg = validar_y_guardar(pg)
    rechazo = ("No se guardó" in msg and bool(error_en(pg, "ERR-005", "n2.acertijo.respuesta[0]"))
               and bool(error_en(pg, "ERR-006", "n3.recursos[0].fuente"))
               and pg.evaluate("EditorMixteca.almacenado()")["version"] == "1.2"
               and pg.evaluate("EditorMixteca.almacenado()")["contenido"]["niveles"][1]["acertijo"]["respuesta"][0] == "g8venado")
    captura(pg, "e5_rechazo_tras_guardar", arriba=True)

    def recuperada(p):
        """El editor muestra la versión 1.2 guardada, con la pista nueva y sin el cambio rechazado."""
        p.wait_for_selector("#ed-paneles [data-ruta]")
        g = p.evaluate("EditorMixteca.guardado()")
        p.click('[data-pestana="n1"]')
        return (not p.is_hidden("#ed-recuperado") and "1.2" in p.inner_text("#ed-recuperado")
                and p.get_attribute("#ed-recuperado", "data-tipo") == "recuperada"
                and "Guardado: 1.2" in p.inner_text("#ed-estado") and g["version"] == "1.2"
                and p.input_value("#c-niveles-0-acertijo-pistas-1") == PISTA_E5
                and g["niveles"][1]["acertijo"]["respuesta"][0] == "g8venado" and g["niveles"][2]["recursos"] == [])

    pg.reload()                                          # recargar
    tras_recargar = recuperada(pg)
    captura(pg, "e5_recuperada_tras_recargar", arriba=True)
    pg.close()                                           # cerrar y volver a abrir el editor
    pg = ctx.new_page()
    pg.goto(URL_EDITOR)
    tras_reabrir = recuperada(pg)
    # Si el contenido publicado cambió, la versión guardada no se carga sola y se avisa
    pg.evaluate("(() => { const l = JSON.parse(localStorage.getItem('retoMixteca.editor')); l.base = '0.9'; localStorage.setItem('retoMixteca.editor', JSON.stringify(l)); })()")
    pg.close()
    pg = ctx.new_page()
    pg.goto(URL_EDITOR)
    pg.wait_for_selector("#ed-paneles [data-ruta]")
    otra_base = (pg.get_attribute("#ed-recuperado", "data-tipo") == "otra_base" and "No se cargó" in pg.inner_text("#ed-recuperado")
                 and guardado(pg) == publicado(pg) and not pg.is_hidden("#ed-olvidar"))
    captura(pg, "e5_publicado_cambio_no_se_carga", arriba=True)
    registrar("E5", "Tras un rechazo, al recargar o reabrir el editor se ve la última versión válida guardada (1.2); si cambió el publicado, se avisa y no se carga",
              guardo and rechazo and tras_recargar and tras_reabrir and otra_base and not errores,
              f"guardó={guardo} rechazo={rechazo} recargar={tras_recargar} reabrir={tras_reabrir} publicado_cambió={otra_base}")
    ctx.close()

    nav.close()

servidor.shutdown()
fallas = [r for r in resultados if r[1] != "APROBADA"]
lineas = ["| CA/CP | Resultado | Prueba | Detalle |", "| --- | --- | --- | --- |"] + [f"| {a} | {b} | {c} | {d} |" for a, b, c, d in resultados]
(SALIDA / "resultados.md").write_text("\n".join(lineas) + "\n", encoding="utf-8")
print(f"\n{len(resultados) - len(fallas)} de {len(resultados)} aprobadas")
sys.exit(1 if fallas else 0)
