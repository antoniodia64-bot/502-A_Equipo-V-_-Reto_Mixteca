/*
 * Dibujo del juego (v0.4.0): estilo inspirado en los códices mixtecos.
 * v0.4.0: fondo a la resolución real de la pantalla, caminos con huellas y puentes, aprendiz en 4 direcciones y
 * globo «E». La geometría (horizonte, inicio, caminos, puentes) viene de js/mapa.js, que se carga antes.
 * Colores planos (rojo ocre, amarillo, turquesa, negro), contornos negros gruesos y figuras estilizadas.
 * Todo se dibuja con canvas, sin imágenes ni bibliotecas (RES-003).
 *
 * Solo dibuja: no cambia reglas, posiciones de juego ni colisiones. Lee las posiciones de js/contenido.js.
 * El fondo de cada nivel (suelo, horizonte, decoración y ambiente) se pinta una sola vez en un lienzo aparte
 * y se reutiliza en cada cuadro, para no afectar el tiempo de respuesta (REN-002).
 */
(function (global) {
  "use strict";

  var P = {
    crema: "#f3e6c8", crema2: "#e8d3a6", rojo: "#b23a1e", rojoOsc: "#7c2412", amarillo: "#e9b52b",
    turquesa: "#2f9c95", turqOsc: "#1f6f6a", negro: "#1b1511", verde: "#5d8a3a", verdeOsc: "#3f6a27",
    piel: "#c8875a", pielOsc: "#b0744b", piedra: "#a89c84", piedraOsc: "#7d715c", adobe: "#c99a6a", tierra: "#a87a4f"
  };
  // Suelo: el color del contenido, salvo el nivel 3, que usa tierra ocre en lugar del lila (sin modificar contenido.js).
  var SUELO = { n3: "#dcb98b" };
  var CIELO = { n1: "#d3ebe4", n2: "#f6e7bd", n3: "#f4e0bd" };
  var CERRO = { n1: ["#7fa95a", "#5d8a3a"], n2: ["#d3ad62", "#b98d43"], n3: ["#c99b68", "#a87a4f"] };
  var M = global.Mapa;            // geometría del escenario (js/mapa.js): horizonte, inicio, caminos y puentes
  var HORIZONTE = M.HORIZONTE;    // línea donde termina el cielo y empieza el suelo
  var cache = {};

  // ---------- utilidades ----------
  function trazo(ctx, w) { ctx.lineWidth = w || 3; ctx.strokeStyle = P.negro; ctx.lineJoin = "round"; ctx.lineCap = "round"; }
  function relleno(ctx, color, w) { ctx.fillStyle = color; ctx.fill(); trazo(ctx, w); ctx.stroke(); }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function aleatorio(semilla) { semilla = semilla % 2147483647 || 1; return function () { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; }; }
  function semillaDe(texto) { var s = 7; for (var i = 0; i < texto.length; i++) s = (s * 31 + texto.charCodeAt(i)) % 2147483647; return s; }

  // Franja de greca escalonada
  function greca(ctx, x, y, w, h, c1, c2) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = c1; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c2; var s = h / 2;
    for (var i = x; i < x + w; i += s * 4) { ctx.fillRect(i, y, s, s); ctx.fillRect(i + s, y + s, s, s); ctx.fillRect(i + s * 2, y, s, s); ctx.fillRect(i + s * 3, y + s, s, s); }
    ctx.restore();
    trazo(ctx, 2); ctx.strokeRect(x, y, w, h);
  }

  // ---------- decoración del contenido ----------
  function rio(ctx, d) {
    function linea(w, color) {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); d.puntos.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
    }
    linea(d.ancho + 8, P.negro); linea(d.ancho, P.turquesa);
    for (var i = 0; i < d.puntos.length - 1; i++) {
      var a = d.puntos[i], b = d.puntos[i + 1];
      for (var t = 0.25; t < 1; t += 0.5) {
        var x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        ctx.strokeStyle = "#e9f5f2"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 9, Math.PI * .2, Math.PI * 1.7); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 3, y, 4, Math.PI, Math.PI * 2.6); ctx.stroke();
      }
    }
  }

  function arbol(ctx, x, y) {
    ctx.beginPath(); ctx.moveTo(x - 10, y + 42); ctx.lineTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x + 10, y + 42);
    ctx.lineTo(x + 3, y + 36); ctx.lineTo(x, y + 42); ctx.lineTo(x - 3, y + 36); ctx.closePath(); relleno(ctx, P.rojoOsc);
    [[-20, -6, 20], [20, -6, 20], [0, -24, 24]].forEach(function (c) { ctx.beginPath(); ctx.arc(x + c[0], y + c[1], c[2], 0, 7); relleno(ctx, P.verde); });
    [[-22, -10], [14, -2], [2, -30], [22, -14], [-8, -20]].forEach(function (f) {
      ctx.beginPath(); ctx.arc(x + f[0], y + f[1], 3.5, 0, 7); ctx.fillStyle = P.amarillo; ctx.fill(); trazo(ctx, 1.5); ctx.stroke();
    });
  }

  function roca(ctx, d) {
    var x = d.x, y = d.y, w = d.w, h = d.h;
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.bezierCurveTo(x, y - h * .2, x + w, y - h * .2, x + w, y + h); ctx.closePath(); relleno(ctx, P.piedra);
    ctx.strokeStyle = P.piedraOsc; ctx.lineWidth = 2;
    for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x + w * (.3 + k * .2), y + h * .45 + (k % 2) * 6, 5, Math.PI, Math.PI * 2.5); ctx.stroke(); }
    greca(ctx, x + 4, y + h - 10, w - 8, 10, P.rojo, P.amarillo);
  }

  function cueva(ctx, d) {
    var x = d.x, y = d.y, w = d.w, h = d.h, cx = x + w / 2, by = y + h;
    ctx.beginPath(); ctx.moveTo(x, by); ctx.bezierCurveTo(x - 4, y - 10, x + w + 4, y - 10, x + w, by); ctx.closePath(); relleno(ctx, P.piedra);
    ctx.beginPath(); ctx.ellipse(cx, by, w * .32, h * .5, 0, Math.PI, 0); relleno(ctx, P.negro);
    ctx.fillStyle = "#fff";
    for (var i = -2; i <= 2; i++) {
      var ty = by - h * .44 + Math.abs(i) * 3;
      ctx.beginPath(); ctx.moveTo(cx + i * 10 - 4, ty); ctx.lineTo(cx + i * 10 + 4, ty); ctx.lineTo(cx + i * 10, ty + h * .14); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(x + w * .22, y + h * .3, 6, 0, 7); relleno(ctx, "#fff", 2);
    ctx.beginPath(); ctx.arc(x + w * .22 + 1, y + h * .3, 2.5, 0, 7); ctx.fillStyle = P.negro; ctx.fill();
  }

  function templo(ctx, d, sinEtiqueta) {
    var x = d.x, y = d.y, w = d.w, h = d.h;
    ctx.beginPath(); ctx.rect(x - 20, y + h - 22, w + 40, 22); relleno(ctx, P.crema2);
    ctx.beginPath(); ctx.rect(x - 8, y + h - 38, w + 16, 16); relleno(ctx, P.crema2);
    greca(ctx, x - 18, y + h - 16, w + 36, 10, P.rojo, P.amarillo);
    ctx.beginPath(); ctx.rect(x + 10, y - 4, w - 20, h - 34); relleno(ctx, "#efe2c4");
    ctx.beginPath(); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x + w / 2, y - 26); ctx.lineTo(x + w - 4, y - 4); ctx.closePath(); relleno(ctx, P.rojo);
    // campanario: cabe dentro del marco aunque el templo esté arriba del escenario
    ctx.beginPath(); ctx.rect(x + 18, y - 26, 30, 40); relleno(ctx, "#efe2c4");
    ctx.beginPath(); ctx.arc(x + 33, y - 10, 8, Math.PI, 0); ctx.lineTo(x + 41, y + 2); ctx.lineTo(x + 25, y + 2); ctx.closePath(); relleno(ctx, P.negro, 2);
    ctx.fillStyle = P.negro; ctx.fillRect(x + 31, y - 40, 4, 14); ctx.fillRect(x + 27, y - 35, 12, 4);
    // ventanas y portada
    [x + w - 46, x + w - 30].forEach(function (vx) { ctx.beginPath(); rr(ctx, vx, y + 10, 9, 14, 4); relleno(ctx, P.negro, 1.5); });
    ctx.beginPath(); ctx.arc(x + w / 2, y + h - 52, 16, Math.PI, 0); ctx.lineTo(x + w / 2 + 16, y + h - 38); ctx.lineTo(x + w / 2 - 16, y + h - 38); ctx.closePath(); relleno(ctx, P.rojoOsc);
    if (sinEtiqueta) return;
    ctx.font = "bold 12px Segoe UI, sans-serif"; ctx.textAlign = "center";
    var tw = ctx.measureText("Ex convento").width + 14;
    ctx.beginPath(); rr(ctx, x + w / 2 - tw / 2, y + h + 4, tw, 20, 3); relleno(ctx, P.crema, 2);
    ctx.fillStyle = P.negro; ctx.fillText("Ex convento", x + w / 2, y + h + 18); ctx.textAlign = "left";
  }

  // ---------- horizonte: cielo y cerros (signo de cerro de los códices) ----------
  function cerroGlifo(ctx, x, base, w, h, color, banda) {
    var l = x - w / 2, r = x + w / 2;
    ctx.beginPath(); ctx.moveTo(l, base);
    ctx.bezierCurveTo(l + w * .02, base - h * .9, x - w * .28, base - h, x - w * .06, base - h);
    // cumbre enroscada, como en el signo de cerro
    ctx.bezierCurveTo(x + w * .1, base - h * 1.08, x + w * .16, base - h * .86, x + w * .04, base - h * .84);
    ctx.bezierCurveTo(x + w * .16, base - h * .9, x + w * .3, base - h * .94, r - w * .04, base - h * .5);
    ctx.lineTo(r, base); ctx.closePath(); relleno(ctx, color, 2.5);
    ctx.strokeStyle = "rgba(27,21,17,.35)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x - w * .14, base - h * .45, Math.min(7, w * .07), Math.PI, Math.PI * 2.4); ctx.stroke();
    if (banda) greca(ctx, l + 4, base - 9, w - 8, 9, P.rojo, P.amarillo);
  }

  function nube(ctx, x, y) {
    ctx.beginPath(); ctx.moveTo(x - 26, y + 6); ctx.arc(x - 14, y, 12, Math.PI * .8, Math.PI * 1.9);
    ctx.arc(x + 4, y - 4, 14, Math.PI * 1.1, Math.PI * 1.95); ctx.arc(x + 20, y + 2, 10, Math.PI * 1.3, Math.PI * .4); ctx.closePath();
    relleno(ctx, "#f8f3e6", 2.5);
    ctx.strokeStyle = P.turquesa; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + 2, y + 1, 5, Math.PI, Math.PI * 2.6); ctx.stroke();
  }

  function sol(ctx, x, y) {
    ctx.fillStyle = P.rojo;
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a - .18) * 15, y + Math.sin(a - .18) * 15); ctx.lineTo(x + Math.cos(a) * 25, y + Math.sin(a) * 25);
      ctx.lineTo(x + Math.cos(a + .18) * 15, y + Math.sin(a + .18) * 15); ctx.closePath(); relleno(ctx, P.rojo, 2);
    }
    ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); relleno(ctx, P.amarillo, 2.5);
    ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); relleno(ctx, "#f6d77a", 1.5);
  }

  function ave(ctx, x, y) {
    trazo(ctx, 2.5); ctx.beginPath(); ctx.moveTo(x - 9, y - 4); ctx.quadraticCurveTo(x - 4, y - 6, x, y); ctx.quadraticCurveTo(x + 4, y - 6, x + 9, y - 4); ctx.stroke();
  }

  function casaLejana(ctx, x, base, w, h, torre) {
    ctx.beginPath(); ctx.rect(x, base - h, w, h); relleno(ctx, P.crema2, 2);
    ctx.fillStyle = P.rojoOsc; ctx.fillRect(x - 2, base - h - 4, w + 4, 4); trazo(ctx, 1.5); ctx.strokeRect(x - 2, base - h - 4, w + 4, 4);
    ctx.beginPath(); rr(ctx, x + w / 2 - 4, base - 12, 8, 12, 3); relleno(ctx, P.negro, 1);
    if (torre) {
      ctx.beginPath(); ctx.rect(x + w - 14, base - h - 22, 12, 22); relleno(ctx, P.crema2, 2);
      ctx.beginPath(); ctx.arc(x + w - 8, base - h - 22, 6, Math.PI, 0); relleno(ctx, P.crema2, 2);
      ctx.fillStyle = P.negro; ctx.fillRect(x + w - 9, base - h - 36, 2, 9); ctx.fillRect(x + w - 12, base - h - 33, 8, 2);
    }
  }

  function horizonte(ctx, nivel, W) {
    var id = nivel.id, r = aleatorio(semillaDe(id + "cielo"));
    ctx.fillStyle = CIELO[id] || "#efe6d0"; ctx.fillRect(0, 0, W, HORIZONTE);
    if (id === "n1") { nube(ctx, 210, 34); nube(ctx, 610, 26); nube(ctx, 860, 40); ave(ctx, 420, 30); ave(ctx, 440, 40); ave(ctx, 760, 24); }
    if (id === "n2") { sol(ctx, 820, 38); nube(ctx, 300, 30); ave(ctx, 560, 26); ave(ctx, 582, 34); }
    if (id === "n3") { sol(ctx, 120, 36); nube(ctx, 700, 28); ave(ctx, 860, 30); }
    var colores = CERRO[id] || ["#b9a37a", "#9c875f"];
    // fila de atrás (más pálida) y fila de adelante con banda de greca
    var x = -30;
    while (x < W + 60) { var w = 120 + r() * 90; cerroGlifo(ctx, x + w / 2, HORIZONTE, w, 34 + r() * 22, colores[0], false); x += w * .72; }
    if (id === "n3") {   // Yanhuitlán: caserío y otra iglesia a lo lejos
      casaLejana(ctx, 250, HORIZONTE, 46, 20, false); casaLejana(ctx, 302, HORIZONTE, 34, 16, false);
      casaLejana(ctx, 640, HORIZONTE, 70, 26, true); casaLejana(ctx, 720, HORIZONTE, 40, 18, false);
    }
    x = 10 + r() * 60;
    while (x < W + 40) {
      var w2 = 90 + r() * (id === "n2" ? 120 : 70), h2 = (id === "n2" ? 34 : 22) + r() * (id === "n2" ? 26 : 16);
      cerroGlifo(ctx, x, HORIZONTE + 2, w2, h2, colores[1], true); x += w2 + 40 + r() * 140;
    }
    trazo(ctx, 3); ctx.beginPath(); ctx.moveTo(0, HORIZONTE + 2); ctx.lineTo(W, HORIZONTE + 2); ctx.stroke();
  }

  // ---------- ambiente (no son obstáculos: solo dibujo, bajo y plano) ----------
  function mata(ctx, x, y) { [[-8, -6, 8], [8, -6, 8], [0, -12, 10]].forEach(function (c) { ctx.beginPath(); ctx.arc(x + c[0], y + c[1], c[2], 0, 7); relleno(ctx, P.verde, 2); }); }
  function flor(ctx, x, y, color) {
    ctx.strokeStyle = P.verdeOsc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 10); ctx.stroke();
    for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + Math.cos(k * 1.57) * 4, y - 14 + Math.sin(k * 1.57) * 4, 3.2, 0, 7); relleno(ctx, color, 1.2); }
    ctx.beginPath(); ctx.arc(x, y - 14, 2, 0, 7); ctx.fillStyle = P.negro; ctx.fill();
  }
  function carrizo(ctx, x, y) {
    for (var k = -1; k <= 1; k++) {
      var tx = x + k * 5, ty = y - 26 - Math.abs(k) * 4;
      trazo(ctx, 4); ctx.beginPath(); ctx.moveTo(x + k * 2, y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = P.verde; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(tx, ty + 2, 2.6, 6, 0, 0, 7); relleno(ctx, P.rojoOsc, 1.5);
    }
  }
  function lirio(ctx, x, y) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 9, .3, Math.PI * 2 - .3); ctx.closePath(); relleno(ctx, "#79b46a", 2);
    ctx.beginPath(); ctx.arc(x - 2, y - 1, 3, 0, 7); relleno(ctx, P.amarillo, 1.2);
  }
  function piedras(ctx, x, y) {
    ctx.beginPath(); ctx.ellipse(x - 6, y - 4, 9, 6, 0, 0, 7); relleno(ctx, P.piedra, 2);
    ctx.beginPath(); ctx.ellipse(x + 7, y - 3, 6, 4.5, 0, 0, 7); relleno(ctx, P.crema2, 2);
    ctx.beginPath(); ctx.ellipse(x + 1, y - 10, 5, 4, 0, 0, 7); relleno(ctx, P.piedraOsc, 1.8);
  }
  function maguey(ctx, x, y) {
    [-1.1, -.6, -.2, .2, .6, 1.1, 0].forEach(function (a, i) {
      var l = i === 6 ? 26 : 20 + (i % 2) * 4;
      ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); ctx.lineTo(x + 4, y); ctx.closePath();
      relleno(ctx, i % 2 ? "#6f9c80" : "#82ad8f", 1.8);
    });
  }
  function nopal(ctx, x, y) {
    [[0, -10, 7, 11], [-9, -24, 6, 9], [8, -26, 6, 9]].forEach(function (c) {
      ctx.beginPath(); ctx.ellipse(x + c[0], y + c[1], c[2], c[3], 0, 0, 7); relleno(ctx, "#6d9a45", 2);
      ctx.fillStyle = P.amarillo; ctx.fillRect(x + c[0] - 1, y + c[1] - 3, 2, 2); ctx.fillRect(x + c[0] + 2, y + c[1] + 3, 2, 2);
    });
  }
  function muro(ctx, x, y, w) {
    ctx.beginPath(); ctx.rect(x, y - 14, w, 14); relleno(ctx, P.adobe, 2.5);
    ctx.strokeStyle = "rgba(27,21,17,.45)"; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(x, y - 7); ctx.lineTo(x + w, y - 7);
    for (var i = 12; i < w; i += 24) { ctx.moveTo(x + i, y - 14); ctx.lineTo(x + i, y - 7); ctx.moveTo(x + i + 12, y - 7); ctx.lineTo(x + i + 12, y); }
    ctx.stroke();
  }
  function surcos(ctx, x, y, w, h) {
    ctx.beginPath(); rr(ctx, x, y, w, h, 6); relleno(ctx, "#b88655", 2.5);
    ctx.strokeStyle = "#8a5e36"; ctx.lineWidth = 2.5;
    for (var i = 8; i < w - 4; i += 11) { ctx.beginPath(); ctx.moveTo(x + i, y + 5); ctx.lineTo(x + i, y + h - 5); ctx.stroke(); }
    ctx.fillStyle = P.verde;
    for (var j = 8; j < w - 4; j += 22) { ctx.beginPath(); ctx.arc(x + j, y + h / 2, 3, 0, 7); ctx.fill(); }
  }
  function terron(ctx, x, y) { ctx.fillStyle = "rgba(124,84,48,.45)"; ctx.beginPath(); ctx.ellipse(x, y, 5, 2.5, 0, 0, 7); ctx.fill(); }

  // ---------- zonas libres para el ambiente ----------
  function distanciaSegmento(px, py, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0;
    return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
  }
  function distanciaRio(nivel, x, y) {
    var dmin = Infinity;
    nivel.decoracion.forEach(function (d) {
      if (d.t !== "rio") return;
      for (var i = 0; i < d.puntos.length - 1; i++) dmin = Math.min(dmin, distanciaSegmento(x, y, d.puntos[i], d.puntos[i + 1]) - d.ancho / 2);
    });
    return dmin;
  }
  function zonasOcupadas(nivel) {
    var rects = [], circulos = [{ x: M.INICIO.x, y: M.INICIO.y, r: 46 }];  // punto de inicio del aprendiz
    nivel.piezas.forEach(function (p) { rects.push([p.x - 50, p.y - 96, 100, 140]); });       // pieza y su etiqueta «E»
    nivel.estelas.forEach(function (e) { rects.push([e.x - 40, e.y - 104, 80, 140]); });     // estela, vírgula y etiqueta
    rects.push([nivel.altar.x - 80, nivel.altar.y - 104, 160, 170]);                          // códice, nombre y etiqueta
    nivel.decoracion.forEach(function (d) {
      if (d.t === "arbol") rects.push([d.x - 46, d.y - 60, 92, 112]);
      else if (d.t === "templo") rects.push([d.x - 34, d.y - 50, d.w + 68, d.h + 80]);
      else if (d.t !== "rio") rects.push([d.x - 16, d.y - 16, d.w + 32, d.h + 32]);
    });
    return { rects: rects, circulos: circulos, puestos: [], caminos: segmentosCaminos(nivel) };
  }
  function libre(z, nivel, x, y, r, enRio) {
    if (x < 34 + r || x > 926 - r || y < HORIZONTE + 18 + r || y > 530 - r * .6) return false;
    if (z.caminos && z.caminos.some(function (s) { return distanciaSegmento(x, y, s[0], s[1]) < r + 14; })) return false;   // no tapar los caminos
    if (z.rects.some(function (q) { return x + r > q[0] && x - r < q[0] + q[2] && y + r > q[1] && y - r < q[1] + q[3]; })) return false;
    if (z.circulos.concat(z.puestos).some(function (c) { return Math.hypot(c.x - x, c.y - y) < c.r + r; })) return false;
    var dr = distanciaRio(nivel, x, y);
    if (enRio === "orilla") return dr > -2 && dr < 16;   // junto al agua, sin entrar en ella
    return enRio ? dr < -6 : dr > r + 4;
  }
  function sembrar(ctx, z, nivel, rnd, n, r, dibujar, enRio, x0, y0, w0, h0) {
    var puestos = 0;
    for (var intento = 0; intento < n * 40 && puestos < n; intento++) {
      var x = (x0 || 0) + rnd() * (w0 || 960), y = (y0 || 0) + rnd() * (h0 || 560);
      if (!libre(z, nivel, x, y, r, enRio)) continue;
      z.puestos.push({ x: x, y: y, r: r }); dibujar(ctx, x, y, rnd); puestos++;
    }
  }

  function ambiente(ctx, nivel) {
    var z = zonasOcupadas(nivel), rnd = aleatorio(semillaDe(nivel.id + "ambiente"));
    if (nivel.id === "n1") {        // Apoala: río y vegetación
      sembrar(ctx, z, nivel, rnd, 6, 10, function (c, x, y) { lirio(c, x, y); }, true);
      nivel.decoracion.forEach(function (d) {   // carrizos en las orillas del río
        if (d.t !== "rio") return;
        for (var i = 0; i < d.puntos.length - 1; i++) {
          var a = d.puntos[i], b = d.puntos[i + 1];
          for (var t = .2; t < 1; t += .35) {
            var x = a[0] + (b[0] - a[0]) * t + (rnd() - .5) * 20, y = a[1] + (b[1] - a[1]) * t - d.ancho / 2 - 8;
            if (libre(z, nivel, x, y, 9, "orilla")) { z.puestos.push({ x: x, y: y, r: 9 }); carrizo(ctx, x, y); }
          }
        }
      });
      sembrar(ctx, z, nivel, rnd, 9, 16, function (c, x, y) { mata(c, x, y); });
      sembrar(ctx, z, nivel, rnd, 18, 8, function (c, x, y, r) { flor(c, x, y, r() < .5 ? P.amarillo : P.rojo); });
    } else if (nivel.id === "n2") { // Tilantongo: cerros y piedras
      sembrar(ctx, z, nivel, rnd, 14, 13, function (c, x, y) { piedras(c, x, y); });
      sembrar(ctx, z, nivel, rnd, 7, 17, function (c, x, y) { maguey(c, x, y); });
      sembrar(ctx, z, nivel, rnd, 5, 15, function (c, x, y) { nopal(c, x, y); });
      sembrar(ctx, z, nivel, rnd, 8, 8, function (c, x, y) { flor(c, x, y, P.amarillo); });
    } else {                        // Yanhuitlán: arquitectura y tierra
      for (var k = 0; k < 160; k++) { var tx = 30 + rnd() * 900, ty = HORIZONTE + 14 + rnd() * 440; if (libre(z, nivel, tx, ty, 3, false)) terron(ctx, tx, ty); }
      sembrar(ctx, z, nivel, rnd, 4, 40, function (c, x, y, r) { surcos(c, x - 38, y - 22, 76, 44); });
      sembrar(ctx, z, nivel, rnd, 5, 34, function (c, x, y, r) { muro(c, x - 34, y + 7, 68); });
      sembrar(ctx, z, nivel, rnd, 6, 13, function (c, x, y) { piedras(c, x, y); });
      sembrar(ctx, z, nivel, rnd, 4, 17, function (c, x, y) { maguey(c, x, y); });
    }
  }

  // Hierba del suelo (las huellas ahora van sobre los caminos)
  function textura(ctx, nivel, W, H) {
    var r = aleatorio(semillaDe(nivel.id + "hierba"));
    var tono = nivel.id === "n3" ? "rgba(124,84,48,.35)" : "rgba(63,106,39,.5)";
    for (var i = 0; i < 60; i++) {
      var x = 24 + r() * (W - 48), y = HORIZONTE + 20 + r() * (H - HORIZONTE - 40);
      ctx.strokeStyle = tono; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x - 6, y - 7); ctx.moveTo(x, y); ctx.lineTo(x, y - 9); ctx.moveTo(x + 4, y); ctx.lineTo(x + 6, y - 7); ctx.stroke();
    }
  }

  // ---------- caminos (v0.4.0): veredas que unen el inicio con piezas, estelas y códice ----------
  // La red de caminos y los puentes se calculan en js/mapa.js (a partir de las posiciones del contenido, sin modificarlo).
  var TONO_CAMINO = { n1: "#e4cf98", n2: "#d6b979", n3: "#f0dcb4" };

  function segmentosCaminos(nivel) {
    var s = [];
    M.de(nivel).caminos.tramos.forEach(function (t) { for (var i = 1; i < t.puntos.length; i++) s.push([t.puntos[i - 1], t.puntos[i]]); });
    return s;
  }

  /** Banda de tierra con contorno negro (se pinta antes del río). El camino empieza en un claro redondo en el inicio. */
  function bandasCaminos(ctx, nivel) {
    var red = M.de(nivel).caminos;
    [[26, P.negro], [20, TONO_CAMINO[nivel.id] || P.crema2]].forEach(function (s) {
      ctx.strokeStyle = s[1]; ctx.lineWidth = s[0]; ctx.lineJoin = "round"; ctx.lineCap = "round";
      red.tramos.forEach(function (t) { ctx.beginPath(); t.puntos.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke(); });
      ctx.fillStyle = s[1]; ctx.beginPath(); ctx.arc(M.INICIO.x, M.INICIO.y + 8, s[0] / 2 + 12, 0, 7); ctx.fill();
    });
  }

  /** Puente de tablones con barandales donde un camino cruza el río (solo por ahí se puede cruzar, js/mapa.js). */
  function puente(ctx, pu) {
    var dx = pu.b[0] - pu.a[0], dy = pu.b[1] - pu.a[1], l = Math.hypot(dx, dy), w = M.MEDIO_PUENTE * 2 + 2;
    ctx.save(); ctx.translate(pu.a[0], pu.a[1]); ctx.rotate(Math.atan2(dy, dx));
    ctx.beginPath(); ctx.rect(0, -w / 2, l, w); relleno(ctx, "#c4945e", 2.5);
    ctx.strokeStyle = "rgba(27,21,17,.55)"; ctx.lineWidth = 1.5;
    for (var s = 7; s < l - 3; s += 7) { ctx.beginPath(); ctx.moveTo(s, -w / 2 + 2); ctx.lineTo(s, w / 2 - 2); ctx.stroke(); }
    [-w / 2, w / 2].forEach(function (yy) {
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(l, yy); trazo(ctx, 5); ctx.stroke();
      ctx.strokeStyle = P.rojoOsc; ctx.lineWidth = 2.5; ctx.stroke();
    });
    ctx.restore();
  }

  /** Puentes donde el camino cruza el río y huellas a lo largo de cada tramo (se pintan después del río). */
  function detallesCaminos(ctx, nivel) {
    var mapa = M.de(nivel);
    mapa.puentes.forEach(function (pu) { puente(ctx, pu); });
    mapa.caminos.tramos.forEach(function (t) {
      for (var i = 1; i < t.puntos.length; i++) {
        var p = t.puntos[i - 1], q = t.puntos[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (!l) continue;
        var ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l, ang = Math.atan2(uy, ux);
        ctx.fillStyle = "rgba(27,21,17,.3)";
        for (var dpaso = 14, lado = 1; dpaso < l - 8; dpaso += 15, lado = -lado) {
          var hx = p[0] + ux * dpaso - uy * lado * 4.5, hy = p[1] + uy * dpaso + ux * lado * 4.5;
          if (distanciaRio(nivel, hx, hy) < 4) continue;   // sin huellas sobre el agua
          ctx.beginPath(); ctx.ellipse(hx, hy, 4.2, 2.6, ang, 0, 7); ctx.fill();
        }
      }
    });
  }

  /** Fondo completo del nivel, pintado una sola vez por tamaño (se guarda en caché).
   *  factor: píxeles reales por unidad del escenario (960 × 560), para que el fondo se vea nítido al ampliar. */
  function fondo(nivel, W, H, factor) {
    factor = factor || 1;
    var base = nivel.id + "|" + JSON.stringify([nivel.color, nivel.decoracion, nivel.piezas.map(function (p) { return [p.x, p.y]; }),
      nivel.estelas.map(function (e) { return [e.x, e.y]; }), nivel.altar]);
    var clave = base + "|" + factor.toFixed(3);
    if (cache[clave]) return cache[clave];
    if (factor !== 1) Object.keys(cache).forEach(function (k) {   // al cambiar el tamaño de la ventana, se descarta el fondo anterior
      if (k.indexOf(base + "|") === 0 && k !== base + "|1.000") delete cache[k];
    });
    var c = document.createElement("canvas"); c.width = Math.round(W * factor); c.height = Math.round(H * factor); var ctx = c.getContext("2d");
    ctx.scale(c.width / W, c.height / H);
    ctx.fillStyle = SUELO[nivel.id] || nivel.color; ctx.fillRect(0, 0, W, H);
    horizonte(ctx, nivel, W);
    textura(ctx, nivel, W, H);
    bandasCaminos(ctx, nivel);
    nivel.decoracion.forEach(function (d) { if (d.t === "rio") rio(ctx, d); });
    detallesCaminos(ctx, nivel);
    ambiente(ctx, nivel);
    nivel.decoracion.forEach(function (d) {
      if (d.t === "arbol") arbol(ctx, d.x, d.y);
      else if (d.t === "roca") roca(ctx, d);
      else if (d.t === "cueva") cueva(ctx, d);
      else if (d.t === "templo") templo(ctx, d);
    });
    // marco de códice encima de todo
    ctx.strokeStyle = P.negro; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = P.rojo; ctx.lineWidth = 3; ctx.strokeRect(16, 16, W - 32, H - 32);
    cache[clave] = c;
    return c;
  }

  // ---------- objetos del nivel ----------
  function estela(ctx, e, cerca) {
    ctx.beginPath(); rr(ctx, e.x - 14, e.y - 28, 28, 50, 4); relleno(ctx, P.piedra);
    ctx.beginPath(); ctx.rect(e.x - 8, e.y - 20, 16, 16); relleno(ctx, P.crema2, 2);
    ctx.fillStyle = P.negro; ctx.beginPath(); ctx.arc(e.x - 2, e.y - 13, 2, 0, 7); ctx.fill();
    for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(e.x - 6 + k * 6, e.y + 8, 2.4, 0, 7); ctx.fill(); }
    // vírgula de la palabra: indica que se puede leer
    var y = e.y - 42 - (cerca ? 3 : 0);
    ctx.beginPath(); ctx.moveTo(e.x - 6, y + 12); ctx.bezierCurveTo(e.x - 10, y - 4, e.x + 14, y - 8, e.x + 10, y + 4);
    ctx.bezierCurveTo(e.x + 8, y + 10, e.x + 1, y + 8, e.x + 3, y + 3);
    trazo(ctx, 6); ctx.stroke(); ctx.strokeStyle = P.turquesa; ctx.lineWidth = 3; ctx.stroke();
  }

  function altar(ctx, a, cerca) {
    if (cerca) { ctx.fillStyle = "rgba(233,181,43,.35)"; ctx.beginPath(); ctx.ellipse(a.x, a.y + 4, 70, 34, 0, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.rect(a.x - 50, a.y + 4, 100, 22); relleno(ctx, P.piedra);
    greca(ctx, a.x - 46, a.y + 10, 92, 10, P.rojo, P.amarillo);
    var px = [a.x - 42, a.x - 14, a.x + 14, a.x + 42], py = [a.y - 6, a.y - 18, a.y - 6, a.y - 18];
    for (var i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(px[i], py[i]); ctx.lineTo(px[i + 1], py[i + 1]); ctx.lineTo(px[i + 1], py[i + 1] + 22); ctx.lineTo(px[i], py[i] + 22); ctx.closePath();
      relleno(ctx, i % 2 ? P.crema2 : P.crema, 2.5);
    }
    ctx.strokeStyle = P.rojo; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(a.x - 36, a.y + 2); ctx.lineTo(a.x - 22, a.y - 6); ctx.lineTo(a.x - 6, a.y + 4); ctx.lineTo(a.x + 8, a.y - 6); ctx.lineTo(a.x + 34, a.y - 4); ctx.stroke();
    ctx.font = "bold 12px Segoe UI, sans-serif"; ctx.textAlign = "center";
    var tw = ctx.measureText("Códice").width + 12;
    ctx.beginPath(); rr(ctx, a.x - tw / 2, a.y + 30, tw, 18, 3); relleno(ctx, P.crema, 2);
    ctx.fillStyle = P.negro; ctx.fillText("Códice", a.x, a.y + 43); ctx.textAlign = "left";
  }

  function pieza(ctx, p, t) {
    var b = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * .8);
    ctx.setLineDash([6, 6]); ctx.strokeStyle = P.amarillo; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 22 + 3 * b, 0, 7); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
    ctx.save(); ctx.translate(p.x, p.y - 2 * b);
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(0, -12); ctx.lineTo(0, 10); ctx.lineTo(-14, 12); ctx.closePath(); relleno(ctx, P.crema, 2.5);
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(14, -8); ctx.lineTo(14, 12); ctx.lineTo(0, 10); ctx.closePath(); relleno(ctx, P.crema2, 2.5);
    ctx.strokeStyle = P.rojo; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-4, -4); ctx.lineTo(4, 4); ctx.lineTo(10, -4); ctx.stroke();
    ctx.restore();
  }

  function extremidad(ctx, x0, y0, ang, largo, color, grosor, pie, pieCentrado) {
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang);
    ctx.strokeStyle = P.negro; ctx.lineWidth = grosor + 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, largo); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = grosor; ctx.stroke();
    if (pie) { ctx.fillStyle = P.negro; ctx.fillRect(pieCentrado ? -3.5 : -2, largo - 1, 7, 3); }
    ctx.restore();
  }

  /**
   * Aprendiz en cuatro direcciones (v0.4.0): «abajo» de frente, «arriba» de espaldas, «izquierda» y «derecha» de perfil.
   * Al caminar mueve piernas y brazos y rebota. Si dir es un número (1 o −1), se dibuja de perfil, como en la lámina final.
   */
  function aprendiz(ctx, x, y, dir, fase, caminando, escala) {
    var e = escala || 1.35;
    if (dir === "abajo" || dir === "arriba") return aprendizFrontal(ctx, x, y, dir === "arriba", fase, caminando, e);
    return aprendizPerfil(ctx, x, y, dir === "izquierda" || dir === -1 ? -1 : 1, fase, caminando, e);
  }

  function aprendizFrontal(ctx, x, y, espalda, fase, caminando, e) {
    var s = caminando ? Math.sin(fase) : 0, rebote = caminando ? -Math.abs(s) * 2.5 : 0;
    ctx.fillStyle = "rgba(27,21,17,.22)"; ctx.beginPath(); ctx.ellipse(x, y + 16 * e, 13 * e, 4 * e, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y + rebote * e); ctx.scale(e, e);
    // piernas: la que da el paso se acorta (el pie se levanta)
    extremidad(ctx, -4, 4, 0, 11 - Math.max(0, s) * 3.5, espalda ? P.pielOsc : P.piel, 3.5, true, true);
    extremidad(ctx, 4, 4, 0, 11 - Math.max(0, -s) * 3.5, espalda ? P.pielOsc : P.piel, 3.5, true, true);
    // túnica con banda
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(10, 8); ctx.lineTo(-10, 8); ctx.closePath(); relleno(ctx, espalda ? P.rojoOsc : P.rojo, 2.5);
    ctx.fillStyle = P.amarillo; ctx.fillRect(-9, 4, 18, 3); trazo(ctx, 1.5); ctx.strokeRect(-9, 4, 18, 3);
    // brazos a los lados; se balancean al revés que las piernas
    extremidad(ctx, -8, -4, .22 + s * .18, 10 - Math.max(0, -s) * 2, P.piel, 3, false);
    extremidad(ctx, 8, -4, -.22 + s * .18, 10 - Math.max(0, s) * 2, P.piel, 3, false);
    // cabeza
    ctx.beginPath(); ctx.ellipse(0, -18, 9, 10, 0, 0, 7); relleno(ctx, espalda ? P.negro : P.piel, 2.5);
    if (espalda) {
      ctx.fillStyle = P.amarillo; ctx.fillRect(-9, -23, 18, 3.5); trazo(ctx, 1.2); ctx.strokeRect(-9, -23, 18, 3.5);
      [[-1, -3], [1, 3]].forEach(function (c) {   // nudo de la banda por detrás
        ctx.beginPath(); ctx.moveTo(c[0], -20); ctx.lineTo(c[1], -13); ctx.lineTo(c[1] + c[0] * 2, -13.5); ctx.closePath(); relleno(ctx, P.amarillo, 1.2);
      });
    } else {
      ctx.beginPath(); ctx.moveTo(-9.2, -17); ctx.bezierCurveTo(-10, -30, 10, -30, 9.2, -17); ctx.lineTo(6, -21); ctx.lineTo(2, -19);
      ctx.lineTo(-2, -21); ctx.lineTo(-6, -19); ctx.closePath(); relleno(ctx, P.negro, 1);   // cabello con flequillo
      ctx.fillStyle = P.amarillo; ctx.fillRect(-9, -24, 18, 3.5); trazo(ctx, 1.2); ctx.strokeRect(-9, -24, 18, 3.5);
      [-3.6, 3.6].forEach(function (ox) {
        ctx.beginPath(); ctx.ellipse(ox, -15, 2.4, 1.8, 0, 0, 7); relleno(ctx, "#fff", 1.2);
        ctx.fillStyle = P.negro; ctx.beginPath(); ctx.arc(ox, -14.8, 1, 0, 7); ctx.fill();
      });
      ctx.strokeStyle = P.rojoOsc; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-2, -11); ctx.lineTo(2, -11); ctx.stroke();
    }
    [-9.5, 9.5].forEach(function (ox) { ctx.beginPath(); ctx.arc(ox, -13, 2.6, 0, 7); relleno(ctx, P.turquesa, 1.4); });   // orejeras
    ctx.restore();
  }

  function aprendizPerfil(ctx, x, y, dir, fase, caminando, e) {
    var paso = caminando ? Math.sin(fase) : 0, rebote = caminando ? -Math.abs(Math.sin(fase)) * 2.5 : 0;
    ctx.fillStyle = "rgba(27,21,17,.22)"; ctx.beginPath(); ctx.ellipse(x, y + 16 * e, 13 * e, 4 * e, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y + rebote * e); ctx.scale(dir * e, e);
    extremidad(ctx, 0, 4, -paso * .55, 11, P.pielOsc, 3.5, true);   // pierna de atrás
    extremidad(ctx, 0, -2, paso * .5, 10, P.pielOsc, 3, false);      // brazo de atrás
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(10, 8); ctx.lineTo(-10, 8); ctx.closePath(); relleno(ctx, P.rojo, 2.5);
    ctx.fillStyle = P.amarillo; ctx.fillRect(-9, 4, 18, 3); trazo(ctx, 1.5); ctx.strokeRect(-9, 4, 18, 3);
    extremidad(ctx, 0, 4, paso * .55, 11, P.piel, 3.5, true);        // pierna de adelante
    ctx.beginPath(); ctx.moveTo(-9, -12); ctx.bezierCurveTo(-11, -28, 9, -30, 10, -18); ctx.lineTo(12, -15); ctx.lineTo(9, -13);
    ctx.bezierCurveTo(8, -8, -2, -6, -9, -12); ctx.closePath(); relleno(ctx, P.piel, 2.5);
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.bezierCurveTo(-12, -29, 6, -31, 9, -22); ctx.lineTo(-2, -22); ctx.lineTo(-6, -12); ctx.closePath(); relleno(ctx, P.negro, 1);
    ctx.fillStyle = P.amarillo; ctx.fillRect(-9, -23, 18, 3.5); trazo(ctx, 1.2); ctx.strokeRect(-9, -23, 18, 3.5);
    ctx.beginPath(); ctx.arc(-4, -15, 3, 0, 7); relleno(ctx, P.turquesa, 1.5);
    ctx.beginPath(); ctx.ellipse(5, -18, 2.6, 1.8, 0, 0, 7); relleno(ctx, "#fff", 1.2);
    ctx.fillStyle = P.negro; ctx.beginPath(); ctx.arc(5.8, -18, 1, 0, 7); ctx.fill();
    extremidad(ctx, 0, -2, -paso * .5, 10, P.piel, 3, false);        // brazo de adelante
    ctx.restore();
  }

  /** Globo pequeño «E · recoger / leer / abrir» sobre el objeto cercano, con colita y un leve vaivén (v0.4.0). */
  var ALTO_GLOBO = { pieza: 60, estela: 86, altar: 56 };
  function globo(ctx, o, verbo, t) {
    ctx.font = "bold 12px Segoe UI, sans-serif";
    var w = ctx.measureText(verbo).width + 34, h = 23, vaiven = Math.sin((t || 0) * 3) * 2;
    var x = Math.max(22, Math.min(938 - w, o.x - w / 2)), y = o.y - (ALTO_GLOBO[o.tipo] || 64) + vaiven;
    var cx = Math.max(x + 10, Math.min(x + w - 10, o.x));
    ctx.beginPath(); ctx.moveTo(cx - 6, y + h - 2); ctx.lineTo(cx, y + h + 9); ctx.lineTo(cx + 6, y + h - 2); ctx.closePath(); relleno(ctx, P.crema, 2.5);
    ctx.beginPath(); rr(ctx, x, y, w, h, 7); relleno(ctx, P.crema, 2.5);
    ctx.beginPath(); ctx.moveTo(cx - 4.5, y + h - 3); ctx.lineTo(cx, y + h + 5); ctx.lineTo(cx + 4.5, y + h - 3); ctx.closePath(); ctx.fillStyle = P.crema; ctx.fill();
    ctx.beginPath(); rr(ctx, x + 4, y + 3.5, 18, 16, 3); relleno(ctx, P.amarillo, 2);
    ctx.fillStyle = P.negro; ctx.textAlign = "center"; ctx.fillText("E", x + 13, y + 16); ctx.textAlign = "left";
    ctx.fillText(verbo, x + 27, y + 16);
  }

  /** Miniatura del escenario para las tarjetas de la pantalla de inicio. */
  function miniatura(canvas, nivel) {
    var c = canvas.getContext("2d"), f = fondo(nivel, 960, 560), alto = 960 * canvas.height / canvas.width;
    c.drawImage(f, 0, 0, 960, alto, 0, 0, canvas.width, canvas.height);
    c.strokeStyle = P.negro; c.lineWidth = 6; c.strokeRect(0, 0, canvas.width, canvas.height);
  }

  /** Ícono de pieza para los botones del acertijo. */
  function icono(canvas) {
    var c = canvas.getContext("2d"); c.setTransform(canvas.width / 36, 0, 0, canvas.height / 36, 0, 0);
    pieza(c, { x: 18, y: 19 }, Math.PI / 8);
  }

  // ---------- lámina final (recreación ficticia) ----------
  function signo(x, cx, cy, n, color, nombre) {
    x.beginPath(); rr(x, cx - 28, cy - 22, 56, 44, 6); relleno(x, color, 3);
    x.fillStyle = P.negro; x.font = "bold 11px Segoe UI, sans-serif"; x.textAlign = "center"; x.fillText(nombre, cx, cy + 4); x.textAlign = "left";
    for (var k = 0; k < n; k++) { x.beginPath(); x.arc(cx - 25 + (k % 6) * 10, cy + 32 + Math.floor(k / 6) * 10, 3.5, 0, 7); relleno(x, P.amarillo, 1.5); }
  }

  function pintarLamina(x, C, avance) {
    var W = 900, H = 300, pw = 280, top = 30, alto = 230;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = "#2a1d16"; x.fillRect(0, 0, W, H);
    var a = 1 - Math.pow(1 - avance, 3);   // desaceleración
    for (var i = 0; i < 3; i++) {
      var px = 20 + i * (pw + 10), dx = (i - 1) * 90 * (1 - a);
      x.save(); x.globalAlpha = .3 + .7 * a; x.translate(dx, 0);
      x.beginPath(); x.rect(px, top, pw, alto); relleno(x, i % 2 ? P.crema2 : P.crema, 4);
      greca(x, px + 6, top + 6, pw - 12, 12, P.rojo, P.amarillo);
      if (i === 0) {   // el árbol de origen y la primera pareja
        arbol(x, px + 140, top + 92);
        aprendiz(x, px + 88, top + 160, 1, 0, false, 1.2); aprendiz(x, px + 192, top + 160, -1, 0, false, 1.2);
      } else if (i === 1) {   // nombres calendario: número en puntos y signo del día
        signo(x, px + 78, top + 66, 8, "#efd9a8", "8 Venado");
        signo(x, px + 202, top + 66, 5, P.verde, "5 Lagarto");
        signo(x, px + 140, top + 132, 11, P.turquesa, "11 Agua");
      } else {
        templo(x, { x: px + 65, y: top + 82, w: 150, h: 80 }, true);
      }
      x.fillStyle = P.negro; x.font = "bold 13px Segoe UI, sans-serif"; x.textAlign = "center";
      x.fillText(C.niveles[i].fragmento, px + pw / 2, top + 222); x.textAlign = "left";
      x.restore();
    }
    if (avance >= 1) {
      // Línea roja de lectura en zigzag por los márgenes de cada panel: baja por la izquierda, cruza abajo y sube
      // por la derecha, sin pasar por encima de los signos ni de las figuras.
      var pts = [];
      for (var k = 0; k < 3; k++) {
        var l = 20 + k * (pw + 10) + 16, r = 20 + k * (pw + 10) + pw - 16;
        pts.push([l, top + 32], [l, top + 196], [r, top + 196], [r, top + 32]);
      }
      [[9, P.negro], [5, P.rojo]].forEach(function (s) {
        x.strokeStyle = s[1]; x.lineWidth = s[0]; x.lineJoin = "round"; x.lineCap = "round"; x.beginPath();
        pts.forEach(function (p, j) { j ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.stroke();
      });
      x.fillStyle = P.amarillo; x.font = "bold 13px Segoe UI, sans-serif";
      x.fillText("RECREACIÓN FICTICIA creada para el juego · no es un documento histórico", 20, 288);
    }
  }

  /** Dibuja la lámina en el lienzo; los tres paneles se juntan en ~1 s (sin animación si se pide reducir movimiento). */
  function lamina(canvas, C) {
    var x = canvas.getContext("2d");
    var reducir = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducir) { pintarLamina(x, C, 1); return; }
    var inicio = null;
    function paso(t) {
      if (inicio === null) inicio = t;
      var av = Math.min(1, (t - inicio) / 1000);
      pintarLamina(x, C, av);
      if (av < 1) requestAnimationFrame(paso);
    }
    pintarLamina(x, C, 0);
    requestAnimationFrame(paso);
  }

  global.Dibujo = {
    fondo: fondo, estela: estela, altar: altar, pieza: pieza, aprendiz: aprendiz, globo: globo,
    miniatura: miniatura, icono: icono, lamina: lamina, PALETA: P,
    caminos: function (nivel) { return M.de(nivel).caminos; }   // la red que se dibuja (calculada en js/mapa.js)
  };
})(this);
