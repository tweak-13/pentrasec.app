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
  var hud = document.createElement('div');
  hud.className = 'ps-camera-hud';
  hud.setAttribute('aria-hidden', 'true');
  hud.innerHTML = '<i></i>';
  document.body.appendChild(hud);
  var heroVisual = document.getElementById('heroVisual');
  var raf = 0, lastY = -1;

  function measure() {
    metrics = sections.map(function (section, index) {
      var r = section.getBoundingClientRect();
      return { node: section, top: r.top + window.scrollY, height: Math.max(section.offsetHeight, 1), index: index };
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
      world.style.setProperty('--ps-world-scale', (1 + journey * 1.75).toFixed(3));
      world.style.setProperty('--ps-world-rotation', (journey * 520).toFixed(2) + 'deg');
      world.style.setProperty('--ps-world-opacity', (0.13 - journey * 0.045).toFixed(3));
      world.style.setProperty('--ps-glitch-intensity', (0.35 + journey * 0.65).toFixed(3));
      world.style.setProperty('--ps-glitch-shift', (Math.sin(y * .035) * (1 + journey * 5)).toFixed(2) + 'px');
    }

    var closest = 0, closestDistance = Infinity;
    metrics.forEach(function (m, i) {
      var center = m.top + m.height * .5;
      var delta = (center - (y + vh * .5)) / Math.max(vh * .92, 1);
      var signed = Math.max(-1.35, Math.min(1.35, delta));
      var distance = Math.min(1, Math.abs(signed));
      var focus = 1 - distance;
      if (Math.abs(delta) < closestDistance) {
        closestDistance = Math.abs(delta);
        closest = i;
      }

      // The page behaves like a camera travelling through a sequence of spatial panels.
      // A section approaches the lens, fills the frame, then recedes behind the camera.
      var globalZoom = 1 + journey * .62;
      var scale = globalZoom * (.91 + focus * .12);
      var depth = -210 + focus * 255;
      var tilt = Math.max(-8, Math.min(8, signed * -7.5));
      var yaw = ((i % 2 === 0) ? -1 : 1) * distance * 1.9;
      var lift = signed * -18;
      var blur = window.innerWidth < 700 ? 0 : distance * .55;
      var edge = .08 + focus * .72;
      var shadow = .08 + focus * .25;
      m.node.style.setProperty('--ps-section-tilt', tilt.toFixed(2) + 'deg');
      m.node.style.setProperty('--ps-section-yaw', yaw.toFixed(2) + 'deg');
      m.node.style.setProperty('--ps-section-z', depth.toFixed(1) + 'px');
      m.node.style.setProperty('--ps-section-scale', scale.toFixed(4));
      m.node.style.setProperty('--ps-section-y', lift.toFixed(1) + 'px');
      m.node.style.setProperty('--ps-section-blur', blur.toFixed(2) + 'px');
      m.node.style.setProperty('--ps-edge-opacity', edge.toFixed(3));
      m.node.style.setProperty('--ps-section-shadow', shadow.toFixed(3));
      m.node.style.setProperty('--ps-vignette', (focus * .12).toFixed(3));
      m.node.classList.toggle('ps-in-focus', focus > .72);
    });

    if (heroVisual) {
      var p = Math.max(0, Math.min(1, y / Math.max(vh * 1.05, 1)));
      heroVisual.style.setProperty('--ps-hero-zoom', (1 + p * .48 + journey * .22).toFixed(3));
      heroVisual.style.setProperty('--ps-hero-tilt', (p * -8).toFixed(2) + 'deg');
    }
    if (hud) {
      hud.style.setProperty('--ps-reticle-scale', (1 + journey * .28).toFixed(3));
      hud.style.setProperty('--ps-reticle-rotation', (journey * 220).toFixed(2) + 'deg');
      hud.style.setProperty('--ps-reticle-opacity', (metrics.length ? .22 : 0).toFixed(2));
      hud.setAttribute('data-focus', String(closest + 1).padStart(2, '0'));
    }
  }
  function requestUpdate() {
    if (!raf) raf = window.requestAnimationFrame(function () { update(false); });
  }
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('orientationchange', measure, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(measure);
    ro.observe(document.querySelector('main'));
  }
  measure();
})();
