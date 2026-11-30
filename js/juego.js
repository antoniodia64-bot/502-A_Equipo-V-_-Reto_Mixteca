/*
 * Reto Mixteca · La lámina perdida
 * Lógica principal: pantallas, exploración, acertijos, pistas, guardado y final.
 * Requisitos: RF-001 a RF-008, RN-001 a RN-009, ERR-001 a ERR-008 (SRS v0.3).
 */
(function () {
  "use strict";

  var VERSION_JUEGO = "0.1.1";
  var C = window.CONTENIDO, R = window.Reglas, G = window.Guardado;
  var VERSION = "juego " + VERSION_JUEGO + " · contenido " + C.version;
  var IDS = C.niveles.map(function (n) { return n.id; });
  var ANCHO = 960, ALTO = 560, RADIO = 14, VELOCIDAD = 190, ALCANCE = 60;
  var TIPOS = { hecho: "Hecho documentado (en revisión)", adaptacion: "Adaptación visual del equipo", ficcion: "Ficción narrativa" };

  var $ = function (id) { return document.getElementById(id); };
  var lienzo = $("lienzo"), ctx = lienzo.getContext("2d");

  // ---------- Estado ----------
  var progreso = null;          // DAT-001 (se guarda)
  var cargaInicial = null;      // resultado de Guardado.cargar() al abrir la página
  var nivel = null;             // contenido del nivel en curso
  var recogidas = [];           // piezas recogidas en el nivel (no se guardan, CAM-010)
  var colocadas = [];           // piezas colocadas en las casillas del acertijo
  var elegida = null;           // pieza seleccionada en el acertijo
  var jugador = { x: 80, y: 120 };
  var teclas = {};
  var pantalla = "inicio";      // inicio | nivel | final
  var t0 = 0, pulso = 0;

  // ---------- Utilidades ----------
  function mostrarPantalla(id) {
    pantalla = id;
    ["inicio", "nivel", "final"].forEach(function (p) { $(p).classList.toggle("activa", p === id); });
    if (id === "nivel") lienzo.focus();
  }
  function capaAbierta() {
    return ["acertijo", "pistas", "dialogo", "registro"].some(function (id) { return !$(id).hidden; });
  }
  function abrir(id) { $(id).hidden = false; }
  function cerrar(id) { $(id).hidden = true; if (pantalla === "nivel" && !capaAbierta()) lienzo.focus(); }
  function nivelPorId(id) { return C.niveles.filter(function (n) { return n.id === id; })[0]; }
  function indiceNivel(id) { return IDS.indexOf(id); }

  function mensaje(html) { $("mensaje").innerHTML = html; }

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
      b.innerHTML = n.nombre + '<span class="estado">' + est + "</span>";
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
    jugador = { x: 70, y: 110 };
    mostrarPantalla("nivel");
    actualizarHud();
    mensaje("<b>" + nivel.nombre + ".</b> " + nivel.introduccion);
  }

  function actualizarHud() {
    var n = progreso.enCurso.pistasVistas.length;
    $("hud-nivel").textContent = nivel.nombre;
    $("hud-piezas").textContent = "Piezas: " + recogidas.length + "/" + nivel.piezas.length;
    $("hud-pistas").textContent = "Pistas usadas: " + n + " (" + R.puntaje(n) + " pts posibles)";
    $("hud-total").textContent = "Total: " + R.total(progreso, IDS) + " pts";
    $("btn-pistas").textContent = "Pistas (" + (R.MAX_PISTAS - n) + ")";
  }

  function solidos() {
    var s = [];
    nivel.decoracion.forEach(function (d) {
      if (!d.solido) return;
      if (d.t === "arbol") s.push({ x: d.x - 30, y: d.y - 30, w: 60, h: 70 });
      else s.push({ x: d.x, y: d.y, w: d.w, h: d.h });
    });
    return s;
  }

  function choca(x, y) {
    if (x < RADIO || y < RADIO || x > ANCHO - RADIO || y > ALTO - RADIO) return true;
    return solidos().some(function (r) {
      var cx = Math.max(r.x, Math.min(x, r.x + r.w)), cy = Math.max(r.y, Math.min(y, r.y + r.h));
      return (x - cx) * (x - cx) + (y - cy) * (y - cy) < RADIO * RADIO;
    });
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
      mensaje("<b>Recogiste: " + obj.dato.nombre + ".</b> " + obj.dato.texto + '<span class="tipo">' + TIPOS[obj.dato.tipo] + "</span>");
      G.anotar("pieza_recogida", nivel.id + ": " + obj.dato.id + " (" + recogidas.length + "/" + nivel.piezas.length + ")");
      actualizarHud();
    } else if (obj.tipo === "estela") {
      mensaje("<b>Estela.</b> " + obj.dato.texto + '<span class="tipo">' + TIPOS[obj.dato.tipo] + "</span>");
    } else if (obj.tipo === "altar") {
      var faltan = nivel.piezas.length - recogidas.length;
      if (faltan > 0) {
        mensaje("<b>El códice.</b> Te " + (faltan === 1 ? "falta 1 pieza" : "faltan " + faltan + " piezas") + " para armar la respuesta. Sigue explorando.");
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
      b.textContent = p.nombre;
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
    svg.innerHTML = '<path d="' + d + '" fill="none" stroke="#c0392b" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 0"/>';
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
    lam.innerHTML = "";
    C.niveles.forEach(function (n) {
      var d = document.createElement("div");
      d.textContent = n.fragmento;
      lam.appendChild(d);
    });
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
  function dibujar() {
    ctx.fillStyle = nivel.color;
    ctx.fillRect(0, 0, ANCHO, ALTO);
    ctx.fillStyle = "rgba(0,0,0,.035)";
    for (var gx = 0; gx < ANCHO; gx += 32) for (var gy = (gx / 32) % 2 * 16; gy < ALTO; gy += 32) ctx.fillRect(gx, gy, 2, 2);

    nivel.decoracion.forEach(function (d) {
      if (d.t === "rio") {
        ctx.strokeStyle = "#8fb6d6"; ctx.lineWidth = d.ancho; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); d.puntos.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
      } else if (d.t === "arbol") {
        ctx.fillStyle = "#7a5a33"; ctx.fillRect(d.x - 8, d.y, 16, 40);
        ctx.fillStyle = "#6f9e5c"; ctx.beginPath(); ctx.arc(d.x, d.y - 4, 34, 0, 7); ctx.fill();
      } else if (d.t === "roca") {
        ctx.fillStyle = "#9b958c"; redondeado(d.x, d.y, d.w, d.h, 12); ctx.fill();
      } else if (d.t === "cueva") {
        ctx.fillStyle = "#6e665d"; redondeado(d.x, d.y, d.w, d.h, 30); ctx.fill();
        ctx.fillStyle = "#2b2622"; ctx.beginPath(); ctx.ellipse(d.x + d.w / 2, d.y + d.h - 18, 22, 18, 0, Math.PI, 0); ctx.fill();
      } else if (d.t === "templo") {
        ctx.fillStyle = "#c9b79a"; ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = "#a8957a"; ctx.fillRect(d.x + 20, d.y - 30, 40, 30);
        ctx.fillStyle = "#5c4e3d";
        for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(d.x + 30 + k * 46, d.y + d.h, 12, 26, 0, Math.PI, 0); ctx.fill(); }
        ctx.fillStyle = "#3a3127"; ctx.font = "12px Segoe UI, sans-serif"; ctx.fillText("Ex convento", d.x + 64, d.y + 24);
      }
    });

    var cerca = cercano();
    nivel.estelas.forEach(function (e) {
      ctx.fillStyle = "#7d8fa3"; redondeado(e.x - 12, e.y - 26, 24, 46, 6); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 16px Segoe UI, sans-serif"; ctx.fillText("?", e.x - 4, e.y + 2);
    });

    // altar con el códice
    var al = nivel.altar;
    ctx.fillStyle = "#8a5a3c"; redondeado(al.x - 46, al.y - 18, 92, 40, 8); ctx.fill();
    ctx.fillStyle = "#e9d9b8"; ctx.fillRect(al.x - 36, al.y - 12, 72, 24);
    ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(al.x - 30, al.y - 6); ctx.lineTo(al.x - 30, al.y + 6); ctx.lineTo(al.x, al.y + 6); ctx.lineTo(al.x, al.y - 6); ctx.lineTo(al.x + 30, al.y - 6); ctx.stroke();
    ctx.fillStyle = "#3a2a1e"; ctx.font = "12px Segoe UI, sans-serif"; ctx.fillText("Códice", al.x - 18, al.y + 36);

    // piezas resaltadas
    var brillo = 0.5 + 0.5 * Math.sin(pulso * 4);
    nivel.piezas.forEach(function (p) {
      if (recogidas.indexOf(p.id) !== -1) return;
      ctx.fillStyle = "rgba(226,179,60," + (0.25 + 0.35 * brillo) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, 22 + 4 * brillo, 0, 7); ctx.fill();
      ctx.fillStyle = "#e9d9b8"; ctx.strokeStyle = "#8a6d3b"; ctx.lineWidth = 2;
      ctx.fillRect(p.x - 12, p.y - 9, 24, 18); ctx.strokeRect(p.x - 12, p.y - 9, 24, 18);
    });

    // jugador (aprendiz)
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(jugador.x, jugador.y + 13, 12, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#7a2e1f"; redondeado(jugador.x - 10, jugador.y - 6, 20, 20, 6); ctx.fill();
    ctx.fillStyle = "#c98f63"; ctx.beginPath(); ctx.arc(jugador.x, jugador.y - 12, 8, 0, 7); ctx.fill();

    if (cerca && !capaAbierta()) {
      var txt = cerca.tipo === "pieza" ? "E: recoger" : cerca.tipo === "estela" ? "E: leer" : "E: abrir el códice";
      ctx.font = "13px Segoe UI, sans-serif";
      var w = ctx.measureText(txt).width + 12;
      ctx.fillStyle = "rgba(29,29,31,.8)"; redondeado(cerca.x - w / 2, cerca.y - 52, w, 22, 5); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillText(txt, cerca.x - w / 2 + 6, cerca.y - 36);
    }
  }

  function redondeado(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---------- Bucle ----------
  function cuadro(t) {
    var dt = Math.min(0.05, (t - t0) / 1000 || 0);
    t0 = t; pulso += dt;
    if (pantalla === "nivel" && nivel) {
      if (!capaAbierta()) {
        var dx = (teclas.derecha ? 1 : 0) - (teclas.izquierda ? 1 : 0);
        var dy = (teclas.abajo ? 1 : 0) - (teclas.arriba ? 1 : 0);
        if (dx || dy) {
          var len = Math.hypot(dx, dy), nx = jugador.x + dx / len * VELOCIDAD * dt, ny = jugador.y + dy / len * VELOCIDAD * dt;
          if (!choca(nx, jugador.y)) jugador.x = nx;
          if (!choca(jugador.x, ny)) jugador.y = ny;
        }
      }
      dibujar();
    }
    requestAnimationFrame(cuadro);
  }

  var MAPA = { ArrowUp: "arriba", KeyW: "arriba", ArrowDown: "abajo", KeyS: "abajo", ArrowLeft: "izquierda", KeyA: "izquierda", ArrowRight: "derecha", KeyD: "derecha" };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { ["acertijo", "pistas", "registro"].forEach(function (id) { if (!$(id).hidden) cerrar(id); }); return; }
    if (pantalla !== "nivel" || capaAbierta()) return;
    if (MAPA[e.code]) { teclas[MAPA[e.code]] = true; e.preventDefault(); }
    if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") { e.preventDefault(); interactuar(cercano()); }
    if (e.code === "KeyH") abrirPistas();
  });
  document.addEventListener("keyup", function (e) { if (MAPA[e.code]) teclas[MAPA[e.code]] = false; });
  window.addEventListener("blur", function () { teclas = {}; });

  lienzo.addEventListener("click", function (e) {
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
  window.addEventListener("resize", function () { if (!$("acertijo").hidden) dibujarRuta(); });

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
