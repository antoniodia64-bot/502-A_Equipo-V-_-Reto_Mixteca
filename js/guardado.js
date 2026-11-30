/*
 * Guardado del progreso en el navegador (RF-008, DAT-001, CAM-010, CAM-014).
 * - Se guarda al completar un nivel y al consultar cada pista (contador del nivel en curso).
 * - No se guardan posición ni piezas dentro de un nivel no terminado.
 * - Registro de eventos para documentar las pruebas (CA/CP-021).
 */
(function (global) {
  "use strict";

  var CLAVE = "retoMixteca.progreso";
  var CLAVE_REGISTRO = "retoMixteca.registro";

  function nuevoProgreso(versionContenido, idsNiveles) {
    var niveles = {};
    idsNiveles.forEach(function (id) {
      niveles[id] = { completado: false, puntos: 0, pistasUsadas: 0, fragmento: false };
    });
    return {
      versionContenido: versionContenido,
      creado: new Date().toISOString(),
      niveles: niveles,
      enCurso: { nivel: idsNiveles[0], pistasVistas: [] },
      logros: []
    };
  }

  /** Devuelve {estado:"vacio"|"ok"|"ilegible", progreso}. Nunca borra nada (ERR-003). */
  function cargar() {
    var crudo;
    try { crudo = global.localStorage.getItem(CLAVE); }
    catch (e) { return { estado: "ilegible", progreso: null }; }
    if (!crudo) return { estado: "vacio", progreso: null };
    try {
      var p = JSON.parse(crudo);
      if (!p || !p.niveles || !p.enCurso) return { estado: "ilegible", progreso: null };
      return { estado: "ok", progreso: p };
    } catch (e) {
      return { estado: "ilegible", progreso: null };
    }
  }

  /** Devuelve true si se guardó; false si falló (ERR-004). */
  function guardar(progreso) {
    try {
      global.localStorage.setItem(CLAVE, JSON.stringify(progreso));
      return true;
    } catch (e) {
      return false;
    }
  }

  function borrar() {
    try { global.localStorage.removeItem(CLAVE); } catch (e) { /* sin acceso */ }
  }

  function leerRegistro() {
    try { return JSON.parse(global.localStorage.getItem(CLAVE_REGISTRO) || "[]"); }
    catch (e) { return []; }
  }

  function anotar(evento, detalle) {
    var reg = leerRegistro();
    reg.push({ hora: new Date().toISOString(), evento: evento, detalle: detalle || "" });
    if (reg.length > 500) reg = reg.slice(-500);
    try { global.localStorage.setItem(CLAVE_REGISTRO, JSON.stringify(reg)); } catch (e) { /* sin espacio */ }
    return reg;
  }

  function borrarRegistro() {
    try { global.localStorage.removeItem(CLAVE_REGISTRO); } catch (e) { /* sin acceso */ }
  }

  global.Guardado = {
    nuevoProgreso: nuevoProgreso, cargar: cargar, guardar: guardar, borrar: borrar,
    leerRegistro: leerRegistro, anotar: anotar, borrarRegistro: borrarRegistro
  };
})(this);
