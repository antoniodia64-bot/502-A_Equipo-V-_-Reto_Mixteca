/* Pruebas aisladas de las reglas (node tests/reglas.test.js). */
"use strict";
var R = require("../js/reglas.js");
var IDS = ["n1", "n2", "n3"];
var resultados = [];

function prueba(id, descripcion, fn) {
  try { fn(); resultados.push([id, "APROBADA", descripcion]); }
  catch (e) { resultados.push([id, "FALLÓ", descripcion + " → " + e.message]); }
}
function igual(obtenido, esperado) {
  var a = JSON.stringify(obtenido), b = JSON.stringify(esperado);
  if (a !== b) throw new Error("esperado " + b + ", obtenido " + a);
}
function prog(pistas) {
  var p = { niveles: {} };
  IDS.forEach(function (id, i) { p.niveles[id] = { completado: true, pistasUsadas: pistas[i], puntos: R.puntaje(pistas[i]) }; });
  return p;
}

prueba("CA/CP-001", "Acertijo sin pistas vale 100", function () { igual(R.puntaje(0), 100); });
prueba("CA/CP-002", "Dos pistas: 80 puntos", function () { igual(R.puntaje(2), 80); });
prueba("CA/CP-003", "Prueba aislada de la fórmula: 11 pistas → 0, nunca negativo", function () { igual(R.puntaje(11), 0); igual(R.puntaje(10), 0); });
prueba("CA/CP-005", "Recorrido sin pistas: 300 y logros a, b, c, d", function () { var p = prog([0, 0, 0]); igual(R.total(p, IDS), 300); igual(R.logros(p, IDS), ["a", "b", "c", "d"]); });
prueba("CA/CP-006", "Con al menos una pista: logros a, b, c sin d", function () { var p = prog([0, 1, 0]); igual(R.total(p, IDS), 290); igual(R.logros(p, IDS), ["a", "b", "c"]); });
prueba("RN-001", "Las nueve pistas: 210", function () { igual(R.total(prog([3, 3, 3]), IDS), 210); });
prueba("RN-006", "Volver a consultar la misma pista no descuenta", function () {
  var r1 = R.registrarPista([], 0); var r2 = R.registrarPista(r1.pistas, 0);
  igual([r1.descuenta, r2.descuenta, r2.pistas.length], [true, false, 1]);
});
prueba("RN-005", "Máximo tres pistas por acertijo", function () { igual(R.siguientePista([0, 1, 2]), -1); igual(R.siguientePista([0]), 1); });
prueba("CA/CP-021 (regla)", "Una pista conservada tras recargar: 90 puntos y sin logro d", function () {
  var conservadas = [0]; // contador guardado al pedir la pista (CAM-014)
  var p = prog([0, 0, 0]); p.niveles.n2 = { completado: true, pistasUsadas: conservadas.length, puntos: R.puntaje(conservadas.length) };
  igual(p.niveles.n2.puntos, 90); igual(R.logros(p, IDS).indexOf("d"), -1);
});
prueba("CA/CP-024 (regla)", "El total nunca supera 300 (la reconstrucción no suma)", function () { igual(R.total(prog([0, 0, 0]), IDS) <= 300, true); });
prueba("RN-003/RN-007", "Respuesta parcial: indica cuántas están en su lugar sin decir cuáles", function () {
  igual(R.evaluarRespuesta(["e1", "e3", "e2", "e4"], ["e1", "e2", "e3", "e4"]), { correcta: false, enSuLugar: 2, total: 4 });
});
prueba("ERR-008", "Compatibilidad por versión mayor", function () { igual([R.compatible("1.0", "1.3"), R.compatible("1.2", "2.0"), R.compatible(undefined, "1.0")], [true, false, false]); });

var fallas = 0;
resultados.forEach(function (r) { if (r[1] !== "APROBADA") fallas++; console.log(r[1].padEnd(9) + "  " + r[0].padEnd(18) + "  " + r[2]); });
console.log("\n" + (resultados.length - fallas) + " de " + resultados.length + " aprobadas");
process.exit(fallas ? 1 : 0);
