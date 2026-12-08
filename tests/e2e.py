"""Pruebas de extremo a extremo en Chromium (python tests/e2e.py).

Ejecuta CA/CP-021 tal como lo pidió el cliente (pista, recarga, terminar el mismo nivel)
y otras pruebas del SRS. Guarda capturas y un resumen en tests/resultados/.
El apoyo RetoMixteca.prueba.irA solo coloca al aprendiz junto a un objeto;
recoger, abrir el códice, pedir pistas, colocar piezas y comprobar se hacen con teclas y clics reales.
"""
import functools, http.server, json, math, pathlib, re, sys, threading, time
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


def cerrar_cuadro(pg):
    # v0.4.0: al recoger una pieza o leer una estela se abre un cuadro de diálogo que bloquea al aprendiz.
    # Como haría una persona, se cierra (tecla E) antes de la siguiente acción. No cambia ninguna condición de aprobación.
    if pg.is_visible("#cuadro.dialogo"):
        pg.keyboard.press("e")
        pg.wait_for_timeout(40)


def examinar(pg, destino):
    cerrar_cuadro(pg)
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
    cerrar_cuadro(pg)
    pg.keyboard.press("h")
    pg.click("#pi-pedir")
    pg.wait_for_timeout(80)


# ---------- v0.4.0 · zonas por las que se camina ----------
# Lo que se ve en pantalla (js/dibujo.js): el borde interior de la raya roja del marco y el borde inferior de la raya
# del horizonte. El aprendiz (todo su dibujo) debe quedar dentro del marco y debajo del horizonte.
MARCO_IZQ, MARCO_DER, MARCO_ABAJO = 17.5, 942.5, 542.5   # strokeRect(16, 16, 928, 528), grosor 3
LINEA_HORIZONTE = 89.5                                    # raya en y = 88, grosor 3
SOMBRA = (16 * 1.35, 13 * 1.35, 4 * 1.35)                 # sombra del aprendiz: centro bajo él y radios (dibujo.js)

# Mide el dibujo real del aprendiz (4 direcciones, todas las fases del paso): cuánto ocupa alrededor de su centro.
MEDIR_JS = """() => { const r = {arriba: 0, abajo: 0, izq: 0, der: 0};
  for (const d of ['abajo', 'arriba', 'izquierda', 'derecha']) for (let f = 0; f < 6.3; f += 0.35) for (const c of [false, true]) {
    const cv = document.createElement('canvas'); cv.width = 120; cv.height = 140; const x = cv.getContext('2d');
    Dibujo.aprendiz(x, 60, 80, d, f, c);
    const px = x.getImageData(0, 0, 120, 140).data;
    for (let j = 0; j < 140; j++) for (let i = 0; i < 120; i++) if (px[(j * 120 + i) * 4 + 3] > 20) {
      r.arriba = Math.max(r.arriba, 80 - j); r.abajo = Math.max(r.abajo, j + 1 - 80);
      r.izq = Math.max(r.izq, 60 - i); r.der = Math.max(r.der, i + 1 - 60); } }
  return r; }"""

# Graba la posición del aprendiz en cada cuadro mientras se mantienen teclas reales.
GRABAR_JS = """() => { window.__pos = []; window.__grabar = true;
  (function g() { window.__pos.push(RetoMixteca.prueba.posicion()); if (window.__grabar) requestAnimationFrame(g); })(); }"""
PARAR_JS = "() => { window.__grabar = false; return window.__pos; }"

# Planifica el siguiente tramo recto (8 direcciones) para llegar caminando a un objeto: búsqueda en anchura sobre la
# misma función del juego que decide por dónde se camina (Mapa.de(nivel).libre). Llega cuando el objeto queda a menos
# de «alcance» y es el más cercano (el que el juego examinaría con E).
PLAN_JS = """({destino, alcance, paso}) => {
  const est = RetoMixteca.estado(), nivel = CONTENIDO.niveles.find(n => n.id === est.nivel), mapa = Mapa.de(nivel);
  const p0 = RetoMixteca.prueba.posicion();
  const objs = nivel.piezas.filter(p => !est.recogidas.includes(p.id)).map(p => ({clave: p.id, x: p.x, y: p.y}))
    .concat(nivel.estelas.map((e, i) => ({clave: 'estela' + i, x: e.x, y: e.y})), [{clave: 'altar', x: nivel.altar.x, y: nivel.altar.y}]);
  // destino: la clave de un objeto, o un punto {x, y} al que hay que llegar a menos de «alcance»
  const punto = typeof destino === 'object';
  const meta = punto ? destino : objs.find(o => o.clave === destino);
  if (!meta) return {error: 'no hay objeto ' + destino};
  const llega = (x, y) => { const d = Math.hypot(meta.x - x, meta.y - y);
    return d < alcance && (punto || objs.every(o => o === meta || Math.hypot(o.x - x, o.y - y) > d)); };
  if (llega(p0.x, p0.y)) return {llego: true};
  const N = 420, C = 210, idx = (i, j) => (i + C) * N + (j + C), libre = (i, j) => mapa.libre(p0.x + i * paso, p0.y + j * paso);
  const previo = new Int32Array(N * N).fill(-1), dirs = [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
  const cola = [0, 0]; previo[idx(0, 0)] = idx(0, 0); let fin = -1;
  for (let h = 0; h < cola.length && fin < 0; h += 2) {
    const i = cola[h], j = cola[h + 1];
    for (const [di, dj] of dirs) {
      const a = i + di, b = j + dj;
      if (a <= -C || a >= C || b <= -C || b >= C) continue;
      const k = idx(a, b);
      if (previo[k] !== -1) continue;
      // en diagonal, el juego mueve cada eje por separado: también deben estar libres las dos celdas vecinas
      if (!libre(a, b) || (di && dj && (!libre(a, j) || !libre(i, b)))) { if (!di || !dj) previo[k] = -2; continue; }
      previo[k] = idx(i, j);
      if (llega(p0.x + a * paso, p0.y + b * paso)) { fin = k; break; }
      cola.push(a, b);
    }
  }
  if (fin < 0) return {llego: false, alcanzable: false};
  const celdas = []; for (let k = fin; k !== idx(0, 0); k = previo[k]) celdas.push([Math.floor(k / N) - C, k % N - C]);
  celdas.push([0, 0]); celdas.reverse();
  const dx = celdas[1][0], dy = celdas[1][1];
  let n = 1; while (n + 1 < celdas.length && celdas[n + 1][0] - celdas[n][0] === dx && celdas[n + 1][1] - celdas[n][1] === dy) n++;
  return {llego: false, alcanzable: true, dx: dx, dy: dy, n: n}; }"""

