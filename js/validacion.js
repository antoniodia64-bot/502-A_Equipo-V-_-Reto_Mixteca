/*
 * Validación del archivo de contenido (RF-009, RN-004, DAT-003, ERR-005, ERR-006; SRS 3.7 y 3.9).
 * Funciones puras: no dependen del navegador y nunca modifican el contenido que reciben.
 * Las usan el editor (editor/index.html) y las pruebas (tests/validacion.test.js).
 *
 * RN-004: el editor valida antes de guardar: cada acertijo conserva al menos una respuesta correcta,
 * tiene exactamente tres pistas con texto y no hace referencia a piezas, respuestas o recursos inexistentes.
 * Un cambio inválido no se guarda y se conserva el contenido anterior.
 */
(function (global) {
  "use strict";

  var TIPOS = ["hecho", "adaptacion", "ficcion"];   // DAT-003, CAM-008
  var IDS_NIVELES = ["n1", "n2", "n3"];
  var PISTAS_POR_ACERTIJO = 3;                       // RN-004, RN-005
  var DIFICULTADES = ["baja", "media", "alta"];      // DAT-002: editable; solo informativa (no cambia puntaje ni juego)

  // Textos del SRS, sección 3.7 (ERR-005 y ERR-006).
  var MENSAJES = {
    "ERR-005": {
      condicion: "Cambio del editor inválido, incluida una referencia rota (RN-004)",
      recuperacion: "No se guarda; se conserva el contenido anterior."
    },
    "ERR-006": {
      condicion: "Recurso sin fuente, permiso o tipo de contenido (DAT-003)",
      recuperacion: "El editor no permite guardarlo. Completa la procedencia del recurso."
    }
  };

  function texto(v) { return typeof v === "string" && v.trim() !== ""; }
  function lista(v) { return Array.isArray(v) ? v : []; }

  /**
   * Valida un contenido completo.
   * Devuelve { valido, errores: [{ codigo, campo, motivo, mensaje }] }.
   * campo es la ruta completa, por ejemplo "n1.acertijo.respuesta[3]"; mensaje dice el campo y el motivo (ERR-005).
   */
  function validar(contenido) {
    var errores = [];
    function error(codigo, campo, motivo) {
      var m = MENSAJES[codigo];
      errores.push({
        codigo: codigo, campo: campo, motivo: motivo,
        mensaje: codigo + " · " + m.condicion + ". Campo: " + campo + ". Motivo: " + motivo + " " + m.recuperacion
      });
    }

    if (!contenido || typeof contenido !== "object") {
      error("ERR-005", "contenido", "No hay contenido.");
      return { valido: false, errores: errores };
    }
    if (!/^\d+\.\d+$/.test(String(contenido.version || ""))) {
      error("ERR-005", "version", "La versión debe tener la forma mayor.menor (por ejemplo 1.1).");
    }

    var niveles = lista(contenido.niveles);
    var ids = niveles.map(function (n) { return n && n.id; });
    if (JSON.stringify(ids) !== JSON.stringify(IDS_NIVELES)) {
      error("ERR-005", "niveles", "Debe haber exactamente tres niveles: " + IDS_NIVELES.join(", ") + ".");
    }

    var piezasVistas = {};
    niveles.forEach(function (nivel, i) {
      if (!nivel || typeof nivel !== "object") return;
      var nid = nivel.id || ("nivel" + (i + 1));
      function campo(c) { return nid + "." + c; }

      // Recursos (DAT-003): identificador, texto breve, imagen, fuente, permiso de uso, tipo de contenido.
      var recursos = {};
      lista(nivel.recursos).forEach(function (r, j) {
        var c = "recursos[" + j + "]";
        if (!r || !texto(r.id)) { error("ERR-005", campo(c + ".id"), "El recurso no tiene identificador."); return; }
        if (recursos[r.id]) error("ERR-005", campo(c + ".id"), "El identificador del recurso " + r.id + " está repetido.");
        recursos[r.id] = true;
        if (!texto(r.texto)) error("ERR-005", campo(c + ".texto"), "El recurso " + r.id + " no tiene texto breve.");
        if (!texto(r.imagen)) error("ERR-005", campo(c + ".imagen"), "El recurso " + r.id + " no indica su imagen.");
        if (!texto(r.fuente)) error("ERR-006", campo(c + ".fuente"), "El recurso " + r.id + " no tiene fuente.");
        if (!texto(r.permiso)) error("ERR-006", campo(c + ".permiso"), "El recurso " + r.id + " no tiene permiso de uso.");
        if (TIPOS.indexOf(r.tipo) === -1) error("ERR-006", campo(c + ".tipo"), "El recurso " + r.id + " no tiene tipo de contenido (hecho, adaptacion o ficcion).");
      });
      function revisarRecurso(obj, c) {
        if (obj && obj.recurso !== undefined && !recursos[obj.recurso]) {
          error("ERR-005", campo(c + ".recurso"), "Hace referencia a un recurso que no existe: " + obj.recurso + ".");
        }
      }

      // Piezas.
      var piezas = {};
      lista(nivel.piezas).forEach(function (p, j) {
        var c = "piezas[" + j + "]";
        if (!p || !texto(p.id)) { error("ERR-005", campo(c + ".id"), "La pieza no tiene identificador."); return; }
        if (piezasVistas[p.id]) error("ERR-005", campo(c + ".id"), "El identificador de pieza " + p.id + " está repetido.");
        piezasVistas[p.id] = true;
        piezas[p.id] = true;
        if (TIPOS.indexOf(p.tipo) === -1) error("ERR-005", campo(c + ".tipo"), "La pieza " + p.id + " no tiene tipo de contenido (hecho, adaptacion o ficcion).");
        revisarRecurso(p, c);
      });
      lista(nivel.estelas).forEach(function (e, j) { revisarRecurso(e, "estelas[" + j + "]"); });

      // Acertijo (RN-004).
      var a = nivel.acertijo;
      if (!a || typeof a !== "object") { error("ERR-005", campo("acertijo"), "El nivel no tiene acertijo."); return; }
      revisarRecurso(a, "acertijo");
      var resp = a.respuesta;
      if (!Array.isArray(resp) || resp.length === 0) {
        error("ERR-005", campo("acertijo.respuesta"), "El acertijo no tiene respuesta correcta.");
      } else {
        var usadas = {};
        resp.forEach(function (pid, k) {
          var c = "acertijo.respuesta[" + k + "]";
          if (!texto(pid)) { error("ERR-005", campo(c), "La casilla " + (k + 1) + " de la respuesta está vacía."); return; }
          if (!piezas[pid]) error("ERR-005", campo(c), "La respuesta hace referencia a una pieza que no existe en este nivel: " + pid + ".");
          if (usadas[pid]) error("ERR-005", campo(c), "La respuesta repite la pieza " + pid + ".");
          usadas[pid] = true;
        });
        if (lista(a.casillas).length !== resp.length) {
          error("ERR-005", campo("acertijo.casillas"), "La respuesta tiene " + resp.length + " piezas y el acertijo " + lista(a.casillas).length + " casillas.");
        }
      }
      var pistas = lista(a.pistas);
      if (pistas.length !== PISTAS_POR_ACERTIJO || !pistas.every(texto)) {
        error("ERR-005", campo("acertijo.pistas"), "El acertijo debe tener exactamente " + PISTAS_POR_ACERTIJO + " pistas con texto.");
      }
      if (!texto(a.enunciado)) error("ERR-005", campo("acertijo.enunciado"), "El acertijo no tiene enunciado.");
      if (!texto(a.retro)) error("ERR-005", campo("acertijo.retro"), "El acertijo no tiene retroalimentación.");
      if (DIFICULTADES.indexOf(a.dificultad) === -1) {
        error("ERR-005", campo("acertijo.dificultad"), "La dificultad debe ser " + DIFICULTADES.join(", ") + ".");
      }
    });

    return { valido: errores.length === 0, errores: errores };
  }

  /* Estructura que, si cambia, rompe las partidas guardadas: niveles, piezas y forma de cada acertijo. */
  function estructura(c) {
    return JSON.stringify(lista(c && c.niveles).map(function (n) {
      var a = (n && n.acertijo) || {};
      return {
        id: n && n.id,
        piezas: lista(n && n.piezas).map(function (p) { return p && p.id; }),
        casillas: lista(a.casillas).length,
        ruta: !!a.ruta
      };
    }));
  }

  /**
   * Versión mayor.menor del contenido nuevo (SRS 3.9): sube la menor si solo cambian textos, pistas, respuestas,
   * dificultad o recursos; la mayor si cambian acertijos, piezas o niveles. Sin cambios se conserva.
   */
  function versionSiguiente(anterior, nuevo) {
    var partes = String((anterior && anterior.version) || "0.0").split(".");
    var mayor = Number(partes[0]) || 0, menor = Number(partes[1]) || 0;
    var sinVersion = function (c) { var copia = JSON.parse(JSON.stringify(c || {})); delete copia.version; return JSON.stringify(copia); };
    if (sinVersion(anterior) === sinVersion(nuevo)) return mayor + "." + menor;
    if (estructura(anterior) !== estructura(nuevo)) return (mayor + 1) + ".0";
    return mayor + "." + (menor + 1);
  }

  var Validacion = {
    TIPOS: TIPOS, IDS_NIVELES: IDS_NIVELES, DIFICULTADES: DIFICULTADES, MENSAJES: MENSAJES,
    validar: validar, versionSiguiente: versionSiguiente
  };

  if (typeof module !== "undefined" && module.exports) module.exports = Validacion;
  else global.Validacion = Validacion;
})(this);
