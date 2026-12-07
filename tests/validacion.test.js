/* Pruebas aisladas de la validación del contenido (node tests/validacion.test.js). RF-009, RN-004, DAT-003, ERR-005, ERR-006. */
"use strict";
var V = require("../js/validacion.js");
var CONTENIDO = require("../js/contenido.js");
var resultados = [];

function prueba(id, descripcion, fn) {
  try { fn(); resultados.push([id, "APROBADA", descripcion]); }
  catch (e) { resultados.push([id, "FALLÓ", descripcion + " → " + e.message]); }
}
function igual(obtenido, esperado) {
  var a = JSON.stringify(obtenido), b = JSON.stringify(esperado);
  if (a !== b) throw new Error("esperado " + b + ", obtenido " + a);
}
function copia() { return JSON.parse(JSON.stringify(CONTENIDO)); }
function nivel(c, id) { return c.niveles.filter(function (n) { return n.id === id; })[0]; }
function codigos(r) { return r.errores.map(function (e) { return e.codigo; }); }
function rechazo(r, codigo, campo) {
  igual(r.valido, false);
  var e = r.errores.filter(function (e) { return e.codigo === codigo && e.campo === campo; })[0];
  if (!e) throw new Error("se esperaba " + codigo + " en " + campo + ", errores: " + JSON.stringify(r.errores.map(function (x) { return x.codigo + " " + x.campo; })));
  return e;
}
// Recurso completo según DAT-003; extra permite quitar (undefined) o cambiar campos.
function recurso(extra) {
  var r = { id: "img-arbol", texto: "El árbol de origen", imagen: "img/arbol.png", fuente: "Ilustración del equipo", permiso: "Propia", tipo: "adaptacion" };
  Object.keys(extra || {}).forEach(function (k) { if (extra[k] === undefined) delete r[k]; else r[k] = extra[k]; });
  return r;
}

prueba("RF-009", "El contenido publicado actual es válido", function () { var r = V.validar(copia()); igual(r.errores, []); igual(r.valido, true); });

prueba("DAT-003", "Contenido con un recurso completo y referenciado es válido", function () {
  var c = copia(); var n1 = nivel(c, "n1");
  n1.recursos = [recurso()]; n1.piezas[0].recurso = "img-arbol"; n1.acertijo.recurso = "img-arbol";
  igual(V.validar(c).errores, []);
});

prueba("CA/CP-010", "Acertijo sin respuesta correcta → ERR-005", function () {
  var c = copia(); nivel(c, "n2").acertijo.respuesta = [];
  rechazo(V.validar(c), "ERR-005", "n2.acertijo.respuesta");
  var d = copia(); delete nivel(d, "n2").acertijo.respuesta;
  rechazo(V.validar(d), "ERR-005", "n2.acertijo.respuesta");
});

prueba("CA/CP-010", "Respuesta con una casilla vacía → ERR-005", function () {
  var c = copia(); nivel(c, "n2").acertijo.respuesta[1] = "";
  rechazo(V.validar(c), "ERR-005", "n2.acertijo.respuesta[1]");
});

prueba("CA/CP-020", "Respuesta que usa una pieza inexistente → ERR-005", function () {
  var c = copia(); nivel(c, "n1").acertijo.respuesta[3] = "e9";
  rechazo(V.validar(c), "ERR-005", "n1.acertijo.respuesta[3]");
});

prueba("CA/CP-020", "Borrar una pieza que la respuesta usa → ERR-005", function () {
  var c = copia(); var n1 = nivel(c, "n1");
  n1.piezas = n1.piezas.filter(function (p) { return p.id !== "e4"; });
  rechazo(V.validar(c), "ERR-005", "n1.acertijo.respuesta[3]");
});

prueba("CA/CP-020", "Pieza de otro nivel en la respuesta → ERR-005", function () {
  var c = copia(); nivel(c, "n3").acertijo.respuesta[0] = "e1";
  rechazo(V.validar(c), "ERR-005", "n3.acertijo.respuesta[0]");
});

