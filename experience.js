/* PentraSec — flat-content spherical orbit navigation.
   Wheel/touch input moves the camera around the site; the document itself never
   scrolls vertically. Individual long panels remain internally scrollable. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var body = document.body;
  var intro = document.getElementById('psIntro');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var panels = [];
  var position = 0, target = 0, raf = 0, touchY = null, lastTime = 0;
  var radius = 900, activeIndex = 0;
  var world = document.getElementById('psWorld');

  function dismissIntro() {
    if (!intro || intro.classList.contains('is-exiting')) return;
    if (reduce) {
      intro.remove();
      beginOrbit();
      return;
    }
    intro.classList.add('is-exiting');
    window.setTimeout(function () {
      if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
      beginOrbit();
    }, 920);
  }

  function collectPanels() {
    panels = Array.prototype.slice.call(document.querySelectorAll('main > section'));
    var footer = document.querySelector('footer.footer');
    if (footer) panels.push(footer);
    panels.forEach(function (panel, i) {
      panel.setAttribute('data-ps-orbit-panel', String(i));
      panel.setAttribute('aria-roledescription', 'page section');
    });
    radius = Math.max(650, Math.min(1050, Math.min(window.innerWidth || 1000, window.innerHeight || 800) * 1.18));
  }

  function beginOrbit() {
    collectPanels();
    doc.classList.add('ps-experience', 'ps-orbit-mode');
    body.classList.add('ps-orbit-body');
    position = target = 0;
    if (location.hash) {
      var initialNode = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      var initialPanel = initialNode && initialNode.closest('[data-ps-orbit-panel]');
      if (initialPanel) position = target = Number(initialPanel.getAttribute('data-ps-orbit-panel'));
    }
    render(true);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('click', onAnchor);
    if (world) world.setAttribute('aria-hidden', 'true');
  }

  function clamp(v) { return Math.max(0, Math.min(Math.max(0, panels.length - 1), v)); }
  function panelCanScroll(panel, delta) {
    if (!panel || panel.scrollHeight <= panel.clientHeight + 2) return false;
    return delta > 0
      ? panel.scrollTop + panel.clientHeight < panel.scrollHeight - 2
      : panel.scrollTop > 2;
  }
  function onWheel(e) {
    var panel = e.target && e.target.closest ? e.target.closest('[data-ps-orbit-panel]') : null;
    if (panelCanScroll(panel, e.deltaY)) return;
    e.preventDefault();
    target = clamp(target + e.deltaY / 760);
    requestRender();
  }
  function onTouchStart(e) {
    if (e.touches && e.touches.length === 1) touchY = e.touches[0].clientY;
  }
  function onTouchMove(e) {
    if (touchY === null || !e.touches || e.touches.length !== 1) return;
    var y = e.touches[0].clientY, delta = touchY - y;
    var panel = e.target && e.target.closest ? e.target.closest('[data-ps-orbit-panel]') : null;
    if (panelCanScroll(panel, delta)) { touchY = y; return; }
    e.preventDefault();
    target = clamp(target + delta / 560);
    touchY = y;
    requestRender();
  }
  function onTouchEnd() { touchY = null; }
  function onKey(e) {
    if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '') || e.target.isContentEditable) return;
    var step = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') step = 1;
    if (e.key === 'ArrowUp' || e.key === 'PageUp') step = -1;
    if (e.key === 'Home') { e.preventDefault(); target = 0; requestRender(); return; }
    if (e.key === 'End') { e.preventDefault(); target = panels.length - 1; requestRender(); return; }
    if (step) { e.preventDefault(); target = clamp(target + step); requestRender(); }
  }
  function onAnchor(e) {
    var link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    var id = link.getAttribute('href').slice(1);
    if (!id) return;
    var node = document.getElementById(id);
    var panel = node && node.closest('[data-ps-orbit-panel]');
    if (!panel) return;
    e.preventDefault();
    var index = Number(panel.getAttribute('data-ps-orbit-panel'));
    target = clamp(index);
    panel.scrollTop = 0;
    requestRender();
    history.replaceState(null, '', '#' + id);
  }
  function onResize() {
    radius = Math.max(650, Math.min(1050, Math.min(window.innerWidth || 1000, window.innerHeight || 800) * 1.18));
    requestRender();
  }
  function requestRender() {
    if (!raf) raf = window.requestAnimationFrame(render);
  }
  function render(force) {
    raf = 0;
    var now = performance.now();
    var dt = lastTime ? Math.min(40, now - lastTime) : 16;
    lastTime = now;
    var diff = target - position;
    position += diff * (reduce ? 1 : Math.min(.24, .012 + dt * .0009));
    if (Math.abs(diff) < .001) position = target;
    var center = Math.round(position);
    if (center !== activeIndex) activeIndex = center;

    panels.forEach(function (panel, i) {
      var delta = i - position;
      var angle = delta * 1.12; // orbital arc, radians
      var x = Math.sin(angle) * radius;
      var z = (Math.cos(angle) - 1) * radius;
      var scale = Math.max(.68, 1 - Math.abs(delta) * .17);
      var opacity = Math.max(0, 1 - Math.abs(delta) * .92);
      panel.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,' + z.toFixed(1) + 'px) rotateY(' + (angle * 180 / Math.PI).toFixed(2) + 'deg) scale(' + scale.toFixed(4) + ')';
      panel.style.opacity = opacity.toFixed(3);
      panel.style.visibility = Math.abs(delta) > 1.35 ? 'hidden' : 'visible';
      panel.style.pointerEvents = Math.abs(delta) < .48 ? 'auto' : 'none';
      panel.style.zIndex = String(1000 - Math.round(Math.abs(delta) * 100));
      panel.setAttribute('aria-hidden', Math.abs(delta) > .55 ? 'true' : 'false');
      panel.classList.toggle('ps-orbit-active', Math.abs(delta) < .5);
      if (Math.abs(delta) < .5) {
        panel.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
      }
    });
    doc.style.setProperty('--ps-orbit-progress', (panels.length > 1 ? position / (panels.length - 1) : 0).toFixed(4));
    doc.style.setProperty('--ps-orbit-angle', (position * 64).toFixed(2) + 'deg');
    if (world) world.style.opacity = '0';
    if (Math.abs(target - position) > .001) requestRender();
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
    beginOrbit();
  }
})();