# Recorre todo lo que se alcanza caminando desde el inicio de cada nivel (misma función del juego) y dice, para cada
# objeto, si hay algún lugar alcanzable desde donde el juego lo examinaría (a menos de 60 y el más cercano de todos).
ALCANCE_JS = """(paso) => CONTENIDO.niveles.map(nivel => {
  const mapa = Mapa.de(nivel), x0 = Mapa.INICIO.x, y0 = Mapa.INICIO.y;
  const objs = nivel.piezas.map(p => ({clave: p.id, x: p.x, y: p.y}))
    .concat(nivel.estelas.map((e, i) => ({clave: 'estela' + i, x: e.x, y: e.y})), [{clave: 'altar', x: nivel.altar.x, y: nivel.altar.y}]);
  const ok = {}; objs.forEach(o => ok[o.clave] = false);
  const N = 420, C = 210, idx = (i, j) => (i + C) * N + (j + C), visto = new Uint8Array(N * N);
  const cola = [0, 0]; visto[idx(0, 0)] = 1; let celdas = 0;
  for (let h = 0; h < cola.length; h += 2) {
    const i = cola[h], j = cola[h + 1], x = x0 + i * paso, y = y0 + j * paso; celdas++;
    for (const o of objs) { const d = Math.hypot(o.x - x, o.y - y);
      if (d < 60 && objs.every(q => q === o || Math.hypot(q.x - x, q.y - y) > d)) ok[o.clave] = true; }
    for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const a = i + di, b = j + dj, k = idx(a, b);
      if (a <= -C || a >= C || b <= -C || b >= C || visto[k]) continue;
      visto[k] = 1;
      if (mapa.libre(x0 + a * paso, y0 + b * paso)) cola.push(a, b);
    }
  }
  return {nivel: nivel.id, inicioLibre: mapa.libre(x0, y0), celdas: celdas, objetos: ok}; })"""


def posicion(pg):
    return pg.evaluate("RetoMixteca.prueba.posicion()")


def ir(pg, destino):
    """Coloca al aprendiz junto a un objeto (apoyo de prueba), sin examinarlo."""
    cerrar_cuadro(pg)
    pg.evaluate(f"RetoMixteca.prueba.irA({json.dumps(destino)})")
    pg.wait_for_timeout(60)


def sostener(pg, teclas, ms):
    """Mantiene teclas reales durante ms y devuelve la posición del aprendiz en cada cuadro."""
    pg.evaluate(GRABAR_JS)
    for t in teclas:
        pg.keyboard.down(t)
    pg.wait_for_timeout(ms)
    for t in teclas:
        pg.keyboard.up(t)
    pg.wait_for_timeout(60)
    return pg.evaluate(PARAR_JS)


# Se cumple (se revisa en cada cuadro) cuando el aprendiz ya se movió y lleva 6 cuadros quieto, o cuando recorrió
# «limite» px. Cuenta cuadros y distancia, no tiempo: el resultado no depende de la velocidad del equipo.
PARADO_JS = """(limite) => { const p = window.__pos, n = p.length; if (n < 7) return false;
  let largo = 0; for (let i = 1; i < n; i++) largo += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  if (limite && largo >= limite) return true;
  if (largo === 0 && n < 30) return false;
  for (let i = n - 6; i < n; i++) if (p[i].x !== p[n - 7].x || p[i].y !== p[n - 7].y) return false;
  return true; }"""


def sostener_hasta_parar(pg, teclas, limite=None):
    """Mantiene teclas reales hasta que el aprendiz se detiene (o recorre «limite» px) y devuelve su posición en cada
    cuadro. No usa un tiempo fijo, para que el resultado no dependa de la velocidad del equipo."""
    pg.evaluate(GRABAR_JS)
    for t in teclas:
        pg.keyboard.down(t)
    pg.wait_for_function(PARADO_JS, arg=limite, polling="raf", timeout=120000)
    for t in teclas:
        pg.keyboard.up(t)
    pg.wait_for_timeout(60)
    return pg.evaluate(PARAR_JS)


