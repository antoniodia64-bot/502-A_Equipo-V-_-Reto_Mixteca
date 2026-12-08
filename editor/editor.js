/*
 * Editor de contenido (RF-009). Herramienta interna: no forma parte del juego publicado (SRS 3.9).
 *
 * Tres copias del contenido:
 *   publicado  el que cargó el editor desde js/contenido.js (no cambia);
 *   guardado   el último contenido válido guardado con «Validar y guardar»; es el que se exporta;
 *   borrador   lo que se está editando en los formularios.
 * Un cambio inválido no se guarda: el borrador muestra los errores y el guardado se conserva (RN-004, ERR-005, ERR-006).
 */
(function () {
  "use strict";

  var V = window.Validacion;
  var NOMBRE_TIPO = { hecho: "Hecho documentado", adaptacion: "Adaptación visual", ficcion: "Ficción narrativa" };

  function copiar(o) { return JSON.parse(JSON.stringify(o)); }
  function iguales(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function $(id) { return document.getElementById(id); }

  var publicado = copiar(window.CONTENIDO);
  var guardado = copiar(publicado);
  var borrador = copiar(publicado);
  var exportado = true;          // el guardado ya está en disco (al inicio, es el publicado)
  var pestana = "general";

  /* ---------- Última versión válida guardada en este navegador (E5) ----------
   * Solo «Validar y guardar» con éxito la escribe; un rechazo (ERR-005, ERR-006) nunca la toca.
   * Al abrir el editor se recupera si se hizo sobre el mismo contenido publicado. Si el publicado cambió,
   * no se carga sola (para no reemplazar el contenido nuevo) y se avisa.
   */
  var CLAVE = "retoMixteca.editor";
  function leerLocal() {
    try { var t = window.localStorage.getItem(CLAVE); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function escribirLocal(dato) {
    try { window.localStorage.setItem(CLAVE, JSON.stringify(dato)); return true; } catch (e) { return false; }
  }
  function borrarLocal() { try { window.localStorage.removeItem(CLAVE); } catch (e) { /* sin almacenamiento */ } }
  function fecha(iso) { var d = new Date(iso); return isNaN(d) ? "fecha desconocida" : d.toLocaleString("es-MX"); }

  var recuperacion = null;   // { tipo: "recuperada" | "otra_base", local }
  (function recuperar() {
    var local = leerLocal();
    if (!local || !local.contenido) return;
    if (iguales(local.contenido, publicado)) { borrarLocal(); return; }   // ya se publicó: no hay nada que recuperar
    if (local.base === publicado.version && V.validar(local.contenido).valido) {
      guardado = copiar(local.contenido);
      borrador = copiar(guardado);
      exportado = !!local.exportado;
      recuperacion = { tipo: "recuperada", local: local };
    } else {
      recuperacion = { tipo: "otra_base", local: local };
    }
  })();

  /* ---------- Acceso por ruta: "niveles.0.piezas.1.texto" ---------- */

  function leer(obj, ruta) {
    return ruta.split(".").reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function escribir(obj, ruta, valor) {
    var p = ruta.split("."), o = obj;
    for (var i = 0; i < p.length - 1; i++) o = o[p[i]];
    if (valor === undefined) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = valor;
  }
  function idDe(ruta) { return "c-" + ruta.replace(/\./g, "-"); }

  /* ---------- Construcción de formularios ---------- */

  function el(tag, attrs, hijos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "texto") e.textContent = attrs[k];
      else if (k.indexOf("data-") === 0 || k === "for" || k === "role" || k.indexOf("aria-") === 0) e.setAttribute(k, attrs[k]);
      else e[k] = attrs[k];
    });
    (hijos || []).forEach(function (h) { if (h) e.appendChild(typeof h === "string" ? document.createTextNode(h) : h); });
    return e;
  }

  function etiqueta(texto, ruta) { return el("label", { "for": idDe(ruta), texto: texto }); }

  function entrada(ruta, opciones) {
    opciones = opciones || {};
    var valor = leer(borrador, ruta);
    var e;
    if (opciones.multilinea) e = el("textarea", { value: valor == null ? "" : String(valor) });
    else if (opciones.numero) e = el("input", { type: "number", value: valor == null ? "" : String(valor) });
    else e = el("input", { type: "text", value: valor == null ? "" : String(valor) });
    e.id = idDe(ruta);
    e.setAttribute("data-ruta", ruta);
    if (opciones.numero) e.setAttribute("data-numero", "1");
    if (opciones.reconstruir) e.setAttribute("data-reconstruir", "1");
    if (opciones.titulo) e.setAttribute("aria-label", opciones.titulo);
    return e;
  }

  /* opciones: [{ valor, texto }]; vacio: texto de la opción vacía; quitar: si se elige la vacía se borra el campo. */
  function selector(ruta, opciones, vacio, quitar, titulo) {
    var valor = leer(borrador, ruta);
    var s = el("select", {});
    s.id = idDe(ruta);
    s.setAttribute("data-ruta", ruta);
    if (quitar) s.setAttribute("data-quitar", "1");
    if (titulo) s.setAttribute("aria-label", titulo);
    if (vacio !== null) s.appendChild(el("option", { value: "", texto: vacio }));
    var hay = false;
    opciones.forEach(function (o) {
      if (o.valor === valor) hay = true;
      s.appendChild(el("option", { value: o.valor, texto: o.texto }));
    });
    // Una referencia rota se muestra tal cual para que se vea y se pueda corregir (RN-004).
    if (valor != null && valor !== "" && !hay) s.appendChild(el("option", { value: valor, texto: valor + " (no existe)" }));
    s.value = valor == null ? "" : valor;
    return s;
  }

  function opcionesTipo() { return V.TIPOS.map(function (t) { return { valor: t, texto: NOMBRE_TIPO[t] }; }); }
  function opcionesRecurso(n) { return (n.recursos || []).map(function (r) { return { valor: r.id, texto: r.id }; }); }

  function campo(texto, ruta, opciones) { return el("div", {}, [etiqueta(texto, ruta), entrada(ruta, opciones)]); }

  function boton(texto, accion, clase) {
    var b = el("button", { type: "button", texto: texto, className: clase || "" });
    b.addEventListener("click", accion);
    return b;
  }

  function idLibre(prefijo, usados) {
    for (var i = 1; ; i++) if (usados.indexOf(prefijo + i) === -1) return prefijo + i;
  }

  /* ---------- Paneles ---------- */

  function panelGeneral() {
    return el("div", {}, [
      el("fieldset", {}, [
        el("legend", { texto: "Datos generales" }),
        campo("Título", "titulo"),
        campo("Subtítulo", "subtitulo"),
        campo("Misión", "mision", { multilinea: true }),
        campo("Aviso de recreación ficticia", "aviso", { multilinea: true }),
        el("p", { className: "pequena", texto: "La versión no se edita: «Validar y guardar» la calcula (SRS 3.9). Sube la menor si solo cambian textos, pistas, respuestas, dificultad o recursos; la mayor si cambian acertijos, piezas o niveles." })
      ])
    ]);
  }

  function panelNivel(n, i) {
    var base = "niveles." + i;
    var idsPiezas = n.piezas.map(function (p) { return p.id; });

    // Recursos (DAT-003).
    var filasRec = (n.recursos || []).map(function (r, j) {
      var b = base + ".recursos." + j;
      return el("tr", {}, [
        el("td", {}, [entrada(b + ".id", { reconstruir: true, titulo: "Identificador del recurso " + (j + 1) })]),
        el("td", {}, [entrada(b + ".texto", { titulo: "Texto breve del recurso " + (j + 1) })]),
        el("td", {}, [entrada(b + ".imagen", { titulo: "Imagen del recurso " + (j + 1) })]),
        el("td", {}, [entrada(b + ".fuente", { titulo: "Fuente del recurso " + (j + 1) })]),
        el("td", {}, [entrada(b + ".permiso", { titulo: "Permiso de uso del recurso " + (j + 1) })]),
        el("td", {}, [selector(b + ".tipo", opcionesTipo(), "— sin tipo —", false, "Tipo de contenido del recurso " + (j + 1))]),
        el("td", {}, [boton("Quitar", function () { n.recursos.splice(j, 1); render(); }, "sec")])
      ]);
    });
    var recursos = el("fieldset", {}, [
      el("legend", { texto: "Recursos (imágenes)" }),
      el("p", { className: "pequena", texto: "Cada recurso necesita identificador, texto breve, imagen, fuente, permiso de uso y tipo de contenido (DAT-003)." }),
      filasRec.length ? el("table", {}, [
        el("tr", {}, ["Identificador", "Texto breve", "Imagen", "Fuente", "Permiso de uso", "Tipo de contenido", ""].map(function (t) { return el("th", { texto: t }); }))
      ].concat(filasRec)) : el("p", { className: "pequena", texto: "Este nivel no tiene recursos." }),
      boton("Agregar recurso", function () {
        n.recursos = n.recursos || [];
        var id = idLibre("rec" + (i + 1) + "-", n.recursos.map(function (r) { return r.id; }));
        n.recursos.push({ id: id, texto: "", imagen: "", fuente: "", permiso: "", tipo: "" });
        render();
      })
    ]);

    // Piezas.
    var filasPiezas = n.piezas.map(function (p, j) {
      var b = base + ".piezas." + j;
      return el("tr", {}, [
        el("td", {}, [entrada(b + ".id", { reconstruir: true, titulo: "Identificador de la pieza " + (j + 1) })]),
        el("td", {}, [entrada(b + ".nombre", { titulo: "Nombre de la pieza " + (j + 1) })]),
        el("td", {}, [entrada(b + ".texto", { titulo: "Texto de la pieza " + (j + 1) })]),
        el("td", {}, [selector(b + ".tipo", opcionesTipo(), "— sin tipo —", false, "Tipo de contenido de la pieza " + (j + 1))]),
        el("td", {}, [selector(b + ".recurso", opcionesRecurso(n), "— ninguno —", true, "Recurso de la pieza " + (j + 1))]),
        el("td", {}, [entrada(b + ".x", { numero: true, titulo: "Posición x de la pieza " + (j + 1) })]),
        el("td", {}, [entrada(b + ".y", { numero: true, titulo: "Posición y de la pieza " + (j + 1) })]),
        el("td", {}, [boton("Quitar", function () { n.piezas.splice(j, 1); render(); }, "sec")])
      ]);
    });
    var piezas = el("fieldset", {}, [
      el("legend", { texto: "Piezas" }),
      el("p", { className: "pequena", texto: "Cambiar, agregar o quitar piezas es un cambio de estructura: sube la versión mayor y las partidas guardadas dejan de ser compatibles (ERR-008)." }),
      el("table", {}, [
        el("tr", {}, ["Identificador", "Nombre", "Texto", "Tipo de contenido", "Recurso", "x", "y", ""].map(function (t) { return el("th", { texto: t }); }))
      ].concat(filasPiezas)),
      boton("Agregar pieza", function () {
        n.piezas.push({ id: idLibre(n.id + "p", idsPiezas), x: 480, y: 300, nombre: "Nueva pieza", texto: "", tipo: "adaptacion" });
        render();
      })
    ]);

    // Estelas: solo textos, tipo y recurso.
    var estelas = el("fieldset", {}, [el("legend", { texto: "Estelas" })].concat(n.estelas.map(function (e, j) {
      var b = base + ".estelas." + j;
      return el("div", {}, [
        campo("Estela " + (j + 1), b + ".texto", { multilinea: true }),
        el("div", { className: "fila-casilla" }, [
          el("span", { className: "pequena", texto: "Tipo y recurso" }),
          selector(b + ".tipo", opcionesTipo(), "— sin tipo —", false, "Tipo de contenido de la estela " + (j + 1)),
          selector(b + ".recurso", opcionesRecurso(n), "— ninguno —", true, "Recurso de la estela " + (j + 1))
        ])
      ]);
    })));

    // Acertijo (RN-004).
    var a = n.acertijo;
    var opcionesPiezas = n.piezas.map(function (p) { return { valor: p.id, texto: p.id + " · " + (p.nombre || "") }; });
    var casillas = (a.casillas || []).map(function (c, k) {
      return el("div", { className: "fila-casilla" }, [
        el("span", { texto: "Casilla " + (k + 1) }),
        entrada(base + ".acertijo.casillas." + k + ".etiqueta", { titulo: "Etiqueta de la casilla " + (k + 1) }),
        selector(base + ".acertijo.respuesta." + k, opcionesPiezas, "(vacía)", false, "Respuesta de la casilla " + (k + 1))
      ]);
    });
    var acertijo = el("fieldset", {}, [
      el("legend", { texto: "Acertijo" }),
      campo("Enunciado", base + ".acertijo.enunciado", { multilinea: true }),
      el("div", {}, [etiqueta("Dificultad (informativa: no cambia el puntaje ni cómo se juega)", base + ".acertijo.dificultad"),
        selector(base + ".acertijo.dificultad", V.DIFICULTADES.map(function (d) { return { valor: d, texto: d }; }), "— sin dificultad —", false)]),
      el("label", { texto: "Respuesta correcta: la pieza que va en cada casilla (etiqueta opcional, a la izquierda)" }),
      el("div", {}, casillas),
      campo("Retroalimentación ante respuesta incorrecta (sin revelar la solución)", base + ".acertijo.retro", { multilinea: true }),
      campo("Pista 1", base + ".acertijo.pistas.0", { multilinea: true }),
      campo("Pista 2", base + ".acertijo.pistas.1", { multilinea: true }),
      campo("Pista 3", base + ".acertijo.pistas.2", { multilinea: true }),
      el("div", {}, [etiqueta("Recurso del acertijo", base + ".acertijo.recurso"),
        selector(base + ".acertijo.recurso", opcionesRecurso(n), "— ninguno —", true)])
    ]);

    return el("div", {}, [
      el("fieldset", {}, [
        el("legend", { texto: "Nivel" }),
        campo("Nombre", base + ".nombre"),
        campo("Introducción", base + ".introduccion", { multilinea: true }),
        campo("Fragmento que se obtiene", base + ".fragmento")
      ]),
      acertijo, piezas, recursos, estelas
    ]);
  }

  function render() {
    var pestanas = $("ed-pestanas"), paneles = $("ed-paneles");
    pestanas.innerHTML = ""; paneles.innerHTML = "";
    var lista = [{ id: "general", nombre: "General", panel: panelGeneral() }].concat(
      (borrador.niveles || []).map(function (n, i) { return { id: n.id || ("nivel" + i), nombre: n.nombre || n.id, panel: panelNivel(n, i) }; }));
    lista.forEach(function (p) {
      var b = el("button", { type: "button", texto: p.nombre, role: "tab", "data-pestana": p.id, "aria-selected": String(p.id === pestana) });
      b.addEventListener("click", function () { pestana = p.id; render(); });
      pestanas.appendChild(b);
      var panel = el("section", { className: "ed-panel", role: "tabpanel", "data-panel": p.id }, [p.panel]);
      panel.hidden = p.id !== pestana;
      paneles.appendChild(panel);
    });
    actualizarEstado();
  }

  /* ---------- Edición ---------- */

  function alEditar(ev) {
    var e = ev.target, ruta = e.getAttribute && e.getAttribute("data-ruta");
    if (!ruta) return;
    var valor = e.value;
    if (e.getAttribute("data-numero")) valor = valor === "" ? "" : Number(valor);
    if (e.getAttribute("data-quitar") && valor === "") valor = undefined;
    escribir(borrador, ruta, valor);
    e.classList.remove("invalido");
    actualizarEstado();
  }
  $("ed-paneles").addEventListener("input", alEditar);
  $("ed-paneles").addEventListener("change", function (ev) {
    alEditar(ev);
    // Cambiar un identificador actualiza las listas de piezas y recursos de los selectores.
    if (ev.target.getAttribute && ev.target.getAttribute("data-reconstruir")) render();
  });

  function mostrarRecuperacion() {
    var caja = $("ed-recuperado"), hay = !!leerLocal();
    $("ed-olvidar").hidden = !hay;
    if (!recuperacion || !hay) { caja.hidden = true; return; }
    var l = recuperacion.local;
    caja.textContent = recuperacion.tipo === "recuperada"
      ? "Se recuperó la última versión válida guardada: " + l.version + " (guardada el " + fecha(l.fecha) + "). " +
        "Contenido publicado: " + publicado.version + "." + (l.exportado ? "" : " Aún no se ha exportado.")
      : "Hay una versión válida guardada (" + l.version + ", del " + fecha(l.fecha) + ") que se hizo sobre el contenido " + l.base +
        ", pero el contenido publicado ahora es " + publicado.version + ". No se cargó para no reemplazar el contenido publicado. " +
        "Si ya no la necesitas, usa «Descartar la versión guardada».";
    caja.setAttribute("data-tipo", recuperacion.tipo);
    caja.hidden = false;
  }

  function actualizarEstado() {
    var partes = ["Publicado: " + publicado.version, "Guardado: " + guardado.version];
    if (!iguales(borrador, guardado)) partes.push("hay cambios sin guardar");
    else if (!exportado) partes.push("guardado sin exportar");
    $("ed-estado").textContent = partes.join(" · ");
  }

  /* ---------- Validar y guardar (RF-009, RN-004) ---------- */

  function rutaDeCampo(c) {
    // "n1.acertijo.respuesta[3]" → "niveles.0.acertijo.respuesta.3"
    var partes = c.replace(/\[(\d+)\]/g, ".$1").split(".");
    var i = (borrador.niveles || []).map(function (n) { return n && n.id; }).indexOf(partes[0]);
    if (i === -1) return null;
    return ["niveles", i].concat(partes.slice(1)).join(".");
  }

  function marcar(ruta) {
    var todos = $("ed-paneles").querySelectorAll("[data-ruta]"), primero = null;
    Array.prototype.forEach.call(todos, function (e) {
      var r = e.getAttribute("data-ruta");
      if (r === ruta || r.indexOf(ruta + ".") === 0) { e.classList.add("invalido"); primero = primero || e; }
    });
    return primero;
  }

  function irAlCampo(c) {
    var ruta = rutaDeCampo(c);
    if (!ruta) return;
    var n = borrador.niveles[Number(ruta.split(".")[1])];
    if (pestana !== n.id) { pestana = n.id; render(); marcarErrores(ultimoResultado); }
    var e = marcar(ruta);
    if (e) { e.scrollIntoView({ block: "center" }); e.focus(); }
  }

  var ultimoResultado = null;
  function marcarErrores(r) {
    if (!r) return;
    r.errores.forEach(function (e) { var ruta = rutaDeCampo(e.campo); if (ruta) marcar(ruta); });
  }

  function mostrar(clase, nodos) {
    var caja = $("ed-resultado");
    caja.className = "ed-resultado " + clase;
    caja.innerHTML = "";
    nodos.forEach(function (n) { caja.appendChild(n); });
    caja.hidden = false;
  }

  function validarYGuardar() {
    render();
    var r = V.validar(borrador);
    ultimoResultado = r;
    if (!r.valido) {
      marcarErrores(r);
      mostrar("mal", [
        el("strong", { texto: "No se guardó: el cambio no es válido. Se conserva el contenido guardado (versión " + guardado.version + ")." }),
        el("ul", { id: "ed-errores" }, r.errores.map(function (e) {
          var li = el("li", { "data-codigo": e.codigo, "data-campo": e.campo });
          var enlace = el("a", { href: "#", texto: e.mensaje });
          enlace.addEventListener("click", function (ev) { ev.preventDefault(); irAlCampo(e.campo); });
          li.appendChild(enlace);
          return li;
        }))
      ]);
      actualizarEstado();
      return r;
    }
    var anterior = guardado.version;
    borrador.version = V.versionSiguiente(publicado, borrador);
    var cambio = borrador.version === publicado.version ? "sin cambios respecto al publicado"
      : borrador.version.split(".")[0] !== publicado.version.split(".")[0]
        ? "sube la versión mayor: las partidas guardadas con " + publicado.version + " dejarán de ser compatibles (ERR-008)"
        : "sube la versión menor: las partidas guardadas siguen siendo compatibles";
    exportado = exportado && iguales(borrador, guardado);
    guardado = copiar(borrador);
    // E5: conservar la última versión válida en este navegador (si no difiere del publicado, no hace falta)
    var conservada = true;
    if (iguales(guardado, publicado)) borrarLocal();
    else conservada = escribirLocal({ base: publicado.version, version: guardado.version, fecha: new Date().toISOString(), exportado: exportado, contenido: guardado });
    recuperacion = null;
    mostrarRecuperacion();
    mostrar("bien", [
      el("strong", { texto: "Contenido válido y guardado como versión " + guardado.version + "." }),
      el("span", { texto: " " + (anterior !== guardado.version ? "Antes: " + anterior + ". " : "") + "Versión: " + cambio + "." }),
      el("p", { texto: conservada ? "Se conserva en este navegador: si cierras o recargas el editor, se recupera esta versión."
        : "Atención: este navegador no permite conservarla; si cierras el editor se perderá. Expórtala antes de cerrar." }),
      el("p", { texto: "Para publicarlo: «Exportar contenido», reemplazar js/contenido.js en el repositorio por el archivo descargado y publicar." })
    ]);
    render();
    return r;
  }

  /* ---------- Exportar ---------- */

  function textoExportado() {
    var fecha = new Date().toISOString().slice(0, 10);
    return "/*\n" +
      " * Archivo de contenido con estructura fija (DAT-002, DAT-003, DAT-004; SRS 3.9).\n" +
      " * versión mayor.menor: cambiar textos, pistas, respuestas o dificultad sube la menor;\n" +
      " * cambiar acertijos, piezas o niveles sube la mayor (las partidas guardadas dejan de ser compatibles).\n" +
      " *\n" +
      " * Tipo de contenido (CAM-008): \"hecho\" = hecho documentado, \"adaptacion\" = adaptación visual del equipo,\n" +
      " * \"ficcion\" = ficción narrativa. Recursos (DAT-003): identificador, texto breve, imagen, fuente, permiso y tipo.\n" +
      " *\n" +
      " * Exportado con el editor de contenido (RF-009) el " + fecha + ". Versión " + guardado.version + ".\n" +
      " */\n" +
      "var CONTENIDO = " + JSON.stringify(guardado, null, 2) + ";\n" +
      "if (typeof module !== \"undefined\" && module.exports) module.exports = CONTENIDO;\n";
  }

  function exportar() {
    var blob = new Blob([textoExportado()], { type: "text/javascript;charset=utf-8" });
    var a = el("a", { href: URL.createObjectURL(blob), download: "contenido.js" });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    exportado = true;
    var local = leerLocal();
    if (local && iguales(local.contenido, guardado)) { local.exportado = true; escribirLocal(local); }
    var avisos = [el("strong", { texto: "Se exportó contenido.js, versión " + guardado.version + "." })];
    if (!iguales(borrador, guardado)) avisos.push(el("span", { texto: " Los cambios sin guardar no se incluyeron: usa «Validar y guardar» primero." }));
    mostrar("bien", avisos);
    actualizarEstado();
  }

  function descartar() {
    borrador = copiar(guardado);
    ultimoResultado = null;
    $("ed-resultado").hidden = true;
    render();
  }

  // Olvidar la versión guardada en este navegador y volver al contenido publicado.
  function olvidarGuardada() {
    var l = leerLocal();
    if (!l) return;
    if (!window.confirm("¿Descartar la versión guardada " + l.version + "? El editor volverá al contenido publicado (" + publicado.version + ").")) return;
    borrarLocal();
    recuperacion = null;
    guardado = copiar(publicado); borrador = copiar(publicado); exportado = true; ultimoResultado = null;
    mostrarRecuperacion();
    mostrar("bien", [el("strong", { texto: "Se descartó la versión guardada. El editor muestra el contenido publicado (" + publicado.version + ")." })]);
    render();
  }

  $("ed-validar").addEventListener("click", validarYGuardar);
  $("ed-exportar").addEventListener("click", exportar);
  $("ed-descartar").addEventListener("click", descartar);
  $("ed-olvidar").addEventListener("click", olvidarGuardada);
  window.addEventListener("beforeunload", function (ev) {
    if (!iguales(borrador, guardado) || !exportado) { ev.preventDefault(); ev.returnValue = ""; }
  });

  // Apoyo para las pruebas automáticas (tests/editor_e2e.py): solo lectura.
  window.EditorMixteca = {
    publicado: function () { return copiar(publicado); },
    guardado: function () { return copiar(guardado); },
    borrador: function () { return copiar(borrador); },
    almacenado: leerLocal,
    textoExportado: textoExportado
  };

  render();
  mostrarRecuperacion();
})();
