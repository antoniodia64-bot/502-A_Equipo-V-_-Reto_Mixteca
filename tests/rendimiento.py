"""Medición de rendimiento frente a REN-001 y REN-002 (CA/CP-022 y CA/CP-023).

    python tests/rendimiento.py --conexion "Wi-Fi de casa, plan de 50 Mbps"

Usa Google Chrome instalado (channel="chrome") sobre el juego publicado en GitHub Pages.
Cada ejecución abre un contexto de navegador nuevo (perfil vacío) y desactiva la caché con
Network.setCacheDisabled, de modo que todos los archivos se descargan de la red.
El juego no se modifica: la medición se instala desde fuera con page.evaluate.

Cómo se mide (todos los tiempos con el reloj del navegador, performance.now(), en milisegundos):

REN-001 · carga inicial (meta ≤ 10 s por carga, 5 cargas)
    Inicio: el comienzo de la navegación (origen de performance.now(), Navigation Timing).
    Fin: el primer cuadro (requestAnimationFrame) en que la pantalla de inicio está lista para usarse:
    #inicio visible y activa, botón «Nueva partida» visible y habilitado, versión escrita en pantalla
    (lo último que hace la inicialización del juego) y window.RetoMixteca disponible.

REN-002 · interacciones del nivel 1 (meta ≤ 1 s por interacción, 5 ejecuciones)
    Inicio: la marca de tiempo (event.timeStamp) del primer evento de entrada real de la acción
    (keydown o mousedown), capturado en fase de captura antes de que el juego lo procese.
    Fin: el resultado ya está en pantalla. Se revisa en cada cuadro si apareció el resultado esperado;
    cuando aparece se espera al siguiente cuadro y a una tarea más (requestAnimationFrame + setTimeout 0),
    que es cuando el navegador ya lo pintó.
    Las acciones son teclas y clics reales de Playwright. RetoMixteca.prueba.irA solo coloca al aprendiz
    junto a un objeto antes de la acción y no forma parte del tiempo medido.
"""
import argparse, datetime, json, pathlib, platform, subprocess, sys, time
from playwright.sync_api import sync_playwright

URL_PAGES = "https://antoniodia64-bot.github.io/502-A_Equipo-V-_-Reto_Mixteca/"
EJECUCIONES = 5
META_CARGA_MS = 10_000      # REN-001
META_INTERACCION_MS = 1_000  # REN-002
LIMITE_ESPERA_MS = 15_000    # si no aparece el resultado en este tiempo, la interacción se registra como no cumplida

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "tests" / "resultados_rendimiento"

RESPUESTA_N1 = ["e1", "e2", "e3", "e4"]
ORDEN_INCORRECTO_N1 = ["e1", "e3", "e2", "e4"]

LISTA_INICIO = """() => {
  const inicio = document.getElementById('inicio');
  const nueva = document.getElementById('btn-nueva');
  const version = document.getElementById('version');
  const listo = window.RetoMixteca && inicio && inicio.classList.contains('activa')
    && nueva && nueva.offsetParent !== null && !nueva.disabled
    && version && version.textContent.trim() !== '';
  return listo ? performance.now() : false;
}"""

# Una acción puede tener varios resultados visibles (por ejemplo «¡Correcto!» y, después, el aviso de nivel
# completado); todos se miden desde el mismo evento de entrada.
MEDIDOR = """() => {
  if (window.__ren) return;
  const ren = window.__ren = { t0: null, t1: [], esperando: false };
  const inicio = (e) => { if (ren.esperando && ren.t0 === null) ren.t0 = e.timeStamp; };
  window.addEventListener('keydown', inicio, true);
  window.addEventListener('mousedown', inicio, true);
  ren.armar = (condiciones) => {
    ren.t0 = null; ren.t1 = condiciones.map(() => null); ren.esperando = true;
    condiciones.forEach((condicion, k) => {
      const listo = new Function('return (' + condicion + ');');
      const cuadro = () => {
        let ok = false;
        try { ok = ren.t0 !== null && listo(); } catch (e) { ok = false; }
        if (ok) requestAnimationFrame(() => setTimeout(() => { ren.t1[k] = performance.now(); }, 0));
        else requestAnimationFrame(cuadro);
      };
      requestAnimationFrame(cuadro);
    });
  };
}"""


