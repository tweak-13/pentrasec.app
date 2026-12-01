/* PentraSec — cinematic 3D navigation transitions. */
(function () {
  'use strict';

  var busy = false;
  var overlay = document.createElement('div');
  overlay.className = 'ps-transition';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML =
    '<div class="ps-transition__grid"></div>' +
    '<div class="ps-transition__scan"></div>' +
    '<div class="ps-transition__core">' +
      '<div class="ps-cube"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="ps-transition__rings"><i></i><i></i><i></i></div>' +
      '<div class="ps-transition__crosshair"></div>' +
    '</div>' +
    '<div class="ps-transition__readout"><span>PENTRASEC / SYSTEM TRANSFER</span>' +
      '<b>RECONFIGURING SURFACE</b><i></i></div>' +
    '<div class="ps-transition__index">03 / SECURE CHANNEL</div>';
  document.body.appendChild(overlay);

  function closeMenu() {
    var menu = document.getElementById('menu');
    var burger = document.getElementById('burger');
    if (menu) {
      menu.classList.remove('is-open');
      menu.setAttribute('aria-hidden', 'true');
    }
    if (burger) {
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Open menu');
    }
    document.body.classList.remove('is-locked');
  }

  function transition(target, id) {
    if (busy || !target) return;
    busy = true;
    closeMenu();
    overlay.classList.remove('is-out');
    overlay.classList.add('is-active');
    document.documentElement.classList.add('ps-transitioning');

    window.setTimeout(function () {
      var y = target.getBoundingClientRect().top + window.scrollY;
      var oldBehaviour = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, y);
      if (id) history.pushState(null, '', '#' + encodeURIComponent(id));
      document.documentElement.style.scrollBehavior = oldBehaviour;
      if (target.tabIndex < 0 && !/^(A|BUTTON|INPUT)$/.test(target.tagName)) {
        target.setAttribute('tabindex', '-1');
      }
      overlay.classList.add('is-out');
      window.setTimeout(function () {
        overlay.classList.remove('is-active', 'is-out');
        document.documentElement.classList.remove('ps-transitioning');
        busy = false;
      }, 650);
    }, 1050);
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented) return;
    var raw = link.getAttribute('href').slice(1);
    if (!raw) return;
    var id;
    try { id = decodeURIComponent(raw); } catch (_) { id = raw; }
    var target = document.getElementById(id);
    if (!target || (id === 'overview' && window.scrollY < 30)) return;

    // This script owns in-page navigation so the normal smooth-scroll handler
    // cannot move the page underneath the transition overlay.
    event.preventDefault();
    event.stopImmediatePropagation();
    transition(target, id);
  }, true);

  window.addEventListener('pageshow', function () {
    overlay.classList.remove('is-active', 'is-out');
    document.documentElement.classList.remove('ps-transitioning');
    busy = false;
  });
})();
