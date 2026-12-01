/* PentraSec — cinematic 3D section transitions. CSS 3D; no WebGL dependency. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var busy = false;
  var overlay = document.createElement('div');
  overlay.className = 'ps-transition';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = '<div class="ps-transition__grid"></div><div class="ps-transition__scan"></div><div class="ps-transition__core"><div class="ps-cube"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="ps-transition__rings"><i></i><i></i><i></i></div></div><div class="ps-transition__readout"><span>PENTRASEC / SYSTEM TRANSFER</span><b>RECONFIGURING SURFACE</b><i></i></div><div class="ps-transition__index">0<span>3</span> / SECURE CHANNEL</div>';
  document.body.appendChild(overlay);

  function transition(target) {
    if (busy || !target) return;
    busy = true;
    overlay.classList.remove('is-out');
    overlay.classList.add('is-active');
    document.documentElement.classList.add('ps-transitioning');
    window.setTimeout(function () {
      var y = target.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: y, behavior: 'auto' });
      overlay.classList.add('is-out');
      window.setTimeout(function () {
        overlay.classList.remove('is-active', 'is-out');
        document.documentElement.classList.remove('ps-transitioning');
        busy = false;
      }, 620);
    }, 520);
  }
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link) return;
    var id = link.getAttribute('href').slice(1);
    var target = document.getElementById(id);
    if (!target || id === 'overview' && window.scrollY < 30) return;
    transition(target);
  }, true);
  window.addEventListener('pageshow', function () {
    overlay.classList.remove('is-active', 'is-out');
    document.documentElement.classList.remove('ps-transitioning');
    busy = false;
  });
})();