def powershell(cmd):
    try:
        r = subprocess.run(["powershell", "-NoProfile", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + cmd],
                           capture_output=True, text=True, encoding="utf-8", timeout=60)
        return r.stdout.strip()
    except Exception as e:  # noqa: BLE001
        return f"(no disponible: {e.__class__.__name__})"


def entorno(navegador, conexion_manual):
    """PEN-012: entorno de prueba. No se registran nombre del equipo ni del usuario."""
    datos = json.loads(powershell(
        "$os=Get-CimInstance Win32_OperatingSystem; $cpu=Get-CimInstance Win32_Processor; $cs=Get-CimInstance Win32_ComputerSystem;"
        "$dv=Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion';"
        "$red=Get-NetAdapter | Where-Object Status -eq 'Up' | Select-Object -First 1;"
        "$bat=Get-CimInstance Win32_Battery;"
        "[pscustomobject]@{"
        " so=\"$($os.Caption) $($dv.DisplayVersion) (compilación $($os.BuildNumber).$($dv.UBR), $($os.OSArchitecture))\";"
        " equipo=\"$($cs.Manufacturer) $($cs.Model)\";"
        " procesador=\"$($cpu.Name.Trim()) ($($cpu.NumberOfCores) núcleos, $($cpu.NumberOfLogicalProcessors) hilos)\";"
        " ram=\"$([math]::Round($cs.TotalPhysicalMemory/1GB,1)) GB\";"
        " red=\"$($red.InterfaceDescription), enlace $($red.LinkSpeed)\";"
        " alimentacion=$(if ($bat) { if ($bat.BatteryStatus -eq 2) { \"conectado a corriente (batería $($bat.EstimatedChargeRemaining)%)\" } else { \"con batería ($($bat.EstimatedChargeRemaining)%)\" } } else { 'equipo de escritorio' });"
        " energia=((powercfg /getactivescheme) -replace '.*\\((.*)\\).*','$1')"
        "} | ConvertTo-Json -Compress") or "{}")
    datos["navegador"] = f"Google Chrome {navegador.version} (channel=\"chrome\", ventana visible, perfil temporal)"
    datos["conexion"] = conexion_manual or "(no indicada)"
    datos["python"] = platform.python_version()
    return datos


def nuevo_contexto(nav):
    ctx = nav.new_context(viewport={"width": 1280, "height": 900})
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    return ctx, pg


def recursos_red(pg):
    """Cuántos archivos del juego se descargaron de la red (transferSize > 0) y cuántos hubo."""
    return pg.evaluate("""() => {
      const r = performance.getEntriesByType('resource').filter(e => e.name.includes('github.io'));
      const nav = performance.getEntriesByType('navigation')[0];
      const todos = [nav].concat(r);
      return { total: todos.length, de_red: todos.filter(e => e.transferSize > 0).length,
               bytes: todos.reduce((s, e) => s + (e.transferSize || 0), 0) };
    }""")


# ---------------- REN-001 ----------------

def medir_carga(nav, url):
    ctx, pg = nuevo_contexto(nav)
    pg.goto(url, wait_until="commit")
    listo = pg.wait_for_function(LISTA_INICIO, polling="raf", timeout=LIMITE_ESPERA_MS * 4).json_value()
    nav_t = pg.evaluate("""() => { const n = performance.getEntriesByType('navigation')[0];
      return { respuesta_html: n.responseEnd, dom_listo: n.domContentLoadedEventEnd, load: n.loadEventEnd }; }""")
    pg.wait_for_load_state("load")
    red = recursos_red(pg)
    ctx.close()
    return {"lista_ms": round(listo, 1), **{k: round(v, 1) for k, v in nav_t.items()}, "recursos": red}


# ---------------- REN-002 ----------------

class Medidor:
    def __init__(self, pg):
        self.pg = pg
        self.medidas = []
        pg.evaluate(MEDIDOR)

    def medir(self, interaccion, detalle, condicion, accion, otros=()):
        """Mide una acción. otros: [(interaccion, detalle, condicion)] resultados adicionales de la misma acción."""
        resultados = [(interaccion, detalle, condicion)] + list(otros)
        self.pg.evaluate("c => window.__ren.armar(c)", [r[2] for r in resultados])
        accion()
        try:
            self.pg.wait_for_function("() => window.__ren.t1.every(t => t !== null)", timeout=LIMITE_ESPERA_MS)
        except Exception:  # noqa: BLE001
            pass
        t0, t1 = self.pg.evaluate("() => [window.__ren.t0, window.__ren.t1]")
        for (i, d, _), fin in zip(resultados, t1):
            ms = round(fin - t0, 1) if (t0 is not None and fin is not None) else None
            self.medidas.append({"interaccion": i, "detalle": d, "ms": ms})


