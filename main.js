/* PentraSec — site behaviour: navigation, menu, reveal, cursor, journey, research. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ---------- page entrance ---------- */
  function ready() { doc.classList.add('is-ready'); }
  if (document.readyState === 'complete') requestAnimationFrame(ready);
  else window.addEventListener('load', function () { requestAnimationFrame(ready); });
  setTimeout(ready, 1800); // never leave the headline hidden

  var year = $('#year'); if (year) year.textContent = new Date().getFullYear();

  /* ---------- scroll progress + nav state ---------- */
  var nav = $('#nav'), bar = $('#scrollProgress'), menu = $('#menu'), burger = $('#burger');
  var lastY = window.scrollY, ticking = false;
  function onScroll() {
    var y = window.scrollY, max = doc.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
    nav.classList.toggle('is-scrolled', y > 24);
    var menuOpen = menu.classList.contains('is-open');
    var goingDown = y > lastY + 4, goingUp = y < lastY - 4;
    if (!menuOpen && !nav.contains(document.activeElement)) {
      if (goingDown && y > 480) nav.classList.add('is-hidden');
      else if (goingUp || y < 480) nav.classList.remove('is-hidden');
    }
    if (goingDown || goingUp) lastY = y;
    ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  nav.addEventListener('focusin', function () { nav.classList.remove('is-hidden'); });
  onScroll();

  /* ---------- active section + sliding indicator ---------- */
  var links = $$('#navList a'), indicator = $('#navIndicator'), activeId = '';
  function place(id) {
    var a = links.filter(function (l) { return l.getAttribute('data-nav-link') === id; })[0];
    links.forEach(function (l) { var on = l === a; l.classList.toggle('is-active', on); if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    if (!a || !a.offsetParent) { indicator.style.opacity = 0; return; }
    var li = a.getBoundingClientRect(), box = a.closest('.nav__links').getBoundingClientRect();
    indicator.style.width = (li.width - 28) + 'px';
    indicator.style.transform = 'translateX(' + (li.left - box.left + 14) + 'px)';
    indicator.style.opacity = 1;
  }
  var spies = $$('[data-spy]');
  if ('IntersectionObserver' in window) {
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      var cur = spies.filter(function (s) { return visible[s.id]; }).pop();
      if (cur) { var id = cur.getAttribute('data-spy'); if (id !== activeId) { activeId = id; place(id); } }
    }, { rootMargin: '-45% 0px -50% 0px' });
    spies.forEach(function (s) { io.observe(s); });
  }
  window.addEventListener('resize', function () { place(activeId); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(activeId || 'overview'); });

  /* ---------- full-screen menu ---------- */
  var lastFocus = null;
  function setMenu(open) {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('is-locked', open);
    $$('.menu__list li', menu).forEach(function (li, i) { li.style.setProperty('--i', i); });
    if (open) { nav.classList.remove('is-hidden'); lastFocus = document.activeElement; setTimeout(function () { var a = $('.menu a', menu); if (a) a.focus(); }, 80); }
    else if (lastFocus) { burger.focus(); }
  }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('is-open')); });
  document.addEventListener('keydown', function (e) {
    if (!menu.classList.contains('is-open')) return;
    if (e.key === 'Escape') { setMenu(false); return; }
    if (e.key === 'Tab') {
      var f = [burger].concat($$('a, button', menu)).filter(function (n) { return n.offsetParent !== null; });
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', function () { if (window.innerWidth >= 960 && menu.classList.contains('is-open')) setMenu(false); });

  /* ---------- in-page anchors (offset + menu close) ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    var wasOpen = menu.classList.contains('is-open');
    if (doc.classList.contains('ps-orbit-mode')) {
      if (wasOpen) setMenu(false);
      if (target.tabIndex < 0 && !/^(A|BUTTON|INPUT)$/.test(target.tagName)) target.setAttribute('tabindex', '-1');
      return; // experience.js performs the smooth axial pinch-zoom between panels.
    }
    e.preventDefault();
    if (wasOpen) { document.body.classList.remove('is-locked'); menu.classList.remove('is-open'); menu.setAttribute('aria-hidden', 'true'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Open menu'); }
    var go = function () {
      var y = target.getBoundingClientRect().top + window.scrollY - (id === 'overview' ? 0 : 0);
      window.scrollTo({ top: id === 'overview' ? 0 : y, behavior: reduce ? 'auto' : 'smooth' });
      if (target.tabIndex < 0 && !/^(A|BUTTON|INPUT)$/.test(target.tagName)) { target.setAttribute('tabindex', '-1'); }
    };
    wasOpen ? setTimeout(go, 60) : go();
  });

  /* ---------- reveal ---------- */
  var reveals = $$('.reveal');
  reveals.forEach(function (el) {
    var p = el.parentElement;
    if (p && /modules|principles|kpis/.test(p.className)) el.style.setProperty('--d', ($$('.reveal', p).indexOf(el) % 3) * 0.08 + 's');
  });
  if ('IntersectionObserver' in window && !reduce) {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    reveals.forEach(function (el) { rio.observe(el); });
  } else { reveals.forEach(function (el) { el.classList.add('is-in'); }); }

  /* ---------- manifesto: words light up with scroll ---------- */
  var mt = $('#manifestoText');
  if (mt) {
    var words = mt.textContent.trim().split(/\s+/);
    mt.setAttribute('aria-label', mt.textContent.trim());
    mt.textContent = '';
    var spans = words.map(function (w, i) {
      var s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true'); s.textContent = w;
      mt.appendChild(s); if (i < words.length - 1) mt.appendChild(document.createTextNode(' ')); return s;
    });
    var lit = function () {
      if (reduce) { spans.forEach(function (s) { s.classList.add('is-lit'); }); return; }
      var r = mt.getBoundingClientRect(), vh = window.innerHeight;
      var p = Math.min(Math.max((vh * 0.85 - r.top) / (r.height + vh * 0.25), 0), 1);
      var n = Math.round(p * spans.length);
      spans.forEach(function (s, i) { s.classList.toggle('is-lit', i < n); });
    };
    window.addEventListener('scroll', lit, { passive: true }); window.addEventListener('resize', lit); lit();
  }

  /* ---------- spotlight on hover ---------- */
  if (fine) {
    $$('[data-spotlight]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- cursor + magnetic buttons ---------- */
  var cur = $('#cursor');
  if (cur && fine && !reduce) {
    var x = 0, y = 0, cx = 0, cy = 0, shown = false;
    window.addEventListener('pointermove', function (e) {
      x = e.clientX; y = e.clientY;
      if (!shown) { shown = true; cx = x; cy = y; cur.classList.add('is-visible'); }
    }, { passive: true });
    document.addEventListener('pointerleave', function () { cur.classList.remove('is-visible'); shown = false; });
    window.addEventListener('pointerdown', function () { cur.classList.add('is-down'); });
    window.addEventListener('pointerup', function () { cur.classList.remove('is-down'); });
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest && e.target.closest('a, button, .module, .principle, select, [role="tab"]');
      cur.classList.toggle('is-active', !!t);
    });
    (function loop() { cx += (x - cx) * 0.2; cy += (y - cy) * 0.2; cur.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)'; requestAnimationFrame(loop); })();

    $$('.btn--primary:not(.btn--block)').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.2).toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* ---------- methodology journey ---------- */
  var journey = $('#journey');
  if (journey) {
    var steps = $$('.step', journey), panels = $$('.panel', journey), cur_i = 0, manual = false;
    var stepsBox = $('.journey__steps', journey);
    function setStep(i) {
      cur_i = i;
      steps.forEach(function (s, k) {
        s.classList.toggle('is-active', k === i); s.classList.toggle('is-done', k < i);
        s.setAttribute('aria-selected', k === i); s.tabIndex = k === i ? 0 : -1;
      });
      panels.forEach(function (p, k) { p.hidden = k !== i; });
      journey.style.setProperty('--p', i / (steps.length - 1));
    }
    function measure() { journey.style.setProperty('--steps-h', stepsBox.offsetHeight + 'px'); }
    steps.forEach(function (s, i) {
      s.addEventListener('click', function () { manual = true; setStep(i); });
      s.addEventListener('mouseenter', function () { if (fine) { manual = true; setStep(i); } });
      s.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % steps.length : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + steps.length - 1) % steps.length : e.key === 'Home' ? 0 : e.key === 'End' ? steps.length - 1 : -1;
        if (n < 0) return; e.preventDefault(); manual = true; setStep(n); steps[n].focus();
      });
    });
    /* scroll-driven progression until the visitor takes over */
    function drive() {
      if (manual) return;
      var r = journey.getBoundingClientRect(), vh = window.innerHeight;
      var p = Math.min(Math.max((vh * 0.75 - r.top) / (vh * 0.6), 0), 1);
      var i = Math.min(steps.length - 1, Math.floor(p * steps.length));
      if (i !== cur_i) setStep(i);
    }
    window.addEventListener('scroll', drive, { passive: true });
    window.addEventListener('resize', measure); measure(); setStep(0);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  }

  /* ---------- research topics ---------- */
  var list = $('#topics'), data = window.PENTRASEC_DATA;
  if (list && data) {
    data.topics.forEach(function (t, i) {
      var li = document.createElement('li'); li.className = 'topic reveal';
      var pid = 'topic-' + i;
      li.innerHTML = '<button class="topic__btn" type="button" aria-expanded="false" aria-controls="' + pid + '">' +
        '<span class="topic__id"></span><span class="topic__title"></span><span class="topic__sum"></span><span class="topic__icon" aria-hidden="true"></span></button>' +
        '<div class="topic__more" id="' + pid + '" role="region"><div><div class="topic__inner"><span class="label">What we examine</span><div><ul></ul>' +
        '<p style="margin-top:20px"><a class="module__link" href="#contact" data-service=""></a></p></div></div></div></div>';
      $('.topic__id', li).textContent = t.id;
      $('.topic__title', li).textContent = t.title;
      $('.topic__sum', li).textContent = t.sum;
      var ul = $('ul', li); t.looks.forEach(function (l) { var x = document.createElement('li'); x.textContent = l; ul.appendChild(x); });
      var a = $('a', li); a.setAttribute('data-service', t.service); a.textContent = 'Discuss this area';
      li.setAttribute('aria-labelledby', ''); li.removeAttribute('aria-labelledby');
      var btn = $('.topic__btn', li);
      $('.topic__more', li).setAttribute('aria-label', t.title + ' details');
      btn.addEventListener('click', function () {
        var open = !li.classList.contains('is-open');
        li.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open);
      });
      list.appendChild(li);
      if (reduce || !('IntersectionObserver' in window)) li.classList.add('is-in');
      else { var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { li.classList.add('is-in'); o.disconnect(); } }, { threshold: 0.05 }); o.observe(li); }
    });
  }

  /* ---------- module / topic links preselect the contact service ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-service]');
    var sel = $('#f-service');
    if (a && sel && a.getAttribute('data-service')) { sel.value = a.getAttribute('data-service'); sel.dispatchEvent(new Event('change')); }
  });
})();
