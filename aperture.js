/* PentraSec — hero aperture: builds the SVG detail and drives the scan sweep. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var root = document.getElementById('aperture');
  if (!root) return;
  var svg = root.querySelector('svg');
  var ticks = document.getElementById('apTicks');
  var hex = document.getElementById('apHex');
  var blipsG = document.getElementById('apBlips');
  var sweep = document.getElementById('apSweep');
  var visual = document.getElementById('heroVisual');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var C = 300;

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function pt(r, deg) {
    var a = deg * Math.PI / 180;
    return [C + r * Math.cos(a), C + r * Math.sin(a)];
  }

  /* outer tick ring (outside the main ring) */
  for (var i = 0; i < 120; i++) {
    var deg = i * 3;
    var major = i % 10 === 0, mid = i % 5 === 0;
    var len = major ? 11 : mid ? 7 : 4;
    var a = pt(287, deg), b = pt(287 + len, deg);
    el('line', { x1: a[0].toFixed(2), y1: a[1].toFixed(2), x2: b[0].toFixed(2), y2: b[1].toFixed(2), 'class': 'ap-tick' + (major ? ' ap-tick--m' : '') }, ticks);
  }

  /* geometric core: two hexagons, an inscribed triangle, vertex nodes */
  function poly(r, rot, cls) {
    var pts = [];
    for (var k = 0; k < 6; k++) { var p = pt(r, rot + k * 60); pts.push(p[0].toFixed(1) + ',' + p[1].toFixed(1)); }
    el('polygon', { points: pts.join(' '), 'class': cls }, hex);
    for (var j = 0; j < 6; j++) { var q = pt(r, rot + j * 60); el('circle', { cx: q[0].toFixed(1), cy: q[1].toFixed(1), r: 2, 'class': 'ap-node' }, hex); }
  }
  poly(168, 0, 'ap-hex');
  poly(116, 30, 'ap-hex');
  for (var s = 0; s < 6; s++) {
    var p1 = pt(48, s * 60), p2 = pt(168, s * 60);
    el('line', { x1: p1[0].toFixed(1), y1: p1[1].toFixed(1), x2: p2[0].toFixed(1), y2: p2[1].toFixed(1), 'class': 'ap-hex' }, hex);
  }

  /* discovered "assets" (decorative): angle in degrees clockwise from east, radius */
  var BLIPS = [[22, 232], [58, 150], [96, 205], [137, 88], [171, 238], [204, 170], [243, 120], [281, 214], [318, 140], [345, 252]];
  var blips = BLIPS.map(function (b) {
    var p = pt(b[1], b[0]);
    var g = el('g', { 'class': 'blip' }, blipsG);
    var ring = el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 6, 'class': 'blip__ring' }, g);
    var dot = el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 2.4, 'class': 'blip__dot' }, g);
    return { angle: b[0], g: g, ring: ring, dot: dot, cx: p[0], cy: p[1], lit: 0 };
  });

  if (reduce) {
    sweep.style.transform = 'rotate(-40deg)';
    blips.forEach(function (b) { b.dot.style.opacity = '.45'; });
    return;
  }

  /* animation loop: sweep, blip glow, pointer parallax, scroll drift */
  var running = false, raf = 0, t0 = performance.now();
  var tx = 0, ty = 0, cx = 0, cy = 0;
  var SPEED = 34; // degrees per second

  function frame(now) {
    var ang = ((now - t0) / 1000 * SPEED) % 360;
    sweep.style.transform = 'rotate(' + ang.toFixed(2) + 'deg)';
    for (var i = 0; i < blips.length; i++) {
      var b = blips[i];
      var d = (ang - b.angle + 360) % 360;           // degrees since the sweep passed
      var glow = d < 150 ? 1 - d / 150 : 0;
      b.dot.style.opacity = (0.28 + glow * 0.72).toFixed(3);
      b.ring.style.opacity = (d < 40 ? 1 - d / 40 : 0).toFixed(3);
      b.ring.setAttribute('r', (6 + Math.min(d, 40) * 0.45).toFixed(1));
      var lit = glow > 0.35;
      if (lit !== !!b.lit) { b.lit = lit; b.g.classList.toggle('is-lit', lit); }
    }
    cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
    var sy = Math.min(window.scrollY, 900);
    svg.style.setProperty('--rx', (-cy * 4).toFixed(2) + 'deg');
    svg.style.setProperty('--ry', (cx * 4).toFixed(2) + 'deg');
    svg.style.setProperty('--ty', (sy * 0.05).toFixed(1) + 'px');
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!running) { running = true; t0 = performance.now() - ((sweep.__a || 0) / SPEED * 1000); raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { es[0].isIntersecting ? start() : stop(); }, { threshold: 0.01 }).observe(root);
  } else { start(); }
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });

  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    visual.addEventListener('pointermove', function (e) {
      var r = visual.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    visual.addEventListener('pointerleave', function () { tx = 0; ty = 0; });
  }
})();