def paso_maximo(muestras):
    """Lo más que avanzó el aprendiz en un cuadro (depende de los cuadros por segundo del equipo)."""
    return max((math.hypot(b["x"] - a["x"], b["y"] - a["y"]) for a, b in zip(muestras, muestras[1:])), default=0)


def tope_orilla(tandas):
    """Distancia máxima al agua a la que puede quedar detenido: el juego rechaza el paso completo que entraría al
    agua, así que se detiene a lo más un paso antes de su límite (11 px). Nunca menos que los 14 px de siempre.
    Recibe cada tanda de muestras por separado (entre tandas, irA mueve al aprendiz de un salto)."""
    return max(14, 11 + max(paso_maximo(m) for m in tandas))


def abrir_nivel(pg, nivel):
    """Deja guardado un avance con los niveles anteriores completados y entra al nivel con «Continuar» (desde su inicio)."""
    pg.evaluate("""(nivel) => { const ids = CONTENIDO.niveles.map(n => n.id), p = Guardado.nuevoProgreso(CONTENIDO.version, ids);
        ids.slice(0, ids.indexOf(nivel)).forEach(id => Object.assign(p.niveles[id], {completado: true, puntos: 100, pistasUsadas: 0, fragmento: true}));
        p.enCurso = {nivel: nivel, pistasVistas: []}; Guardado.guardar(p); }""", nivel)
    pg.reload()
    pg.click("#btn-continuar")
    pg.wait_for_selector("#nivel.activa")
    pg.wait_for_timeout(150)


def teclas_de(dx, dy):
    return ((["ArrowRight"] if dx > 0 else ["ArrowLeft"]) if dx else []) + ((["ArrowDown"] if dy > 0 else ["ArrowUp"]) if dy else [])


def caminar_a(pg, destino, alcance=52, paso=5, max_pasos=150):
    """Camina con flechas reales hasta poder examinar el objeto; replanifica después de cada tramo."""
    for _ in range(max_pasos):
        cerrar_cuadro(pg)
        r = pg.evaluate(PLAN_JS, {"destino": destino, "alcance": alcance, "paso": paso})
        if r.get("llego"):
            return True, ""
        if not r.get("alcanzable"):
            return False, f"sin camino hasta {destino} desde {posicion(pg)} {r.get('error', '')}"
        largo = r["n"] * paso * (math.sqrt(2) if r["dx"] and r["dy"] else 1)
        teclas = teclas_de(r["dx"], r["dy"])
        for t in teclas:
            pg.keyboard.down(t)
        pg.wait_for_timeout(max(35, min(450, largo / 190 * 1000)))
        for t in teclas:
            pg.keyboard.up(t)
    return False, f"no llegó a {destino} en {max_pasos} tramos (quedó en {posicion(pg)})"


def recorrer(pg, nivel):
    """Recorre el nivel caminando: cada pieza y estela (E en cada una) y al final el códice, que abre el acertijo."""
    datos = pg.evaluate("""(id) => { const n = CONTENIDO.niveles.find(n => n.id === id);
        return n.piezas.map(p => ({clave: p.id, nombre: p.nombre, x: p.x, y: p.y})).concat(n.estelas.map((e, i) => ({clave: 'estela' + i, nombre: 'Estela', x: e.x, y: e.y}))); }""", nivel)
    misiones, visitados, t0 = [pg.inner_text("#mision-actual")], [], time.time()
    while datos:
        p = posicion(pg)
        o = min(datos, key=lambda o: math.hypot(o["x"] - p["x"], o["y"] - p["y"]))
        ok, info = caminar_a(pg, o["clave"])
        if not ok:
            return False, info, misiones, visitados
        pg.keyboard.press("e")
        pg.wait_for_timeout(80)
        visto = pg.inner_text("#cuadro-nombre") if pg.is_visible("#cuadro.dialogo") else "(nada)"
        if visto != o["nombre"] or (o["nombre"] != "Estela" and o["clave"] not in estado(pg)["recogidas"]):
            return False, f"E junto a {o['clave']} mostró «{visto}»", misiones, visitados
        visitados.append(o["clave"])
        datos.remove(o)
    misiones.append(pg.inner_text("#mision-actual"))
    ok, info = caminar_a(pg, "altar")
    if not ok:
        return False, info, misiones, visitados
    pg.keyboard.press("e")
    try:
        pg.wait_for_selector("#acertijo:not([hidden])", timeout=2000)
    except Exception:  # noqa: BLE001
        return False, "E junto al códice no abrió el acertijo", misiones, visitados
    pg.wait_for_timeout(80)
    misiones.append(pg.inner_text("#mision-actual"))
    visitados.append("altar")
    pg.click("#ac-cerrar")
    return True, f"{len(visitados)} objetos en {time.time() - t0:.1f} s", misiones, visitados


def dist_seg(px, py, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy))


def dist_rio(rio, x, y):
    return min(dist_seg(x, y, rio["puntos"][i], rio["puntos"][i + 1]) for i in range(len(rio["puntos"]) - 1))


def y_rio(rio, x):
    """Altura de la línea central del río en x."""
    for a, b in zip(rio["puntos"], rio["puntos"][1:]):
        if a[0] <= x <= b[0]:
            return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
    return rio["puntos"][-1][1]


