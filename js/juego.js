/*
 * Reto Mixteca · La lámina perdida
 * Lógica principal: pantallas, exploración, acertijos, pistas, guardado y final.
 * Requisitos: RF-001 a RF-008, RN-001 a RN-009, ERR-001 a ERR-008 (SRS v0.3).
 */
(function () {
  "use strict";

  var VERSION_JUEGO = "0.4.0";
  var C = window.CONTENIDO, R = window.Reglas, G = window.Guardado, D = window.Dibujo, M = window.Mapa;
  var VERSION = "juego " + VERSION_JUEGO + " · contenido " + C.version;
  var IDS = C.niveles.map(function (n) { return n.id; });
  var ANCHO = 960, ALTO = 560, VELOCIDAD = 190, ALCANCE = 60;
  var TIPOS = { hecho: "Hecho documentado (en revisión)", adaptacion: "Adaptación visual del equipo", ficcion: "Ficción narrativa" };

  var $ = function (id) { return document.getElementById(id); };
  var lienzo = $("lienzo"), ctx = lienzo.getContext("2d");

  // ---------- Estado ----------
  var progreso = null;          // DAT-001 (se guarda)
  var cargaInicial = null;      // resultado de Guardado.cargar() al abrir la página
  var nivel = null;             // contenido del nivel en curso
  var mapa = null;              // por dónde se puede caminar en el nivel (js/mapa.js)
  var recogidas = [];           // piezas recogidas en el nivel (no se guardan, CAM-010)
  var colocadas = [];           // piezas colocadas en las casillas del acertijo
  var elegida = null;           // pieza seleccionada en el acertijo
  var jugador = { x: 80, y: 120 };
  var anim = { dir: "abajo", fase: 0, caminando: false };   // solo para dibujar al aprendiz (no afecta el juego)
  var teclas = {};
  var pantalla = "inicio";      // inicio | nivel | final
  var t0 = 0, pulso = 0;
  var caja = { modo: null, vence: 0 };   // cuadro inferior: null | "nota" (no bloquea) | "dialogo" (bloquea)
  var factor = 1;               // píxeles reales del lienzo por unidad del escenario (960 × 560)

  // ---------- Utilidades ----------
  function mostrarPantalla(id) {
    pantalla = id;
    ["inicio", "nivel", "final"].forEach(function (p) { $(p).classList.toggle("activa", p === id); });
    document.body.classList.toggle("jugando", id === "nivel");
    if (id === "nivel") { ajustarLienzo(); lienzo.focus(); }
  }

  // v0.4.0: el lienzo ocupa el espacio disponible sin deformarse (misma proporción 960:560) y su memoria se ajusta a la
  // densidad de la pantalla para que se vea nítido. El juego sigue usando coordenadas de 960 × 560.
  function ajustarLienzo() {
    if (pantalla !== "nivel") return;
    var esc = $("escenario"), borde = 6;
    var w = esc.clientWidth - borde, h = esc.clientHeight - 6 - borde;   // 6: margen superior del escenario
    if (w <= 0 || h <= 0) return;
    var escala = Math.min(w / ANCHO, h / ALTO);
    var cw = Math.floor(ANCHO * escala), ch = Math.round(cw * ALTO / ANCHO);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    lienzo.style.width = cw + "px"; lienzo.style.height = ch + "px";
    $("marco").style.setProperty("--escala", Math.max(.8, escala).toFixed(3));
    if (lienzo.width !== pw || lienzo.height !== ph) { lienzo.width = pw; lienzo.height = ph; }
    factor = pw / ANCHO;
  }

  // ---------- Cuadro de diálogo inferior (v0.4.0) ----------
  function cuadroAbierto() { return caja.modo === "dialogo"; }
  function decir(nombre, html) {
    $("cuadro-nombre").textContent = nombre;
    $("mensaje").innerHTML = html;
    $("cuadro").className = "cuadro dialogo";
    $("cuadro").hidden = false;
    caja.modo = "dialogo";
    teclas = {};
  }
  function cerrarCuadro() {
    $("cuadro").hidden = true;
    caja.modo = null;
    if (pantalla === "nivel" && !capaAbierta()) lienzo.focus();
  }
  function capaAbierta() {
    return ["acertijo", "pistas", "dialogo", "registro"].some(function (id) { return !$(id).hidden; });
  }
  function abrir(id) { $(id).hidden = false; }
  function cerrar(id) { $(id).hidden = true; if (pantalla === "nivel" && !capaAbierta()) lienzo.focus(); }
  function nivelPorId(id) { return C.niveles.filter(function (n) { return n.id === id; })[0]; }
  function indiceNivel(id) { return IDS.indexOf(id); }

  /**
   * Nota breve en el cuadro inferior (introducción del nivel, avisos), sin bloquear al aprendiz. Para no tapar el
   * escenario, se oculta en cuanto el jugador empieza a caminar o, si no se mueve, al terminar un tiempo de lectura
   * (0.3 s por palabra, mínimo 6 s).
   */
  function mensaje(html) {
    if (cuadroAbierto()) return;   // no reemplaza un diálogo abierto
    $("cuadro-nombre").textContent = "";
    $("mensaje").innerHTML = html;
    $("cuadro").className = "cuadro nota";
    $("cuadro").hidden = false;
    caja.modo = "nota";
    var palabras = $("mensaje").textContent.trim().split(/\s+/).length;
    caja.vence = performance.now() + Math.max(6000, palabras * 300);
  }

  function dialogo(titulo, texto, botones) {
    $("dl-titulo").textContent = titulo;
    $("dl-texto").innerHTML = texto;
    var cont = $("dl-botones");
    cont.innerHTML = "";
    botones.forEach(function (b) {
      var el = document.createElement("button");
      el.textContent = b.texto;
      if (b.pri) el.className = "pri";
      el.addEventListener("click", function () { cerrar("dialogo"); if (b.accion) b.accion(); });
      cont.appendChild(el);
    });
    abrir("dialogo");
    cont.lastChild.focus();
  }

  function guardarSeguro() {
    var ok = G.guardar(progreso);
    if (!ok) {
      mensaje("<b>No se pudo guardar tu avance</b> (el navegador no tiene espacio o bloquea el almacenamiento). Puedes seguir jugando; se intentará de nuevo en el próximo guardado.");
      G.anotar("error_guardado", "ERR-004");
    }
    return ok;
  }

  function resumen(p) {
    var completos = IDS.filter(function (id) { return p.niveles[id].completado; }).length;
    var txt = completos + " de 3 niveles completados · " + R.total(p, IDS) + " puntos";
    if (p.enCurso && p.enCurso.nivel) {
      var n = p.enCurso.pistasVistas.length;
      txt += " · en curso: " + nivelPorId(p.enCurso.nivel).nombre + " (" + n + (n === 1 ? " pista usada)" : " pistas usadas)");
    }
    return txt;
  }

  // ---------- Inicio (INT-001, ERR-003, ERR-007, ERR-008) ----------
  function pintarInicio() {
    $("txt-mision").textContent = C.mision;
    $("txt-aviso").textContent = C.aviso;
    var c = G.cargar();
    var hay = c.estado === "ok";
    $("btn-continuar").hidden = !hay;
    $("txt-avance").textContent = hay ? "Avance guardado: " + resumen(c.progreso)
      : (c.estado === "ilegible" ? "No se pudo leer el avance guardado. Puedes iniciar una nueva partida." : "");
    var cont = $("recorrido");
    cont.innerHTML = "";
    C.niveles.forEach(function (n, i) {
      var b = document.createElement("button");
      var est = "Bloqueado", cls = "bloqueado";
      if (hay) {
        var pn = c.progreso.niveles[n.id];
        if (pn && pn.completado) { est = "Completado · " + pn.puntos + " puntos"; cls = "completado"; }
        else if (c.progreso.enCurso && c.progreso.enCurso.nivel === n.id) { est = "Disponible"; cls = ""; }
      } else if (i === 0) { est = "Disponible"; cls = ""; }
      b.className = cls;
      b.dataset.nivel = n.id;
      b.innerHTML = '<canvas width="420" height="184" aria-hidden="true"></canvas><span class="nombre">' + n.nombre + '</span><span class="estado">' + est + "</span>";
      D.miniatura(b.querySelector("canvas"), n);
      b.addEventListener("click", function () { elegirNivel(n.id, c); });
      cont.appendChild(b);
    });
  }

  function elegirNivel(id, c) {
    if (c.estado !== "ok") {
      if (id === IDS[0]) nuevaPartida(); else avisoBloqueado();
      return;
    }
    var pn = c.progreso.niveles[id];
    if (pn && pn.completado) {
      dialogo("Nivel ya completado", "Ya completaste este nivel y sus puntos ya se contaron. Resolverlo de nuevo no suma puntos (RN-008).", [{ texto: "Entendido", pri: true }]);
      G.anotar("nivel_completado_reintento", id + ": sin puntos adicionales");
      return;
    }
    if (c.progreso.enCurso && c.progreso.enCurso.nivel === id) { continuar(); return; }
    avisoBloqueado();
  }

  function avisoBloqueado() {
    dialogo("Nivel bloqueado", "Primero debes completar el nivel anterior.", [{ texto: "Entendido", pri: true }]);
    G.anotar("nivel_bloqueado", "ERR-002");
  }

  function nuevaPartida() {
    var c = G.cargar();
    var crear = function () {
      progreso = G.nuevoProgreso(C.version, IDS);
      guardarSeguro();
      G.anotar("partida_nueva", VERSION);
      iniciarNivel(IDS[0]);
    };
    if (c.estado === "ok") {
      dialogo("¿Iniciar una nueva partida?",
        "Se reemplazará tu avance guardado (" + resumen(c.progreso) + ").",
        [{ texto: "Cancelar", accion: function () { G.anotar("partida_nueva_cancelada", "se conserva el avance"); } },
         { texto: "Sí, reiniciar", pri: true, accion: crear }]);
    } else {
      crear();
    }
  }

  function continuar() {
    var c = G.cargar();
    if (c.estado !== "ok") { pintarInicio(); return; }
    if (!R.compatible(c.progreso.versionContenido, C.version)) {
      G.anotar("partida_incompatible", "guardada " + c.progreso.versionContenido + " / publicada " + C.version);
      dialogo("El contenido del juego cambió",
        "Tu avance se guardó con una versión del contenido (" + c.progreso.versionContenido + ") que ya no es compatible con la publicada (" + C.version + "). Para jugar hay que reiniciar la partida. Si cancelas, tu avance no se borra.",
        [{ texto: "Cancelar" },
         { texto: "Reiniciar partida", pri: true, accion: function () { G.borrar(); nuevaPartida(); } }]);
      return;
    }
    progreso = c.progreso;
    if (!progreso.enCurso.nivel) { mostrarFinal(); return; }
    G.anotar("continuar", progreso.enCurso.nivel + " desde su inicio; pistas conservadas: " + progreso.enCurso.pistasVistas.length);
    iniciarNivel(progreso.enCurso.nivel);
  }

  // ---------- Nivel (RF-001, RF-007) ----------
  function iniciarNivel(id) {
    nivel = nivelPorId(id);
    if (progreso.enCurso.nivel !== id) progreso.enCurso = { nivel: id, pistasVistas: [] };
    recogidas = [];
    colocadas = nivel.acertijo.casillas.map(function () { return null; });
    elegida = null;
    mapa = M.de(nivel);
    jugador = { x: M.INICIO.x, y: M.INICIO.y };   // sobre el pasto, debajo del horizonte (js/mapa.js)
    anim = { dir: "abajo", fase: 0, caminando: false };
    pistasCompletado = null;
    cerrarCuadro();
    mostrarPantalla("nivel");
    actualizarHud();
    mensaje("<b>" + nivel.nombre + ".</b> " + nivel.introduccion);
  }

  // Al completar un nivel, progreso.enCurso ya apunta al siguiente; el HUD sigue mostrando las pistas del nivel
  // recién completado hasta que el jugador pulsa «Ir al siguiente nivel» (solo pantalla: no cambia lo guardado).
  var pistasCompletado = null;

  function actualizarHud() {
    var n = pistasCompletado !== null ? pistasCompletado : progreso.enCurso.pistasVistas.length;
    $("hud-nivel").textContent = nivel.nombre;
    $("hud-piezas").textContent = "Piezas: " + recogidas.length + "/" + nivel.piezas.length;
    $("hud-pistas").textContent = "Pistas usadas: " + n + " (" + R.puntaje(n) + " pts posibles)";
    $("hud-total").textContent = "Total: " + R.total(progreso, IDS) + " pts";
    $("btn-pistas").textContent = "Pistas (" + (R.MAX_PISTAS - n) + ")";
    actualizarMision();
  }

  // ---------- Barra de misión (v0.4.0): qué hacer ahora ----------
  // Artículo y plural según el nombre de las piezas del nivel: «las escenas», «los glifos», «las inscripciones».
  var PLURALES = { escena: "las escenas", glifo: "los glifos", "inscripción": "las inscripciones" };
  function piezasConArticulo() {
    var pref = (nivel.piezas[0] && nivel.piezas[0].nombre.split(":")[0] || "").trim().toLowerCase();
    return PLURALES[pref] || "las piezas";
  }
  function textoMision() {
    var s = piezasConArticulo();
    if (pistasCompletado !== null) return "¡Fragmento recuperado!";
    if (!$("acertijo").hidden) return "Ordena " + s + " en el códice";
    if (recogidas.length < nivel.piezas.length) return "Recoge " + s + " " + recogidas.length + "/" + nivel.piezas.length;
    return "Lleva " + s + " al códice";
  }
  function actualizarMision() {
    if (!nivel) return;
    var t = textoMision();
    if ($("mision-actual").textContent !== t) $("mision-actual").textContent = t;
  }

  function interactivos() {
    var lista = [];
    nivel.piezas.forEach(function (p) { if (recogidas.indexOf(p.id) === -1) lista.push({ tipo: "pieza", x: p.x, y: p.y, dato: p }); });
    nivel.estelas.forEach(function (e, i) { lista.push({ tipo: "estela", x: e.x, y: e.y, dato: e, i: i }); });
    lista.push({ tipo: "altar", x: nivel.altar.x, y: nivel.altar.y });
    return lista;
  }

  function cercano() {
    var mejor = null, dmin = ALCANCE;
    interactivos().forEach(function (o) {
      var d = Math.hypot(o.x - jugador.x, o.y - jugador.y);
      if (d < dmin) { dmin = d; mejor = o; }
    });
    return mejor;
  }

  function interactuar(obj) {
    if (!obj) { mensaje("No hay nada que examinar aquí. Acércate a lo que brilla."); return; }
    if (obj.tipo === "pieza") {
      recogidas.push(obj.dato.id);
      decir(obj.dato.nombre, "<b>Recogiste: " + obj.dato.nombre + ".</b> " + obj.dato.texto + '<span class="tipo">' + TIPOS[obj.dato.tipo] + "</span>");
      G.anotar("pieza_recogida", nivel.id + ": " + obj.dato.id + " (" + recogidas.length + "/" + nivel.piezas.length + ")");
      actualizarHud();
    } else if (obj.tipo === "estela") {
      decir("Estela", obj.dato.texto + '<span class="tipo">' + TIPOS[obj.dato.tipo] + "</span>");
    } else if (obj.tipo === "altar") {
      var faltan = nivel.piezas.length - recogidas.length;
      if (faltan > 0) {
        decir("El códice", "Te " + (faltan === 1 ? "falta 1 pieza" : "faltan " + faltan + " piezas") + " para armar la respuesta. Sigue explorando.");
        G.anotar("acertijo_sin_piezas", nivel.id + ": faltan " + faltan);
      } else {
        abrirAcertijo();
      }
    }
  }

  // ---------- Acertijo (RF-002, RF-003, RN-001, RN-007) ----------
  function abrirAcertijo() {
    var a = nivel.acertijo;
    $("ac-titulo").textContent = "Acertijo · " + nivel.nombre;
    $("ac-enunciado").textContent = a.enunciado;
    $("ac-retro").textContent = "";
    $("ac-retro").className = "retro";
    pintarAcertijo();
    abrir("acertijo");
    G.anotar("acertijo_abierto", nivel.id);
  }

  function pintarAcertijo() {
    var a = nivel.acertijo;
    var cols = Math.max.apply(null, a.casillas.map(function (c) { return c.x; })) + 1;
    var filas = Math.max.apply(null, a.casillas.map(function (c) { return c.y; })) + 1;
    var cont = $("ac-casillas");
    cont.style.gridTemplateColumns = "repeat(" + cols + ", 150px)";
    cont.style.gridTemplateRows = "repeat(" + filas + ", auto)";
    cont.innerHTML = "";
    a.casillas.forEach(function (c, i) {
      var d = document.createElement("div");
      d.className = "casilla" + (colocadas[i] ? " llena" : "");
      d.style.gridColumn = (c.x + 1);
      d.style.gridRow = (c.y + 1);
      d.dataset.casilla = i;
      var pieza = colocadas[i] ? nivel.piezas.filter(function (p) { return p.id === colocadas[i]; })[0] : null;
      d.innerHTML = (c.etiqueta ? '<span class="etq">' + c.etiqueta + "</span>" : "") + (pieza ? pieza.nombre : "Vacía");
      d.addEventListener("click", function () { clicCasilla(i); });
      cont.appendChild(d);
    });
    var piezas = $("ac-piezas");
    piezas.innerHTML = "";
    recogidas.forEach(function (id) {
      var p = nivel.piezas.filter(function (x) { return x.id === id; })[0];
      var b = document.createElement("button");
      b.className = "pieza" + (elegida === id ? " elegida" : "") + (colocadas.indexOf(id) !== -1 ? " usada" : "");
      var ic = document.createElement("canvas");
      ic.width = 68; ic.height = 68; ic.setAttribute("aria-hidden", "true");
      D.icono(ic);
      b.appendChild(ic);
      b.appendChild(document.createTextNode(p.nombre));
      b.title = p.texto;
      b.dataset.pieza = id;
      b.addEventListener("click", function () { elegida = (elegida === id ? null : id); pintarAcertijo(); });
      piezas.appendChild(b);
    });
    $("ac-comprobar").disabled = colocadas.indexOf(null) !== -1;
    var n = progreso.enCurso.pistasVistas.length;
    $("ac-pista").textContent = n >= R.MAX_PISTAS ? "Ver pistas (sin pistas nuevas)" : "Pedir pista (quedan " + (R.MAX_PISTAS - n) + ") −10";
    requestAnimationFrame(dibujarRuta);
  }

  function dibujarRuta() {
    var svg = $("ac-ruta"), a = nivel.acertijo;
    svg.innerHTML = "";
    if (!a.ruta) return;
    var tab = svg.parentNode.getBoundingClientRect();
    var pts = Array.prototype.map.call(document.querySelectorAll("#ac-casillas .casilla"), function (el) {
      var r = el.getBoundingClientRect();
      return [r.left - tab.left + r.width / 2, r.top - tab.top + r.height / 2];
    });
    var d = pts.map(function (p, i) { return (i ? "L" : "M") + p[0] + " " + p[1]; }).join(" ");
    svg.innerHTML = '<path d="' + d + '" fill="none" stroke="#1b1511" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#b23a1e" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  function clicCasilla(i) {
    if (elegida) {
      var previa = colocadas.indexOf(elegida);
      if (previa !== -1) colocadas[previa] = null;
      colocadas[i] = elegida;
      elegida = null;
    } else if (colocadas[i]) {
      colocadas[i] = null;
    }
    pintarAcertijo();
  }

  function comprobar() {
    var ev = R.evaluarRespuesta(colocadas, nivel.acertijo.respuesta);
    var retro = $("ac-retro");
    if (!ev.correcta) {
      retro.className = "retro mal";
      retro.textContent = nivel.acertijo.retro + " (" + ev.enSuLugar + " de " + ev.total + " en su lugar; puedes intentarlo de nuevo).";
      G.anotar("respuesta_incorrecta", nivel.id + ": " + ev.enSuLugar + "/" + ev.total + " en su lugar; sin descuento (RN-007)");
      return;
    }
    retro.className = "retro bien";
    retro.textContent = "¡Correcto!";
    completarNivel();
  }

  // ---------- Pistas (RF-004, RN-005, RN-006, CAM-014) ----------
  function pintarPistas() {
    var lista = $("lista-pistas");
    lista.innerHTML = "";
    var vistas = progreso.enCurso.pistasVistas;
    vistas.slice().sort().forEach(function (i) {
      var li = document.createElement("li");
      li.textContent = nivel.acertijo.pistas[i];
      li.value = i + 1;
      lista.appendChild(li);
    });
    if (!vistas.length) lista.innerHTML = "<li>Aún no has pedido pistas en este nivel.</li>";
    $("pi-pedir").disabled = vistas.length >= R.MAX_PISTAS;
    $("pi-pedir").textContent = vistas.length >= R.MAX_PISTAS ? "Ya no quedan pistas" : "Pedir pista nueva (−10)";
  }

  function abrirPistas() {
    pintarPistas();
    abrir("pistas");
    if (progreso.enCurso.pistasVistas.length) G.anotar("pistas_revisadas", nivel.id + ": sin descuento (RN-006)");
  }

  function pedirPista() {
    var idx = R.siguientePista(progreso.enCurso.pistasVistas);
    if (idx === -1) { pintarPistas(); return; }
    var r = R.registrarPista(progreso.enCurso.pistasVistas, idx);
    progreso.enCurso.pistasVistas = r.pistas;
    guardarSeguro(); // CAM-014: el contador se guarda al consultar cada pista
    var n = r.pistas.length;
    G.anotar("pista_solicitada", nivel.id + ": pista " + (idx + 1) + ", −10; pistas usadas " + n + "; puntaje posible " + R.puntaje(n) + "; guardado");
    actualizarHud();
    pintarPistas();
    if (!$("acertijo").hidden) pintarAcertijo();
  }

  // ---------- Fin de nivel (RF-002, RF-005, RF-006, RN-008, CAM-015) ----------
  function completarNivel() {
    var id = nivel.id, pn = progreso.niveles[id];
    if (pn.completado) return; // RN-008: nunca se suman dos veces
    var pistas = progreso.enCurso.pistasVistas.length;
    pn.completado = true;
    pn.pistasUsadas = pistas;
    pn.puntos = R.puntaje(pistas);
    pn.fragmento = true;
    progreso.logros = R.logros(progreso, IDS);
    var sig = IDS[indiceNivel(id) + 1];
    progreso.enCurso = { nivel: sig || null, pistasVistas: [] };
    guardarSeguro();
    pistasCompletado = pistas;
    actualizarHud();
    G.anotar("nivel_resuelto", id + ": " + pn.puntos + " puntos (" + pistas + " pistas); total " + R.total(progreso, IDS));
    G.anotar("fragmento_obtenido", id + ": " + nivel.fragmento + "; guardado en el progreso");
    var letra = ["a", "b", "c"][indiceNivel(id)];
    setTimeout(function () {
      cerrar("acertijo");
      dialogo("¡Recuperaste un fragmento!",
        "<b>" + nivel.fragmento + "</b><br>Puntos de este nivel: <b>" + pn.puntos + "</b> (" + pistas + (pistas === 1 ? " pista" : " pistas") + ").<br>Logro (" + letra + "): completar " + nivel.nombre.split(" · ")[0].toLowerCase() + ".<br>Fragmentos: " + IDS.filter(function (x) { return progreso.niveles[x].fragmento; }).length + " de 3.",
        [{ texto: sig ? "Ir al siguiente nivel" : "Reunir los fragmentos", pri: true, accion: function () { if (sig) iniciarNivel(sig); else mostrarFinal(); } }]);
    }, 500);
  }

  // ---------- Final (RN-009, CAM-016) ----------
  function mostrarFinal() {
    mostrarPantalla("final");
    var lam = $("lamina");
    lam.innerHTML = '<canvas width="900" height="300" role="img" aria-label="Lámina reconstruida con los tres fragmentos: ' +
      C.niveles.map(function (n) { return n.fragmento; }).join(", ") + '. Recreación ficticia, no es un documento histórico."></canvas>';
    D.lamina(lam.firstChild, C);
    var filas = "<tr><th>Nivel</th><th>Pistas</th><th>Puntos</th></tr>";
    C.niveles.forEach(function (n) {
      var pn = progreso.niveles[n.id];
      filas += "<tr><td>" + n.nombre + "</td><td>" + pn.pistasUsadas + "</td><td>" + pn.puntos + "</td></tr>";
    });
    var tot = R.total(progreso, IDS);
    filas += "<tr><th>Total</th><th></th><th>" + tot + " de 300</th></tr>";
    $("tabla-final").innerHTML = filas;
    var logros = R.logros(progreso, IDS);
    var nombres = { a: "(a) Completar el nivel 1", b: "(b) Completar el nivel 2", c: "(c) Completar el nivel 3", d: "(d) Terminar el recorrido sin pedir pistas" };
    $("lista-logros").innerHTML = ["a", "b", "c", "d"].map(function (l) {
      var ok = logros.indexOf(l) !== -1;
      return '<li class="' + (ok ? "si" : "no") + '">' + (ok ? "✓ " : "✗ ") + nombres[l] + "</li>";
    }).join("");
    $("txt-aviso-final").textContent = C.aviso;
    G.anotar("final", "lámina reconstruida sin puntos adicionales; total " + tot + "; logros " + logros.join(","));
  }

  // ---------- Registro de prueba ----------
  function abrirRegistro() {
    var reg = G.leerRegistro();
    var filas = "<tr><th>Hora</th><th>Evento</th><th>Detalle</th></tr>";
    reg.slice().reverse().forEach(function (e) {
      filas += "<tr><td>" + new Date(e.hora).toLocaleString("es-MX") + "</td><td>" + e.evento + "</td><td>" + e.detalle + "</td></tr>";
    });
    $("tabla-registro").innerHTML = filas;
    var c = G.cargar();
    $("registro-estado").textContent = c.estado === "ok" ? JSON.stringify(c.progreso, null, 2) : "(sin progreso guardado: " + c.estado + ")";
    abrir("registro");
  }

  function descargarRegistro() {
    var reg = G.leerRegistro();
    var c = G.cargar();
    var txt = "Reto Mixteca · Registro de prueba\nVersión: " + VERSION + "\nGenerado: " + new Date().toLocaleString("es-MX") + "\nNavegador: " + navigator.userAgent + "\n\n";
    reg.forEach(function (e) { txt += new Date(e.hora).toLocaleString("es-MX") + "\t" + e.evento + "\t" + e.detalle + "\n"; });
    txt += "\nProgreso guardado:\n" + (c.estado === "ok" ? JSON.stringify(c.progreso, null, 2) : c.estado) + "\n";
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain;charset=utf-8" }));
    a.download = "registro_prueba_reto_mixteca.txt";
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- Dibujo ----------
  // El fondo (suelo, horizonte, decoración y ambiente) se pinta una vez y se reutiliza (js/dibujo.js).
  function dibujar() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(D.fondo(nivel, ANCHO, ALTO, factor), 0, 0, lienzo.width, lienzo.height);
    ctx.setTransform(lienzo.width / ANCHO, 0, 0, lienzo.height / ALTO, 0, 0);
    var cerca = cercano();
    nivel.estelas.forEach(function (e) { D.estela(ctx, e, cerca && cerca.tipo === "estela" && cerca.dato === e); });
    D.altar(ctx, nivel.altar, cerca && cerca.tipo === "altar");
    nivel.piezas.forEach(function (p) { if (recogidas.indexOf(p.id) === -1) D.pieza(ctx, p, pulso); });
    D.aprendiz(ctx, jugador.x, jugador.y, anim.dir, anim.fase, anim.caminando);
    if (cerca && !capaAbierta() && !cuadroAbierto()) {
      D.globo(ctx, cerca, cerca.tipo === "pieza" ? "recoger" : cerca.tipo === "estela" ? "leer" : "abrir", pulso);
    }
  }

  // ---------- Bucle ----------
  function cuadro(t) {
    var dt = Math.min(0.05, (t - t0) / 1000 || 0);
    t0 = t; pulso += dt;
    if (pantalla === "nivel" && nivel) {
      anim.caminando = false;
      if (!capaAbierta() && !cuadroAbierto()) {
        var dx = (teclas.derecha ? 1 : 0) - (teclas.izquierda ? 1 : 0);
        var dy = (teclas.abajo ? 1 : 0) - (teclas.arriba ? 1 : 0);
        if (dx || dy) {
          var x0 = jugador.x, y0 = jugador.y;
          var len = Math.hypot(dx, dy), nx = jugador.x + dx / len * VELOCIDAD * dt, ny = jugador.y + dy / len * VELOCIDAD * dt;
          // Solo se camina por el área permitida (js/mapa.js): dentro del marco, debajo del horizonte, sin atravesar
          // obstáculos ni el agua (salvo por un puente). Cada eje por separado, para deslizarse junto a un borde.
          // Si el aprendiz ya estaba en un lugar no permitido, puede moverse hacia donde la invasión disminuye.
          var antes = mapa.invasion(jugador.x, jugador.y), vx = mapa.invasion(nx, jugador.y);
          if (vx === 0 || vx < antes) { jugador.x = nx; antes = vx; }
          var vy = mapa.invasion(jugador.x, ny);
          if (vy === 0 || vy < antes) jugador.y = ny;
          // hacia dónde mira: en diagonal conserva la dirección si es uno de los dos ejes; si no, gana la horizontal
          var h = dx > 0 ? "derecha" : dx < 0 ? "izquierda" : null, v = dy > 0 ? "abajo" : dy < 0 ? "arriba" : null;
          if (h && v) { if (anim.dir !== h && anim.dir !== v) anim.dir = h; } else anim.dir = h || v;
          // animación al caminar: solo si de verdad se movió (no contra un obstáculo)
          var avance = Math.hypot(jugador.x - x0, jugador.y - y0);
          if (avance > 0) {
            anim.caminando = true; anim.fase += avance * 0.16;
            if (caja.modo === "nota") cerrarCuadro();   // la nota se va en cuanto el jugador empieza a caminar
          }
        }
      }
      if (caja.modo === "nota" && t > caja.vence) cerrarCuadro();   // o al terminar su tiempo de lectura
      actualizarMision();
      dibujar();
    }
    requestAnimationFrame(cuadro);
  }

  var MAPA = { ArrowUp: "arriba", KeyW: "arriba", ArrowDown: "abajo", KeyS: "abajo", ArrowLeft: "izquierda", KeyA: "izquierda", ArrowRight: "derecha", KeyD: "derecha" };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      ["acertijo", "pistas", "registro"].forEach(function (id) { if (!$(id).hidden) cerrar(id); });
      if (cuadroAbierto() && !capaAbierta()) cerrarCuadro();
      return;
    }
    if (pantalla !== "nivel" || capaAbierta()) return;
    // Con el cuadro de diálogo abierto, el aprendiz no se mueve ni interactúa: E, espacio o Enter lo cierran.
    if (cuadroAbierto()) {
      if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") { e.preventDefault(); if (!e.repeat) cerrarCuadro(); }
      else if (MAPA[e.code]) e.preventDefault();
      return;
    }
    if (MAPA[e.code]) { teclas[MAPA[e.code]] = true; e.preventDefault(); }
    if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") { e.preventDefault(); interactuar(cercano()); }
    if (e.code === "KeyH") abrirPistas();
  });
  document.addEventListener("keyup", function (e) { if (MAPA[e.code]) teclas[MAPA[e.code]] = false; });
  window.addEventListener("blur", function () { teclas = {}; });

  $("cuadro").addEventListener("click", function () { if (cuadroAbierto()) cerrarCuadro(); });
  lienzo.addEventListener("click", function (e) {
    if (cuadroAbierto()) { cerrarCuadro(); return; }
    var r = lienzo.getBoundingClientRect();
    var x = (e.clientX - r.left) * ANCHO / r.width, y = (e.clientY - r.top) * ALTO / r.height;
    var obj = interactivos().filter(function (o) { return Math.hypot(o.x - x, o.y - y) < 28; })[0];
    if (!obj) return;
    if (Math.hypot(obj.x - jugador.x, obj.y - jugador.y) > ALCANCE) { mensaje("Acércate para examinarlo."); return; }
    interactuar(obj);
  });

  // ---------- Botones ----------
  $("btn-continuar").addEventListener("click", continuar);
  $("btn-nueva").addEventListener("click", nuevaPartida);
  $("btn-pistas").addEventListener("click", abrirPistas);
  $("btn-menu").addEventListener("click", function () { mostrarPantalla("inicio"); pintarInicio(); });
  $("ac-comprobar").addEventListener("click", comprobar);
  $("ac-pista").addEventListener("click", function () { abrirPistas(); });
  $("ac-cerrar").addEventListener("click", function () { cerrar("acertijo"); });
  $("pi-pedir").addEventListener("click", pedirPista);
  $("pi-cerrar").addEventListener("click", function () { cerrar("pistas"); });
  $("btn-volver").addEventListener("click", function () { mostrarPantalla("inicio"); pintarInicio(); });
  $("btn-registro").addEventListener("click", abrirRegistro);
  $("rg-cerrar").addEventListener("click", function () { cerrar("registro"); });
  $("rg-descargar").addEventListener("click", descargarRegistro);
  $("rg-borrar").addEventListener("click", function () { G.borrarRegistro(); abrirRegistro(); });
  window.addEventListener("resize", function () { ajustarLienzo(); if (!$("acertijo").hidden) dibujarRuta(); });
  if (window.ResizeObserver) new ResizeObserver(ajustarLienzo).observe($("escenario"));

  // ---------- Arranque ----------
  cargaInicial = G.cargar();
  $("version").textContent = "v" + VERSION_JUEGO + " · contenido " + C.version;
  G.anotar("carga_pagina", VERSION + "; " + (cargaInicial.estado === "ok"
    ? "avance encontrado: " + resumen(cargaInicial.progreso)
    : "sin avance guardado (" + cargaInicial.estado + ")"));
  pintarInicio();
  requestAnimationFrame(cuadro);

  // Apoyo para pruebas automatizadas: solo coloca al aprendiz junto a un objeto; las acciones se hacen con teclas y clics reales.
  window.RetoMixteca = {
    version: VERSION,
    estado: function () { return JSON.parse(JSON.stringify({ pantalla: pantalla, nivel: nivel && nivel.id, recogidas: recogidas, progreso: progreso })); },
    prueba: {
      posicion: function () { return { x: jugador.x, y: jugador.y }; },
      irA: function (destino) {
        var o = destino === "altar" ? nivel.altar
          : nivel.piezas.filter(function (p) { return p.id === destino; })[0] || nivel.estelas[destino];
        jugador.x = o.x; jugador.y = o.y + 30;
      }
    }
  };
})();