prueba("RN-004", "Acertijo o pieza que usa un recurso inexistente → ERR-005", function () {
  var c = copia(); nivel(c, "n1").acertijo.recurso = "img-no-existe";
  rechazo(V.validar(c), "ERR-005", "n1.acertijo.recurso");
  var d = copia(); nivel(d, "n2").piezas[0].recurso = "img-no-existe";
  rechazo(V.validar(d), "ERR-005", "n2.piezas[0].recurso");
});

prueba("CA/CP-011", "Recurso sin fuente → ERR-006", function () {
  var c = copia(); nivel(c, "n1").recursos = [recurso({ fuente: undefined })];
  rechazo(V.validar(c), "ERR-006", "n1.recursos[0].fuente");
});

prueba("CA/CP-011", "Recurso sin permiso de uso → ERR-006", function () {
  var c = copia(); nivel(c, "n1").recursos = [recurso({ permiso: "  " })];
  rechazo(V.validar(c), "ERR-006", "n1.recursos[0].permiso");
});

prueba("CA/CP-011", "Recurso sin tipo de contenido o con tipo no válido → ERR-006", function () {
  var c = copia(); nivel(c, "n1").recursos = [recurso({ tipo: undefined })];
  rechazo(V.validar(c), "ERR-006", "n1.recursos[0].tipo");
  var d = copia(); nivel(d, "n1").recursos = [recurso({ tipo: "inventado" })];
  rechazo(V.validar(d), "ERR-006", "n1.recursos[0].tipo");
});

prueba("CA/CP-011", "Recurso sin procedencia → tres ERR-006 (fuente, permiso, tipo)", function () {
  var c = copia(); nivel(c, "n3").recursos = [recurso({ fuente: undefined, permiso: undefined, tipo: undefined })];
  igual(codigos(V.validar(c)), ["ERR-006", "ERR-006", "ERR-006"]);
});

prueba("DAT-003", "Recurso sin identificador, texto breve o imagen → ERR-005", function () {
  var c = copia(); nivel(c, "n1").recursos = [recurso({ texto: "", imagen: undefined })];
  rechazo(V.validar(c), "ERR-005", "n1.recursos[0].texto");
  rechazo(V.validar(c), "ERR-005", "n1.recursos[0].imagen");
  var d = copia(); nivel(d, "n1").recursos = [recurso({ id: undefined })];
  rechazo(V.validar(d), "ERR-005", "n1.recursos[0].id");
});

prueba("RN-004", "Acertijo sin exactamente tres pistas con texto → ERR-005", function () {
  var c = copia(); nivel(c, "n1").acertijo.pistas.pop();
  rechazo(V.validar(c), "ERR-005", "n1.acertijo.pistas");
  var d = copia(); nivel(d, "n1").acertijo.pistas[2] = " ";
  rechazo(V.validar(d), "ERR-005", "n1.acertijo.pistas");
});

prueba("CA/CP-009 (regla)", "Respuesta que no cabe en las casillas o repite pieza → ERR-005 (nivel no completable)", function () {
  var c = copia(); nivel(c, "n2").acertijo.respuesta.pop();
  rechazo(V.validar(c), "ERR-005", "n2.acertijo.casillas");
  var d = copia(); nivel(d, "n2").acertijo.respuesta[2] = "g8venado";
  rechazo(V.validar(d), "ERR-005", "n2.acertijo.respuesta[2]");
});

prueba("CA/CP-009 (regla)", "Intercambiar dos casillas de la respuesta sigue siendo válido", function () {
  var c = copia(); var r = nivel(c, "n1").acertijo.respuesta; var t = r[1]; r[1] = r[2]; r[2] = t;
  igual(V.validar(c).valido, true);
});

prueba("ERR-005", "Versión sin forma mayor.menor o niveles incompletos → ERR-005", function () {
  var c = copia(); c.version = "1";
  rechazo(V.validar(c), "ERR-005", "version");
  var d = copia(); d.niveles.pop();
  rechazo(V.validar(d), "ERR-005", "niveles");
});