def sombra_en_agua(rio, x, y):
    """¿Algún punto del contorno de la sombra (los pies) del aprendiz cae dentro del agua?"""
    cy = y + SOMBRA[0]
    return any(dist_rio(rio, x + SOMBRA[1] * math.cos(k * math.pi / 8), cy + SOMBRA[2] * math.sin(k * math.pi / 8)) < rio["ancho"] / 2
               for k in range(16))


def al_norte(rio, s):
    return s["y"] + SOMBRA[0] < y_rio(rio, s["x"])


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
    pg.wait_for_timeout(150)
    captura(pg, "cacp021_nivel1_inicio")
    mision_inicio = pg.inner_text("#mision-actual")

    # v0.4.0 · Lienzo: ocupa la mayor parte de la ventana, sin deformarse y con memoria = tamaño × densidad (nitidez)
    def medir_lienzo():
        return pg.evaluate("""() => { const l = document.getElementById('lienzo'), r = l.getBoundingClientRect(),
            e = document.getElementById('escenario');
            return { w: r.width, h: r.height, pw: l.width, ph: l.height, dpr: Math.min(2, devicePixelRatio || 1),
                     ew: e.clientWidth, eh: e.clientHeight, vw: innerWidth, vh: innerHeight }; }""")

    def lienzo_ok(m):
        return (abs((m["w"] / m["h"]) / (960 / 560) - 1) <= 0.01
                and (m["w"] >= 0.9 * (m["ew"] - 6) or m["h"] >= 0.9 * (m["eh"] - 12))
                and abs(m["pw"] - round(m["w"] * m["dpr"])) <= 1 and abs(m["ph"] - round(m["h"] * m["dpr"])) <= 1
                and m["w"] * m["h"] >= 0.5 * m["vw"] * m["vh"])

    medidas = [medir_lienzo()]
    pg.set_viewport_size({"width": 1600, "height": 1000}); pg.wait_for_timeout(300)
    medidas.append(medir_lienzo())
    captura(pg, "v040_lienzo_1600x1000")
    pg.set_viewport_size({"width": 1100, "height": 900}); pg.wait_for_timeout(300)
    registrar("Lienzo", "El escenario ocupa la mayor parte de la ventana, sin deformarse y nítido (1100×900 y 1600×1000)",
              all(lienzo_ok(m) for m in medidas),
              " · ".join(f"{m['vw']}×{m['vh']}: lienzo {m['w']:.0f}×{m['h']:.0f} ({100 * m['w'] * m['h'] / (m['vw'] * m['vh']):.0f} % de la ventana), "
                         f"memoria {m['pw']}×{m['ph']}" for m in medidas))

    # v0.4.0 · Direcciones: el aprendiz se dibuja distinto de frente, de espaldas y de perfil, y se anima al caminar.
    dibujo = pg.evaluate("""() => { const dirs = ['abajo', 'arriba', 'izquierda', 'derecha'];
        const img = (d, f, c) => { const cv = document.createElement('canvas'); cv.width = 80; cv.height = 90;
            Dibujo.aprendiz(cv.getContext('2d'), 40, 50, d, f, c); return cv.toDataURL(); };
        return { distintos: new Set(dirs.map(d => img(d, 0, false))).size === 4,
                 anima: dirs.every(d => img(d, 1.2, true) !== img(d, 0, false) && img(d, 1.2, true) !== img(d, 1.2 + Math.PI, true)) }; }""")
    vistas = {}
    for tecla, nombre in (("ArrowDown", "abajo"), ("ArrowRight", "derecha"), ("ArrowUp", "arriba"), ("ArrowLeft", "izquierda")):
        pg.keyboard.down(tecla); pg.wait_for_timeout(60); pg.keyboard.up(tecla); pg.wait_for_timeout(80)
        c = pg.evaluate("""() => { const r = document.getElementById('lienzo').getBoundingClientRect(), p = RetoMixteca.prueba.posicion(),
            k = r.width / 960; return { x: r.left + (p.x - 34) * k, y: r.top + (p.y - 44) * k, width: 68 * k, height: 80 * k }; }""")
        vistas[nombre] = pg.screenshot(clip=c)
        (SALIDA / f"v040_direccion_{nombre}.png").write_bytes(vistas[nombre])
    registrar("Direcciones", "Aprendiz de frente, de espaldas y de perfil a cada lado, con animación al caminar",
              dibujo["distintos"] and dibujo["anima"] and len(set(vistas.values())) == 4,
              f"4 vistas distintas={dibujo['distintos']} · animación en cada dirección={dibujo['anima']} · capturas v040_direccion_*.png")

    # v0.4.0 · Caminos: conectan el inicio con todas las piezas, estelas y el códice, sin cruzar obstáculos sólidos.
    redes = pg.evaluate("""() => CONTENIDO.niveles.map(n => {
        const red = Dibujo.caminos(n), N = red.nodos.length, padre = [...Array(N).keys()];
        const raiz = i => padre[i] === i ? i : (padre[i] = raiz(padre[i]));
        red.tramos.forEach(t => { padre[raiz(t.desde)] = raiz(t.hasta); });
        const rects = n.decoracion.filter(d => d.solido).map(d => d.t === 'arbol' ? {x: d.x - 30, y: d.y - 30, w: 60, h: 70} : {x: d.x, y: d.y, w: d.w, h: d.h});
        const cruza = red.tramos.some(t => t.puntos.slice(1).some((q, i) => { const p = t.puntos[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
            for (let s = 0; s <= L; s += 2) { const x = p[0] + (q[0] - p[0]) * s / L, y = p[1] + (q[1] - p[1]) * s / L;
                if (rects.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)) return true; } return false; }));
        return { nivel: n.id, conectado: red.nodos.every((_, i) => raiz(i) === raiz(0)), cruza: cruza,
                 completos: N === n.piezas.length + n.estelas.length + 2 }; })""")
    registrar("Caminos", "Los caminos unen el inicio con piezas, estelas y códice sin cruzar obstáculos (3 niveles)",
              all(r["conectado"] and r["completos"] and not r["cruza"] for r in redes),
              " · ".join(f"{r['nivel']}: conectado={r['conectado']} cruza={r['cruza']}" for r in redes))

    # CA/CP-014: movimiento real con teclado
    x0 = pg.evaluate("RetoMixteca.prueba.posicion().x")
    pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(400); pg.keyboard.up("ArrowRight")
    movio = pg.evaluate("RetoMixteca.prueba.posicion().x") > x0 + 30
    examinar(pg, "e1")
    registrar("014", "Moverse con teclado, identificar y recoger una pieza", movio and "e1" in estado(pg)["recogidas"])

    # v0.4.0 · Cuadro de diálogo: aparece con el nombre de la pieza, el aprendiz no se mueve y se cierra con E, espacio o clic
    abierto_pieza = pg.is_visible("#cuadro.dialogo") and pg.inner_text("#cuadro-nombre") == "Escena: el árbol"
    captura(pg, "v040_cuadro_dialogo_pieza")
    xq = pg.evaluate("RetoMixteca.prueba.posicion()")
    pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(300); pg.keyboard.up("ArrowRight")
    quieto = pg.evaluate("RetoMixteca.prueba.posicion()") == xq
    pg.keyboard.press("e"); pg.wait_for_timeout(60)
    cierra_e = not pg.is_visible("#cuadro.dialogo")
    pg.evaluate("RetoMixteca.prueba.irA(0)"); pg.wait_for_timeout(60); pg.keyboard.press("e"); pg.wait_for_timeout(60)
    abierto_estela = pg.is_visible("#cuadro.dialogo") and pg.inner_text("#cuadro-nombre") == "Estela"
    captura(pg, "v040_cuadro_dialogo_estela")
    pg.keyboard.press("Space"); pg.wait_for_timeout(60)
    cierra_espacio = not pg.is_visible("#cuadro.dialogo")
    pg.evaluate("RetoMixteca.prueba.irA(1)"); pg.wait_for_timeout(60); pg.keyboard.press("e"); pg.wait_for_timeout(60)
    abierto_otra = pg.is_visible("#cuadro.dialogo")
    pg.click("#cuadro"); pg.wait_for_timeout(60)
    cierra_clic = not pg.is_visible("#cuadro.dialogo")
    registrar("Diálogo", "Cuadro inferior con nombre; el aprendiz no se mueve; se cierra con E, espacio o clic",
              abierto_pieza and quieto and cierra_e and abierto_estela and cierra_espacio and abierto_otra and cierra_clic,
              f"pieza={abierto_pieza} quieto={quieto} E={cierra_e} estela={abierto_estela} espacio={cierra_espacio} clic={abierto_otra and cierra_clic}")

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
    misiones = [mision_inicio, pg.inner_text("#mision-actual")]

    # CA/CP-015: no se completa con piezas faltantes
    for pid in RESPUESTAS["n1"][:3]:
        examinar(pg, pid)
    misiones.append(pg.inner_text("#mision-actual"))
    examinar(pg, "altar")
    registrar("015", "Con 3 de 4 piezas no se puede completar el acertijo", pg.is_hidden("#acertijo") and "falta 1 pieza" in pg.inner_text("#mensaje"))
    examinar(pg, "e4")
    misiones.append(pg.inner_text("#mision-actual"))

    # CA/CP-004: respuesta incorrecta
    resolver(pg, "n1", ["e1", "e3", "e2", "e4"])
    pg.wait_for_timeout(100)
    misiones.append(pg.inner_text("#mision-actual"))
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
    misiones.append(pg.inner_text("#mision-actual"))
    esperadas = ["Recoge las escenas 0/4", "Recoge las escenas 0/4", "Recoge las escenas 3/4", "Lleva las escenas al códice",
                 "Ordena las escenas en el códice", "¡Fragmento recuperado!"]
    registrar("Misión", "La barra de misión dice qué hacer ahora (recoger, llevar al códice, ordenar, fragmento)",
              misiones == esperadas, " → ".join(misiones))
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

    # ===== v0.4.0 · zonas por las que se camina, inicio, misión y nota (en una ventana aparte) =====
    # Las acciones son flechas y E reales. irA solo coloca al aprendiz junto a un objeto para empezar desde ahí.
    ctx2 = nav.new_context(viewport={"width": 1100, "height": 900})
    pz = ctx2.new_page()
    pz.goto(URL)
    pz.evaluate("localStorage.clear()")
    cuerpo = pz.evaluate(MEDIR_JS)   # lo que ocupa el dibujo real del aprendiz alrededor de su centro
    rio = pz.evaluate("CONTENIDO.niveles[0].decoracion.find(d => d.t === 'rio')")

    # Nivel 1: inicio y nota de introducción
    abrir_nivel(pz, "n1")
    inicios = {"n1": posicion(pz)}
    nota_inicio = pz.is_visible("#cuadro.nota") and pz.inner_text("#mensaje").startswith("Nivel 1 · Apoala.")
    captura(pz, "v040_inicio_nivel1")
    sostener(pz, ["ArrowDown"], 150)
    nota_al_mover = not pz.is_visible("#cuadro")

    # Cielo: subir desde el inicio, desde la estela de arriba y en diagonal junto a la escena de la pareja
    cielo = [sostener(pz, ["ArrowUp"], 900)]
    ir(pz, 1); cielo.append(sostener(pz, ["ArrowUp"], 500))
    ir(pz, "e2"); cielo.append(sostener(pz, ["ArrowUp", "ArrowRight"], 900))
    captura(pz, "v040_cielo_tope")
    cabeza_min = min(s["y"] - cuerpo["arriba"] for m in cielo for s in m)
    topes = [m[-1]["y"] - cuerpo["arriba"] - LINEA_HORIZONTE for m in cielo[:2]]
    registrar("Cielo", "No se puede entrar a la franja de cielo y cerros: todo el aprendiz queda debajo del horizonte",
              cabeza_min >= LINEA_HORIZONTE and all(0 <= t <= 8 for t in topes),
              f"cabeza más alta a {cabeza_min - LINEA_HORIZONTE:.1f} px bajo la raya del horizonte; se detuvo a {topes[0]:.1f} y {topes[1]:.1f} px de ella")

    # Marco: izquierda, derecha, esquina superior izquierda (nivel 1) y abajo (nivel 2, donde no está el río)
    ir(pz, 0); m_izq = sostener(pz, ["ArrowLeft"], 600)
    ir(pz, "e4"); m_der = sostener(pz, ["ArrowRight"], 900)
    captura(pz, "v040_marco_derecho")
    ir(pz, 0); m_esq = sostener(pz, ["ArrowLeft", "ArrowUp"], 2000)

    # Río (contenido publicado: ningún camino lo cruza, así que no hay puente): bajar hacia él en tres puntos y
    # deslizarse en diagonal a lo largo de la orilla
    puentes_publicado = pz.evaluate("Mapa.de(CONTENIDO.niveles[0]).puentes.length")
    rio_muestras, orillas, tandas_rio = [], [], []
    for destino, antes in ((0, None), ("e3", ["ArrowUp"]), ("e4", None)):
        ir(pz, destino)
        if antes:
            sostener_hasta_parar(pz, antes, limite=10)   # irA deja a e3 justo al borde del agua: primero se aparta
        m = sostener_hasta_parar(pz, ["ArrowDown"])
        tandas_rio.append(m)
        rio_muestras += m
        orillas.append(m[-1])
    # En diagonal se desliza por la orilla: se sostiene hasta recorrer 420 px (lo que antes daban 2.2 s) o detenerse.
    ir(pz, 0); m = sostener_hasta_parar(pz, ["ArrowDown", "ArrowRight"], limite=420); tandas_rio.append(m); rio_muestras += m; orillas.append(m[-1])
    captura(pz, "v040_rio_orilla")
    mojadas = [s for s in rio_muestras if sombra_en_agua(rio, s["x"], s["y"]) or not al_norte(rio, s)]
    junto_al_agua = [dist_rio(rio, s["x"], s["y"] + SOMBRA[0]) - rio["ancho"] / 2 for s in orillas]
    tope_publicado = tope_orilla(tandas_rio)

    # Alcance caminando en el nivel 1 (desde el inicio)
    abrir_nivel(pz, "n1")
    recorridos = {"n1": recorrer(pz, "n1")}
    captura(pz, "v040_recorrido_nivel1")

    # Nivel 2: borde de abajo del marco y recorrido
    abrir_nivel(pz, "n2")
    ir(pz, "g11agua"); m_abajo = sostener(pz, ["ArrowDown"], 600)
    ir(pz, "g5lagarto"); m_esq2 = sostener(pz, ["ArrowDown", "ArrowRight"], 1500)
    captura(pz, "v040_marco_abajo")
    abrir_nivel(pz, "n2")
    inicios["n2"] = posicion(pz)
    recorridos["n2"] = recorrer(pz, "n2")

    # Nivel 3: la nota de introducción se va sola si el jugador no se mueve; luego, recorrido
    abrir_nivel(pz, "n3")
    inicios["n3"] = posicion(pz)
    nota_n3 = pz.is_visible("#cuadro.nota")
    t_nota = time.time()
    pz.wait_for_selector("#cuadro", state="hidden", timeout=15000)
    t_nota = time.time() - t_nota
    quieto_n3 = posicion(pz) == inicios["n3"]
    recorridos["n3"] = recorrer(pz, "n3")
    captura(pz, "v040_recorrido_nivel3")
    alcance_bfs = pz.evaluate(ALCANCE_JS, 5)
    caminos_inicio = pz.evaluate("CONTENIDO.niveles.map(n => Dibujo.caminos(n).tramos.some(t => t.desde === 0 && t.puntos[0][0] === Mapa.INICIO.x && t.puntos[0][1] === Mapa.INICIO.y))")
    ctx2.close()

    marco = m_izq + m_der + m_esq + m_abajo + m_esq2
    fuera = [s for s in marco if s["x"] - cuerpo["izq"] < MARCO_IZQ or s["x"] + cuerpo["der"] > MARCO_DER
             or s["y"] + cuerpo["abajo"] > MARCO_ABAJO or s["y"] - cuerpo["arriba"] < LINEA_HORIZONTE]
    bordes = (m_izq[-1]["x"] - cuerpo["izq"] - MARCO_IZQ, MARCO_DER - m_der[-1]["x"] - cuerpo["der"],
              MARCO_ABAJO - m_abajo[-1]["y"] - cuerpo["abajo"])
    registrar("Marco", "El aprendiz no sale del marco: se detiene en los bordes izquierdo, derecho e inferior y en las esquinas",
              not fuera and all(0 <= b <= 8 for b in bordes),
              f"{len(marco)} posiciones revisadas, {len(fuera)} fuera; se detuvo a {bordes[0]:.1f} / {bordes[1]:.1f} / {bordes[2]:.1f} px "
              f"del marco (izq. / der. / abajo)")

    # Río con un puente: contenido de prueba (solo en esta ventana) con la escena 3 al otro lado del río; el camino
    # que lleva a ella lo cruza y ahí aparece un puente. Por el puente se cruza; fuera de él, no.
    contenido = (RAIZ / "js" / "contenido.js").read_text(encoding="utf-8")
    con_puente = contenido.replace('{ id: "e3", x: 330, y: 400,', '{ id: "e3", x: 330, y: 505,')
    ctx3 = nav.new_context(viewport={"width": 1100, "height": 900})
    pp = ctx3.new_page()
    pp.route("**/js/contenido.js", lambda r: r.fulfill(status=200, body=con_puente, content_type="text/javascript; charset=utf-8"))
    pp.goto(URL)
    pp.evaluate("localStorage.clear()")
    abrir_nivel(pp, "n1")
    tramos_puente = pp.evaluate("Mapa.de(CONTENIDO.niveles[0]).puentes.map(p => [p.a, p.b])")
    puentes = [[[round(v) for v in a], [round(v) for v in b]] for a, b in tramos_puente]
    medio_puente = pp.evaluate("Mapa.MEDIO_PUENTE")
    # Fuera del puente: se mantiene la flecha hasta que el aprendiz se detiene (no un tiempo fijo, para que no dependa
    # de la velocidad del equipo); debe haber llegado a la orilla y quedarse en ella.
    fuera_del_puente, orilla_sintetico, tandas_sintetico = [], [], []
    for destino in (0, "e2"):
        ir(pp, destino)
        m = sostener_hasta_parar(pp, ["ArrowDown"])
        tandas_sintetico.append(m)
        fuera_del_puente += m
        orilla_sintetico.append(dist_rio(rio, m[-1]["x"], m[-1]["y"] + SOMBRA[0]) - rio["ancho"] / 2)
    cruzo_fuera = [s for s in fuera_del_puente if sombra_en_agua(rio, s["x"], s["y"]) or not al_norte(rio, s)]
    tope_sintetico = tope_orilla(tandas_sintetico)
    # Por el puente: la meta es un punto de la orilla sur desde donde E examina la escena 3. Se elige de modo que todo
    # su alrededor (10 px) esté seco, al sur del río y con la escena 3 como objeto más cercano: así llegar con
    # cualquier tolerancia menor que esa deja siempre al aprendiz al otro lado, sin depender de dónde termine cada tramo.
    abrir_nivel(pp, "n1")
    rejilla = pp.evaluate("""() => { const n = CONTENIDO.niveles[0], m = Mapa.de(n), e3 = n.piezas.find(p => p.id === 'e3'), r = [];
        for (let x = e3.x - 60; x <= e3.x + 60; x += 2) for (let y = e3.y - 60; y <= e3.y + 60; y += 2) if (m.libre(x, y)) r.push([x, y]);
        const objs = n.piezas.map(p => [p.id, p.x, p.y]).concat(n.estelas.map((e, i) => ['estela' + i, e.x, e.y]), [['altar', n.altar.x, n.altar.y]]);
        return {r: r, objs: objs, e3: [e3.x, e3.y]}; }""")
    e3x, e3y = rejilla["e3"]

    def orilla_sur(x, y):
        d = math.hypot(x - e3x, y - e3y)
        return (d < 45 and not al_norte(rio, {"x": x, "y": y}) and not sombra_en_agua(rio, x, y)
                and all(k == "e3" or math.hypot(x - ox, y - oy) > d for k, ox, oy in rejilla["objs"]))
    buenos = {(x, y) for x, y in rejilla["r"] if orilla_sur(x, y)}
    seguros = [(x, y) for x, y in buenos
               if all((x + i, y + j) in buenos for i in range(-10, 11, 2) for j in range(-10, 11, 2) if i * i + j * j <= 100)]
    meta = min(seguros, key=lambda c: math.hypot(c[0] - e3x, c[1] - e3y)) if seguros else None
    pp.evaluate(GRABAR_JS)
    por_puente, info_puente = caminar_a(pp, {"x": meta[0], "y": meta[1]}, alcance=8) if meta else (False, "sin meta en la orilla sur")
    recorrido = pp.evaluate(PARAR_JS)
    # Cada cuadro en que los pies del aprendiz están sobre el agua, deben estar sobre el puente.
    en_agua = [s for s in recorrido if dist_rio(rio, s["x"], s["y"] + SOMBRA[0]) < rio["ancho"] / 2]
    fuera_en_agua = [s for s in en_agua
                     if min(dist_seg(s["x"], s["y"] + SOMBRA[0], a, b) for a, b in tramos_puente) > medio_puente + 1]
    final = posicion(pp)
    al_sur = not al_norte(rio, final) and not sombra_en_agua(rio, final["x"], final["y"])
    pp.keyboard.press("e")
    pp.wait_for_timeout(80)
    recogida_sur = "e3" in estado(pp)["recogidas"]
    captura(pp, "v040_rio_puente")
    ctx3.close()
    paso_puente = por_puente and bool(en_agua) and not fuera_en_agua and al_sur and recogida_sur
    registrar("Río", "No se cruza el río fuera de un puente; donde el camino lo cruza hay un puente y por ahí sí se pasa",
              con_puente != contenido and puentes_publicado == 0 and not mojadas and all(0 <= d <= tope_publicado for d in junto_al_agua)
              and len(puentes) >= 1 and not cruzo_fuera and all(0 <= d <= tope_sintetico for d in orilla_sintetico) and paso_puente,
              f"publicado: {len(rio_muestras)} posiciones, {len(mojadas)} en el agua, se detuvo a "
              + "/".join(f"{d:.1f}" for d in junto_al_agua) + f" px del agua (tope {tope_publicado:.1f}) · "
              f"con escena al otro lado: puente {puentes}, {len(cruzo_fuera)} cruces fuera de él (se detuvo a "
              + "/".join(f"{d:.1f}" for d in orilla_sintetico) + f" px del agua, tope {tope_sintetico:.1f}) · "
              f"cruzó hasta {meta}: {len(en_agua)} cuadros sobre el agua, {len(fuera_en_agua)} fuera del puente, "
              f"al sur={al_sur}, la recogió={recogida_sur} {info_puente}")

    # Alcance: búsqueda exhaustiva desde el inicio (misma función del juego) y recorrido real caminando en los 3 niveles
    faltan = [f"{r['nivel']}:{k}" for r in alcance_bfs for k, v in r["objetos"].items() if not v]
    registrar("Alcance", "Todas las piezas, estelas y el códice se alcanzan caminando desde el inicio (3 niveles)",
              not faltan and all(r["inicioLibre"] for r in alcance_bfs) and all(v[0] for v in recorridos.values()),
              "búsqueda: " + ", ".join(f"{r['nivel']} {sum(r['objetos'].values())}/{len(r['objetos'])}" for r in alcance_bfs)
              + (f" (faltan {faltan})" if faltan else "") + " · recorrido con flechas y E: "
              + ", ".join(f"{n} {v[1]}" for n, v in recorridos.items()))

    registrar("Inicio", "El aprendiz empieza sobre el pasto, debajo del horizonte, y ahí empieza el camino (3 niveles)",
              all(p == {"x": 70, "y": 230} for p in inicios.values()) and all(caminos_inicio)
              and all(p["y"] - cuerpo["arriba"] >= LINEA_HORIZONTE + 30 for p in inicios.values()),
              f"inicio {inicios['n1']}; cabeza a {inicios['n1']['y'] - cuerpo['arriba'] - LINEA_HORIZONTE:.0f} px bajo el horizonte; "
              f"camino desde el inicio en cada nivel: {caminos_inicio}")

    misiones_vistas = [m for v in recorridos.values() for m in v[2]]
    misiones_esperadas = ["Recoge las escenas 0/4", "Lleva las escenas al códice", "Ordena las escenas en el códice",
                          "Recoge los glifos 0/3", "Lleva los glifos al códice", "Ordena los glifos en el códice",
                          "Recoge las inscripciones 0/3", "Lleva las inscripciones al códice", "Ordena las inscripciones en el códice"]
    registrar("Concordancia", "La barra de misión usa el artículo correcto: las escenas, los glifos, las inscripciones",
              misiones_vistas == misiones_esperadas, " · ".join(misiones_vistas))

    registrar("Nota", "La nota de introducción se va al empezar a caminar o, sin moverse, tras unos segundos",
              nota_inicio and nota_al_mover and nota_n3 and quieto_n3 and 5 <= t_nota <= 12,
              f"nivel 1: visible al inicio={nota_inicio}, oculta al caminar={nota_al_mover} · "
              f"nivel 3 sin moverse: se ocultó a los {t_nota:.1f} s")
    nav.close()

servidor.shutdown()
fallas = [r for r in resultados if r[1] != "APROBADA"]
lineas = ["| CA/CP | Resultado | Prueba | Detalle |", "| --- | --- | --- | --- |"] + [f"| {a} | {b} | {c} | {d} |" for a, b, c, d in resultados]
(SALIDA / "resultados.md").write_text("\n".join(lineas) + "\n", encoding="utf-8")
print(f"\n{len(resultados) - len(fallas)} de {len(resultados)} aprobadas")
sys.exit(1 if fallas else 0)
