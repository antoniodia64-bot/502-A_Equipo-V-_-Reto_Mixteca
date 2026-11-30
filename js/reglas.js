/*
 * Reglas del juego (SRS v0.3, secciones 3.3 y 3.4).
 * Funciones puras: no dependen del navegador, para poder probarlas aisladas (CA/CP-003).
 */
(function (global) {
  "use strict";

  var PUNTOS_BASE = 100;      // RN-001
  var DESCUENTO_PISTA = 10;   // RN-001
  var MAX_PISTAS = 3;         // RN-005 (límite fijo)

  /** RN-001: puntaje = máximo(0; 100 − 10 × pistas solicitadas). */
  function puntaje(pistasSolicitadas) {
    var n = Number(pistasSolicitadas) || 0;
    return Math.max(0, PUNTOS_BASE - DESCUENTO_PISTA * n);
  }

  /** RN-006: solo la primera consulta de cada pista descuenta. Devuelve la lista sin duplicados. */
  function registrarPista(pistasVistas, indice) {
    var lista = (pistasVistas || []).slice();
    var nueva = lista.indexOf(indice) === -1;
    if (nueva) lista.push(indice);
    return { pistas: lista, descuenta: nueva };
  }

  /** Siguiente pista disponible (0, 1, 2) o -1 si ya se pidieron las tres. */
  function siguientePista(pistasVistas) {
    var vistas = pistasVistas || [];
    for (var i = 0; i < MAX_PISTAS; i++) if (vistas.indexOf(i) === -1) return i;
    return -1;
  }

  /** RN-002: logros a, b, c por nivel; d si se completan los tres sin ninguna pista. */
  function logros(progreso, idsNiveles) {
    var res = [];
    var letras = ["a", "b", "c"];
    var todos = true, sinPistas = true;
    idsNiveles.forEach(function (id, i) {
      var n = progreso.niveles[id];
      if (n && n.completado) {
        res.push(letras[i]);
        if (n.pistasUsadas > 0) sinPistas = false;
      } else {
        todos = false;
      }
    });
    if (todos && sinPistas) res.push("d");
    return res;
  }

  /** RN-009: el total solo suma los acertijos resueltos; la reconstrucción final no da puntos. Máximo 300. */
  function total(progreso, idsNiveles) {
    return idsNiveles.reduce(function (s, id) {
      var n = progreso.niveles[id];
      return s + (n && n.completado ? n.puntos : 0);
    }, 0);
  }

  /** Compara las casillas colocadas con la respuesta: cuántas están en su lugar (sin revelar cuáles). */
  function evaluarRespuesta(colocadas, respuesta) {
    var bien = 0;
    for (var i = 0; i < respuesta.length; i++) if (colocadas[i] === respuesta[i]) bien++;
    return { correcta: bien === respuesta.length, enSuLugar: bien, total: respuesta.length };
  }

  /** Versión mayor.menor: una partida es compatible si la versión mayor coincide (SRS 3.9, ERR-008). */
  function compatible(versionGuardada, versionActual) {
    if (!versionGuardada) return false;
    return String(versionGuardada).split(".")[0] === String(versionActual).split(".")[0];
  }

  var Reglas = {
    PUNTOS_BASE: PUNTOS_BASE, DESCUENTO_PISTA: DESCUENTO_PISTA, MAX_PISTAS: MAX_PISTAS,
    puntaje: puntaje, registrarPista: registrarPista, siguientePista: siguientePista,
    logros: logros, total: total, evaluarRespuesta: evaluarRespuesta, compatible: compatible
  };

  if (typeof module !== "undefined" && module.exports) module.exports = Reglas;
  else global.Reglas = Reglas;
})(this);
