/*
 * Mapa del escenario (v0.4.0): por dónde se puede caminar, punto de inicio, obstáculos, ríos, puentes y caminos.
 * Funciones puras (sin canvas ni DOM). Las usan js/juego.js (movimiento) y js/dibujo.js (caminos y puentes),
 * y también las pruebas. No modifica js/contenido.js: todo se calcula a partir de sus posiciones.
 * Coordenadas del escenario: 960 × 560 (las mismas de contenido.js).
 */
(function (global) {
  "use strict";

  var ANCHO = 960, ALTO = 560;
  var HORIZONTE = 86;     // arriba de esta línea están el cielo y los cerros (el dibujo traza la raya en y = 88)
  var MARCO = 18;         // borde interior del marco rojo del escenario
  var RADIO = 14;         // radio de choque del aprendiz contra obstáculos sólidos (igual que en v0.3)
  // Lo que ocupa el dibujo del aprendiz alrededor de su centro (medido sobre js/dibujo.js, escala 1.35, con 1 px de margen).
  var CUERPO = { arriba: 44, abajo: 27, lado: 21 };
  var PIES = 22;          // punto de apoyo (centro de la sombra), debajo del centro del aprendiz
  var ORILLA = 8;         // distancia mínima de los pies al agua: la sombra no toca el agua ni en los tramos inclinados
  var MEDIO_PUENTE = 13;  // medio ancho de un puente (lo que se puede caminar sobre él)
  var INICIO = { x: 70, y: 230 };   // sobre el pasto, debajo del horizonte; ahí empieza el camino
  // Área por la que se mueve el centro del aprendiz: así todo su dibujo queda dentro del marco y debajo del horizonte.
  var AREA = {
    x0: MARCO + CUERPO.lado, x1: ANCHO - MARCO - CUERPO.lado,
    y0: HORIZONTE + 4 + CUERPO.arriba, y1: ALTO - MARCO - CUERPO.abajo
  };

  // ---------- geometría ----------
  function distanciaSegmento(px, py, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0;
    return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
  }
  /** Distancia a la línea central de un río. */
  function distanciaRio(rio, x, y) {
    var d = Infinity;
    for (var i = 0; i < rio.puntos.length - 1; i++) d = Math.min(d, distanciaSegmento(x, y, rio.puntos[i], rio.puntos[i + 1]));
    return d;
  }
  /** Parámetro t (0 a 1) donde el segmento p–q corta al segmento a–b, o null. */
  function cruce(p, q, a, b) {
    var d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]);
    if (!d) return null;
    var t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d, u = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  }
  /** ¿El segmento p–q toca el rectángulo r agrandado m px? (recorte de Liang–Barsky) */
  function segmentoToca(p, q, r, m) {
    var dx = q[0] - p[0], dy = q[1] - p[1], t0 = 0, t1 = 1;
    var ps = [-dx, dx, -dy, dy], qs = [p[0] - (r.x - m), r.x + r.w + m - p[0], p[1] - (r.y - m), r.y + r.h + m - p[1]];
    for (var i = 0; i < 4; i++) {
      if (ps[i] === 0) { if (qs[i] < 0) return false; continue; }
      var t = qs[i] / ps[i];
      if (ps[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return true;
  }
  function largo(puntos) { var l = 0; for (var i = 1; i < puntos.length; i++) l += Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]); return l; }
  function enArea(x, y) { return x >= AREA.x0 && x <= AREA.x1 && y >= AREA.y0 && y <= AREA.y1; }

  /** Obstáculos sólidos: las mismas cajas que usaba juego.js desde la v0.1 (árbol 60 × 70; roca, cueva y templo, su caja). */
  function obstaculos(nivel) {
    return nivel.decoracion.filter(function (d) { return d.solido; }).map(function (d) {
      return d.t === "arbol" ? { x: d.x - 30, y: d.y - 30, w: 60, h: 70 } : { x: d.x, y: d.y, w: d.w, h: d.h };
    });
  }
  function riosDe(nivel) { return nivel.decoracion.filter(function (d) { return d.t === "rio"; }); }

  /** Puentes que necesita el segmento p–q para cruzar los ríos: el tramo del segmento que pasa sobre el agua y su orilla. */
  function puentesDe(p, q, rios) {
    var l = Math.hypot(q[0] - p[0], q[1] - p[1]), lista = [];
    if (!l) return lista;
    function punto(t) { return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
    rios.forEach(function (rio) {
      var lim = rio.ancho / 2 + ORILLA + 4;
      function mojado(t) { var c = punto(t); return distanciaRio(rio, c[0], c[1]) < lim; }
      for (var k = 0; k < rio.puntos.length - 1; k++) {
        var t = cruce(p, q, rio.puntos[k], rio.puntos[k + 1]);
        if (t === null || lista.some(function (pu) { return t >= pu.ta && t <= pu.tb; })) continue;
        var ta = t, tb = t;
        while (ta > 0 && mojado(ta)) ta = Math.max(0, ta - 1 / l);
        while (tb < 1 && mojado(tb)) tb = Math.min(1, tb + 1 / l);
        ta = Math.max(0, ta - 6 / l); tb = Math.min(1, tb + 6 / l);
        lista.push({ ta: ta, tb: tb, a: punto(ta), b: punto(tb), largo: (tb - ta) * l });
      }
    });
    return lista;
  }

  // ---------- caminos (v0.4.0) ----------
  /**
   * Mejor tramo entre a y b: recto, en «L» o en «Z». Se descartan los que pasan junto a un obstáculo sólido (a menos
   * de RADIO + 2, para que se pueda caminar por el centro del camino) y los que doblan fuera del área caminable o
   * dentro de un río. Cruzar un río cuesta más cuanto más largo sea el puente, para que lo cruce lo más derecho posible.
   */
  function tramo(a, b, rects, rios) {
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    var opciones = [[a, b], [a, [b[0], a[1]], b], [a, [a[0], b[1]], b], [a, [mx, a[1]], [mx, b[1]], b], [a, [a[0], my], [b[0], my], b]];
    var mejor = null;
    opciones.forEach(function (pts, k) {
      var costo = largo(pts) * (k === 0 ? 1 : 1.08);
      var choca = pts.slice(1).some(function (q, i) { return rects.some(function (r) { return segmentoToca(pts[i], q, r, RADIO + 2); }); });
      var esquinaMala = pts.slice(1, -1).some(function (c) {
        return !enArea(c[0], c[1]) || rios.some(function (rio) { return distanciaRio(rio, c[0], c[1]) < rio.ancho / 2 + ORILLA + 12; });
      });
      if (choca || esquinaMala) costo += 100000;
      pts.slice(1).forEach(function (q, i) { puentesDe(pts[i], q, rios).forEach(function (pu) { costo += 2000 + pu.largo * 10; }); });
      if (!mejor || costo < mejor.costo) mejor = { puntos: pts, costo: costo };
    });
    return mejor;
  }

  /** Red de caminos (árbol de expansión mínima desde el inicio) que une el inicio con piezas, estelas y códice. */
  function caminos(nivel, rects, rios) {
    var nodos = [{ tipo: "inicio", x: INICIO.x, y: INICIO.y }];
    nivel.piezas.forEach(function (p) { nodos.push({ tipo: "pieza", id: p.id, x: p.x, y: p.y }); });
    nivel.estelas.forEach(function (e, i) { nodos.push({ tipo: "estela", id: i, x: e.x, y: e.y }); });
    nodos.push({ tipo: "altar", x: nivel.altar.x, y: nivel.altar.y });
    var dentro = [0], tramos = [];
    while (dentro.length < nodos.length) {
      var mejor = null;
      dentro.forEach(function (i) {
        nodos.forEach(function (n, j) {
          if (dentro.indexOf(j) !== -1) return;
          var t = tramo([nodos[i].x, nodos[i].y], [n.x, n.y], rects, rios);
          if (!mejor || t.costo < mejor.costo) mejor = { desde: i, hasta: j, puntos: t.puntos, costo: t.costo };
        });
      });
      dentro.push(mejor.hasta);
      tramos.push({ desde: mejor.desde, hasta: mejor.hasta, puntos: mejor.puntos });
    }
    return { nodos: nodos, tramos: tramos };
  }

  // ---------- mapa de un nivel ----------
  function preparar(nivel) {
    var rects = obstaculos(nivel), rios = riosDe(nivel), red = caminos(nivel, rects, rios), puentes = [];
    red.tramos.forEach(function (t) {
      for (var i = 1; i < t.puntos.length; i++) puentes = puentes.concat(puentesDe(t.puntos[i - 1], t.puntos[i], rios));
    });
    function sobrePuente(x, y) { return puentes.some(function (pu) { return distanciaSegmento(x, y, pu.a, pu.b) <= MEDIO_PUENTE; }); }

    /**
     * Cuánto invade el aprendiz (con centro en x, y) una zona por la que no se camina; 0 = puede estar ahí.
     * Zonas: fuera del área caminable (marco y franja de cielo y cerros), obstáculos sólidos y el agua de los ríos
     * (los pies no entran, salvo sobre un puente). Es una medida, no solo sí/no: si alguien queda en un lugar no
     * permitido (por ejemplo, colocado por una prueba), puede salir moviéndose hacia donde la invasión disminuye.
     */
    function invasion(x, y) {
      var v = 0;
      if (x < AREA.x0) v += AREA.x0 - x; else if (x > AREA.x1) v += x - AREA.x1;
      if (y < AREA.y0) v += AREA.y0 - y; else if (y > AREA.y1) v += y - AREA.y1;
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i];
        if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) { v += RADIO + Math.min(x - r.x, r.x + r.w - x, y - r.y, r.y + r.h - y); continue; }
        var cx = Math.max(r.x, Math.min(x, r.x + r.w)), cy = Math.max(r.y, Math.min(y, r.y + r.h)), d = Math.hypot(x - cx, y - cy);
        if (d < RADIO) v += RADIO - d;
      }
      var py = y + PIES;
      for (var k = 0; k < rios.length; k++) {
        var lim = rios[k].ancho / 2 + ORILLA, dr = distanciaRio(rios[k], x, py);
        if (dr < lim && !sobrePuente(x, py)) v += lim - dr;
      }
      return v;
    }
    return {
      obstaculos: rects, rios: rios, caminos: red, puentes: puentes,
      invasion: invasion, libre: function (x, y) { return invasion(x, y) === 0; }
    };
  }

  var memoria = typeof WeakMap === "function" ? new WeakMap() : null;
  /** Mapa de un nivel (se calcula una vez por nivel). */
  function de(nivel) {
    var m = memoria && memoria.get(nivel);
    if (!m) { m = preparar(nivel); if (memoria) memoria.set(nivel, m); }
    return m;
  }

  global.Mapa = {
    ANCHO: ANCHO, ALTO: ALTO, HORIZONTE: HORIZONTE, MARCO: MARCO, RADIO: RADIO, CUERPO: CUERPO, PIES: PIES,
    ORILLA: ORILLA, MEDIO_PUENTE: MEDIO_PUENTE, INICIO: INICIO, AREA: AREA,
    de: de, distanciaSegmento: distanciaSegmento, distanciaRio: distanciaRio
  };
})(this);