def ir_a(pg, destino):
    # Juego v0.4.0: al recoger una pieza se abre un cuadro de diálogo que bloquea al aprendiz. Se cierra (tecla E) antes
    # de ir al siguiente objeto, como haría una persona; este cierre no se mide.
    if pg.is_visible("#cuadro.dialogo"):
        pg.keyboard.press("e")
        pg.wait_for_timeout(100)
    pg.evaluate(f"RetoMixteca.prueba.irA({json.dumps(destino)})")
    pg.wait_for_timeout(100)


def ejecutar_nivel1(nav, url):
    ctx, pg = nuevo_contexto(nav)
    pg.goto(url)
    pg.wait_for_function(LISTA_INICIO, polling="raf", timeout=LIMITE_ESPERA_MS * 4)
    m = Medidor(pg)
    visible = "!document.getElementById('{}').hidden"

    m.medir("iniciar nivel", "clic en «Nueva partida» → nivel 1 en pantalla",
            "document.getElementById('nivel').classList.contains('activa')", lambda: pg.click("#btn-nueva"))
    pg.wait_for_timeout(300)

    for tecla, eje in (("ArrowRight", "x"), ("ArrowDown", "y")):
        p0 = pg.evaluate(f"RetoMixteca.prueba.posicion().{eje}")
        m.medir("moverse", f"tecla {tecla} → el aprendiz se desplaza",
                f"RetoMixteca.prueba.posicion().{eje} !== {p0}", lambda t=tecla: pg.keyboard.down(t))
        pg.wait_for_timeout(150)
        pg.keyboard.up(tecla)
        pg.wait_for_timeout(150)

    for k, pid in enumerate(RESPUESTA_N1, start=1):
        ir_a(pg, pid)
        m.medir("recoger pieza", f"tecla E junto a {pid} → contador «Piezas: {k}/4»",
                f"document.getElementById('hud-piezas').textContent.includes('{k}/4')", lambda: pg.keyboard.press("e"))

    ir_a(pg, "altar")
    m.medir("abrir acertijo", "tecla E junto al códice → acertijo en pantalla", visible.format("acertijo"),
            lambda: pg.keyboard.press("e"))

    m.medir("pedir pista", "clic en «Pedir pista» → panel de pistas abierto", visible.format("pistas"),
            lambda: pg.click("#ac-pista"))
    m.medir("pedir pista", "clic en «Pedir pista nueva» → la pista aparece en la lista",
            "document.querySelectorAll('#lista-pistas li').length >= 1", lambda: pg.click("#pi-pedir"))
    pg.click("#pi-cerrar")

    def colocar(orden, etiqueta):
        for i, pid in enumerate(orden):
            m.medir("colocar pieza", f"{etiqueta}: clic en la pieza {pid} → queda seleccionada",
                    f"document.querySelector('#ac-piezas [data-pieza=\"{pid}\"]').classList.contains('elegida')",
                    lambda p=pid: pg.click(f'#ac-piezas [data-pieza="{p}"]'))
            m.medir("colocar pieza", f"{etiqueta}: clic en la casilla {i + 1} → la pieza aparece en ella",
                    f"document.querySelector('#ac-casillas [data-casilla=\"{i}\"]').classList.contains('llena')",
                    lambda c=i: pg.click(f'#ac-casillas [data-casilla="{c}"]'))

    colocar(ORDEN_INCORRECTO_N1, "orden incorrecto")
    m.medir("comprobar", "clic en «Comprobar» con orden incorrecto → retroalimentación en pantalla",
            "document.getElementById('ac-retro').textContent.includes('Aún no')", lambda: pg.click("#ac-comprobar"))
    for i in range(len(RESPUESTA_N1)):
        pg.click(f'#ac-casillas [data-casilla="{i}"]')  # vaciar casillas (no se mide)
    colocar(RESPUESTA_N1, "orden correcto")
    # El juego muestra «¡Correcto!» al instante y el aviso de nivel completado tras una pausa fija de 500 ms
    # (setTimeout en completarNivel). Se miden los dos desde el mismo clic.
    m.medir("comprobar", "clic en «Comprobar» con orden correcto → «¡Correcto!» en pantalla",
            "document.getElementById('ac-retro').textContent === '¡Correcto!'", lambda: pg.click("#ac-comprobar"),
            otros=[("comprobar", "clic en «Comprobar» con orden correcto → aviso de nivel completado (incluye la pausa de 500 ms del juego)",
                    visible.format("dialogo"))])

    completado = pg.evaluate("JSON.parse(localStorage.getItem('retoMixteca.progreso')).niveles.n1.completado")
    red = recursos_red(pg)
    ctx.close()
    return {"medidas": m.medidas, "nivel1_completado": completado, "recursos": red}