prueba("ERR-005", "El mensaje dice el campo, el motivo y que se conserva el contenido anterior", function () {
  var c = copia(); nivel(c, "n1").acertijo.respuesta[3] = "e9";
  var e = rechazo(V.validar(c), "ERR-005", "n1.acertijo.respuesta[3]");
  igual(e.mensaje, "ERR-005 · Cambio del editor inválido, incluida una referencia rota (RN-004). Campo: n1.acertijo.respuesta[3]. " +
    "Motivo: La respuesta hace referencia a una pieza que no existe en este nivel: e9. No se guarda; se conserva el contenido anterior.");
});

prueba("ERR-006", "El mensaje dice el campo, el motivo y que hay que completar la procedencia", function () {
  var c = copia(); nivel(c, "n2").recursos = [recurso({ fuente: undefined })];
  var e = rechazo(V.validar(c), "ERR-006", "n2.recursos[0].fuente");
  igual(e.mensaje, "ERR-006 · Recurso sin fuente, permiso o tipo de contenido (DAT-003). Campo: n2.recursos[0].fuente. " +
    "Motivo: El recurso img-arbol no tiene fuente. El editor no permite guardarlo. Completa la procedencia del recurso.");
});

prueba("RN-004", "Validar no modifica el contenido recibido (se conserva el anterior)", function () {
  var c = copia(); nivel(c, "n2").acertijo.respuesta = []; nivel(c, "n1").recursos = [recurso({ fuente: undefined })];
  var antes = JSON.stringify(c); V.validar(c); igual(JSON.stringify(c), antes);
  igual(JSON.stringify(CONTENIDO), JSON.stringify(require("../js/contenido.js")));
});

prueba("DAT-002", "Contenido 1.1: dificultad n1 baja, n2 media, n3 alta y lista de recursos en cada nivel", function () {
  igual(CONTENIDO.version, "1.1");
  igual(CONTENIDO.niveles.map(function (n) { return n.acertijo.dificultad; }), ["baja", "media", "alta"]);
  igual(CONTENIDO.niveles.map(function (n) { return Array.isArray(n.recursos); }), [true, true, true]);
});

prueba("DAT-002", "Dificultad ausente o fuera de baja/media/alta → ERR-005", function () {
  var c = copia(); nivel(c, "n2").acertijo.dificultad = "extrema";
  rechazo(V.validar(c), "ERR-005", "n2.acertijo.dificultad");
  var d = copia(); delete nivel(d, "n3").acertijo.dificultad;
  rechazo(V.validar(d), "ERR-005", "n3.acertijo.dificultad");
});

prueba("SRS 3.9", "Cambiar respuesta, pista, dificultad o recursos sube la menor", function () {
  var c = copia(); var a = nivel(c, "n1").acertijo; a.respuesta = ["e1", "e3", "e2", "e4"]; a.pistas[0] = "Otra pista";
  igual(V.versionSiguiente(CONTENIDO, c), "1.2");
  var d = copia(); nivel(d, "n1").recursos = [recurso()];
  igual(V.versionSiguiente(CONTENIDO, d), "1.2");
  var e = copia(); nivel(e, "n2").acertijo.dificultad = "alta";
  igual(V.versionSiguiente(CONTENIDO, e), "1.2");
});

prueba("SRS 3.9", "Cambiar piezas o casillas sube la mayor; sin cambios se conserva", function () {
  var c = copia(); nivel(c, "n1").piezas[0].id = "e0"; nivel(c, "n1").acertijo.respuesta[0] = "e0";
  igual(V.versionSiguiente(CONTENIDO, c), "2.0");
  var d = copia(); nivel(d, "n3").acertijo.casillas.pop();
  igual(V.versionSiguiente(CONTENIDO, d), "2.0");
  igual(V.versionSiguiente(CONTENIDO, copia()), "1.1");
});

var fallas = 0;
resultados.forEach(function (r) { if (r[1] !== "APROBADA") fallas++; console.log(r[1].padEnd(9) + "  " + r[0].padEnd(18) + "  " + r[2]); });
console.log("\n" + (resultados.length - fallas) + " de " + resultados.length + " aprobadas");
process.exit(fallas ? 1 : 0);
