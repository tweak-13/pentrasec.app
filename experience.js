/* PentraSec — scroll-linked 3D camera and logo zoom. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var intro = document.getElementById('psIntro');
  var world = document.getElementById('psWorld');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function dismissIntro() {
    if (!intro || intro.classList.contains('is-exiting')) return;
    if (reduce) {
      intro.remove();
      doc.classList.add('ps-experience');
      return;
    }
    intro.classList.add('is-exiting');
    window.setTimeout(function () {
      if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
      doc.classList.add('ps-experience');
    }, 920);
  }

  if (intro) {
    var started = false;
    function startIntro() {
      if (started) return;
      started = true;
      window.setTimeout(dismissIntro, 1150);
    }
    if (document.readyState === 'complete') startIntro();
    else window.addEventListener('load', startIntro, { once: true });
    window.setTimeout(startIntro, 2400);
  } else {
    doc.classList.add('ps-experience');
  }

  if (reduce) return;
  var sections = Array.prototype.slice.call(document.querySelectorAll('main>section'));
  var metrics = [];
  var heroVisual = document.getElementById('heroVisual');
  var raf = 0, lastY = -1;

  function measure() {
    metrics = sections.map(function (section) {
      var r = section.getBoundingClientRect();
      return { node: section, top: r.top + window.scrollY, height: Math.max(section.offsetHeight, 1) };
    });
    update(true);
  }

  function update(force) {
    raf = 0;
    var y = window.scrollY, vh = window.innerHeight || 800;
    if (!force && Math.abs(y - lastY) < 1) return;
    lastY = y;
    var max = Math.max(document.documentElement.scrollHeight - vh, 1);
    var journey = Math.max(0, Math.min(1, y / max));
    if (world) {
      world.style.setProperty('--ps-world-scale', (1 + journey * 1.15).toFixed(3));
      world.style.setProperty('--ps-world-rotation', (journey * 145).toFixed(2) + 'deg');
      world.style.setProperty('--ps-world-opacity', (0.085 - journey * 0.045).toFixed(3));
    }
    metrics.forEach(function (m) {
      var local = (y + vh * .52 - m.top) / m.height;
      var distance = Math.min(1, Math.abs(local - .5) * 2);
      var tilt = Math.max(-1.35, Math.min(1.35, (.5 - local) * 2.7));
      var depth = (1 - distance) * 24;
      var scale = .992 + (1 - distance) * .008;
      var lift = (local - .5) * -5;
      m.node.style.setProperty('--ps-section-tilt', tilt.toFixed(3) + 'deg');
      m.node.style.setProperty('--ps-section-z', depth.toFixed(2) + 'px');
      m.node.style.setProperty('--ps-section-scale', scale.toFixed(4));
      m.node.style.setProperty('--ps-section-y', lift.toFixed(2) + 'px');
      m.node.style.setProperty('--ps-edge-opacity', ((1 - distance) * .45).toFixed(3));
    });
    if (heroVisual) {
      var p = Math.max(0, Math.min(1, y / Math.max(vh * .95, 1)));
      heroVisual.style.setProperty('--ps-hero-zoom', (1 + p * .22).toFixed(3));
      heroVisual.style.setProperty('--ps-hero-tilt', (p * -5.5).toFixed(2) + 'deg');
    }
  }

  function requestUpdate() {
    if (!raf) raf = window.requestAnimationFrame(function () { update(false); });
  }
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(measure);
    ro.observe(document.querySelector('main'));
  }
  measure();
})();