# ---------------- Informe ----------------

def cumple(ok):
    return "Sí" if ok else "No"


def informe(ent, cargas, ejecuciones, url, inicio):
    L = [f"# Rendimiento · REN-001 y REN-002 (CA/CP-022 y CA/CP-023)", "",
         f"Medición del {inicio:%Y-%m-%d %H:%M} sobre el juego publicado: {url}", "",
         "## Entorno de prueba (PEN-012)", "",
         "Los resultados valen para este entorno y no se generalizan a otros equipos.", "",
         "| Elemento | Valor |", "| --- | --- |"]
    nombres = {"so": "Sistema operativo", "equipo": "Equipo", "procesador": "Procesador", "ram": "Memoria RAM",
               "navegador": "Navegador", "red": "Adaptador de red", "conexion": "Conexión", "alimentacion": "Alimentación",
               "energia": "Plan de energía de Windows", "python": "Python (Playwright)"}
    L += [f"| {nombres[k]} | {ent.get(k, '')} |" for k in nombres]
    L += ["", "Cada ejecución usa un perfil de Chrome nuevo y la caché desactivada (Network.setCacheDisabled).", ""]

    L += ["## REN-001 · Carga inicial (CA/CP-022)", "",
          f"Meta: cada carga inicial ≤ {META_CARGA_MS / 1000:.0f} s, desde que inicia la navegación hasta que la pantalla de inicio está lista para usarse.", "",
          "| Carga | Tiempo hasta pantalla lista | HTML recibido | DOM listo | Archivos descargados de la red | Meta | Cumple |",
          "| --- | --- | --- | --- | --- | --- | --- |"]
    for i, c in enumerate(cargas, 1):
        r = c["recursos"]
        L.append(f"| {i} | **{c['lista_ms'] / 1000:.2f} s** | {c['respuesta_html'] / 1000:.2f} s | {c['dom_listo'] / 1000:.2f} s | "
                 f"{r['de_red']} de {r['total']} ({r['bytes'] / 1024:.0f} KB) | ≤ 10 s | {cumple(c['lista_ms'] <= META_CARGA_MS)} |")
    tiempos = [c["lista_ms"] for c in cargas]
    ok1 = all(t <= META_CARGA_MS for t in tiempos)
    L += ["", f"**Resultado REN-001: {'cumple' if ok1 else 'no cumple'}.** Máximo {max(tiempos) / 1000:.2f} s; "
              f"mínimo {min(tiempos) / 1000:.2f} s; promedio {sum(tiempos) / len(tiempos) / 1000:.2f} s.", ""]

    L += ["## REN-002 · Interacciones del nivel 1 (CA/CP-023)", "",
          f"Meta: cada interacción medida ≤ {META_INTERACCION_MS / 1000:.0f} s, desde la acción del jugador hasta que la pantalla muestra el resultado.", "",
          "| Ejecución | Interacciones medidas | Máximo | Interacción del máximo | Nivel 1 completado | Meta | Cumple |",
          "| --- | --- | --- | --- | --- | --- | --- |"]
    ok2 = True
    for i, e in enumerate(ejecuciones, 1):
        med = e["medidas"]
        fallidas = [x for x in med if x["ms"] is None]
        peor = max((x for x in med if x["ms"] is not None), key=lambda x: x["ms"])
        ok = not fallidas and peor["ms"] <= META_INTERACCION_MS and e["nivel1_completado"]
        ok2 = ok2 and ok
        L.append(f"| {i} | {len(med)}{f' ({len(fallidas)} sin respuesta)' if fallidas else ''} | **{peor['ms']:.0f} ms** | "
                 f"{peor['interaccion']}: {peor['detalle']} | {cumple(e['nivel1_completado'])} | ≤ 1 s | {cumple(ok)} |")
    L += ["", f"**Resultado REN-002: {'cumple' if ok2 else 'no cumple'}.**", "",
          "### Máximo por tipo de interacción (ms)", "",
          "| Interacción | " + " | ".join(f"Ejec. {i}" for i in range(1, len(ejecuciones) + 1)) + " |",
          "| --- |" + " --- |" * len(ejecuciones)]
    tipos = list(dict.fromkeys(x["interaccion"] for x in ejecuciones[0]["medidas"]))
    for t in tipos:
        fila = []
        for e in ejecuciones:
            vals = [x["ms"] for x in e["medidas"] if x["interaccion"] == t]
            fila.append("sin respuesta" if None in vals else f"{max(vals):.0f}")
        L.append(f"| {t} | " + " | ".join(fila) + " |")
    L += ["", "Todos los valores de cada interacción están en `datos.json`.", "",
          "## Cómo se mide", "",
          "- **Reloj:** `performance.now()` del navegador, en milisegundos. No incluye el tiempo de comunicación entre Playwright y Chrome.",
          "- **REN-001:** el inicio es el comienzo de la navegación (origen de Navigation Timing). El fin es el primer cuadro en que la pantalla de inicio está "
          "lista para usarse: pantalla de inicio activa, botón «Nueva partida» visible y habilitado, versión escrita en pantalla (último paso de la "
          "inicialización del juego) y `window.RetoMixteca` disponible.",
          "- **REN-002:** el inicio es la marca de tiempo del primer evento real de la acción (`keydown` o `mousedown`), capturado antes de que el juego lo "
          "procese. El fin es cuando el resultado ya se pintó: se revisa en cada cuadro si apareció el resultado esperado y, cuando aparece, se espera "
          "al siguiente cuadro (`requestAnimationFrame` + `setTimeout 0`). En los clics se mide desde `mousedown`, antes del `click` al que responde el "
          "juego, así que el tiempo nunca es menor que el real.",
          "- **Sin caché:** perfil nuevo en cada ejecución y caché desactivada; la columna «Archivos descargados de la red» lo comprueba con Resource Timing.",
          "- **Acciones reales:** teclas y clics de Playwright. `RetoMixteca.prueba.irA` solo coloca al aprendiz junto a un objeto antes de medir.", ""]
    return "\n".join(L), ok1, ok2


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=URL_PAGES)
    ap.add_argument("--conexion", default="", help="Descripción de la conexión a internet (PEN-012)")
    args = ap.parse_args()

    SALIDA.mkdir(parents=True, exist_ok=True)
    inicio = datetime.datetime.now()
    with sync_playwright() as p:
        nav = p.chromium.launch(channel="chrome", headless=False)
        ent = entorno(nav, args.conexion)
        print("Entorno:", json.dumps(ent, ensure_ascii=False, indent=2))

        cargas = []
        for i in range(1, EJECUCIONES + 1):
            c = medir_carga(nav, args.url)
            cargas.append(c)
            print(f"REN-001 carga {i}: {c['lista_ms'] / 1000:.2f} s (archivos de red {c['recursos']['de_red']}/{c['recursos']['total']})")

        ejecuciones = []
        for i in range(1, EJECUCIONES + 1):
            e = ejecutar_nivel1(nav, args.url)
            ejecuciones.append(e)
            validas = [x for x in e["medidas"] if x["ms"] is not None]
            peor = max(validas, key=lambda x: x["ms"])
            sin = len(e["medidas"]) - len(validas)
            print(f"REN-002 ejecución {i}: {len(e['medidas'])} interacciones, máximo {peor['ms']:.0f} ms "
                  f"({peor['interaccion']}: {peor['detalle']}){f', {sin} sin respuesta' if sin else ''}; nivel completado={e['nivel1_completado']}")
        nav.close()

    md, ok1, ok2 = informe(ent, cargas, ejecuciones, args.url, inicio)
    (SALIDA / "resultados.md").write_text(md, encoding="utf-8")
    datos = {"fecha": inicio.isoformat(timespec="seconds"), "url": args.url, "entorno": ent,
             "metas_ms": {"REN-001": META_CARGA_MS, "REN-002": META_INTERACCION_MS},
             "REN-001": cargas, "REN-002": ejecuciones, "cumple": {"REN-001": ok1, "REN-002": ok2}}
    (SALIDA / "datos.json").write_text(json.dumps(datos, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nREN-001: {'cumple' if ok1 else 'no cumple'} · REN-002: {'cumple' if ok2 else 'no cumple'}")
    sys.exit(0 if ok1 and ok2 else 1)


if __name__ == "__main__":
    main()
