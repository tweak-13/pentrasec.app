/* PentraSec — intelligence interface concept (demonstration data only). */
(function () {
  'use strict';
  var data = window.PENTRASEC_DATA;
  var main = document.getElementById('appMain');
  var viewLabel = document.getElementById('appView');
  var app = document.getElementById('app');
  if (!data || !main || !app) return;

  var VIEWS = { overview: 'Overview', assets: 'Assets', api: 'API inventory', findings: 'Findings', remediation: 'Remediation' };
  var state = { view: 'overview', assetFilter: 'All', finding: data.findings[0].id };

  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function count(arr, fn) { return arr.filter(fn).length; }
  function slug(s) { return s.toLowerCase().replace(/[^a-z]+/g, '-'); }

  function pill(text, cls) { return h('span', { class: 'pill ' + (cls || ''), text: text }); }
  function statusPill(s) {
    var map = { 'Flagged': 'pill--flag', 'In review': 'pill--review', 'Mapped': 'pill--mute', 'Reviewed': 'pill--mute', 'Untested': 'pill--review' };
    return pill(s, map[s] || '');
  }
  function validationPill(v) {
    return pill(v, v === 'Validated' ? 'pill--ok' : v === 'False positive' ? 'pill--fp' : 'pill--review');
  }
  function sevDot(sev) { return h('i', { class: 'sev-dot sev--' + sev.toLowerCase(), 'aria-hidden': 'true' }); }

  var real = data.findings.filter(function (f) { return f.validation !== 'False positive'; });

  /* ---------- overview ---------- */
  function overview() {
    var a = data.assets;
    var mapped = count(a, function (x) { return x.status === 'Mapped'; });
    var review = count(a, function (x) { return x.status === 'In review'; });
    var flagged = count(a, function (x) { return x.status === 'Flagged'; });
    var validated = count(data.findings, function (f) { return f.validation === 'Validated'; });
    var inValidation = count(data.findings, function (f) { return f.validation === 'In validation'; });
    var falsePositives = count(data.findings, function (f) { return f.validation === 'False positive'; });
    var fixed = count(real, function (f) { return f.remediation === 'Fixed'; });
    var sevs = ['Critical', 'High', 'Medium', 'Low'];
    var sevCounts = sevs.map(function (s) { return count(real, function (f) { return f.severity === s; }); });
    var steps = ['Open', 'In progress', 'Retest', 'Fixed'];
    var rc = steps.map(function (s) { return count(real, function (f) { return f.remediation === s; }); });
    var pct = real.length ? Math.round(rc[3] / real.length * 100) : 0;

    var heading = h('div', { class: 'overview-head' }, [
      h('div', {}, [
        h('span', { class: 'label', text: 'SECURITY POSTURE / SAMPLE ENVIRONMENT' }),
        h('h3', { class: 'overview-title', text: 'Environment overview' }),
        h('p', { class: 'overview-subtitle', text: 'A consolidated view of discovered exposure, validated risk and remediation progress.' })
      ]),
      h('div', { class: 'overview-environment' }, [
        h('span', { class: 'overview-env-dot' }),
        h('span', { class: 'label', text: 'SAMPLE TARGET' }),
        h('b', { text: 'example.test' })
      ])
    ]);

    var kpis = h('div', { class: 'kpis' }, [
      kpi(a.length, 'Assets discovered'),
      kpi(data.endpoints.length, 'Endpoints inventoried'),
      kpi(validated, 'Findings validated'),
      kpi(fixed, 'Findings remediated')
    ]);

    var R = 50, CIRC = 2 * Math.PI * R;
    var segs = [['Mapped', mapped, 'rgba(255,255,255,.62)'], ['In review', review, 'rgba(255,255,255,.25)'], ['Flagged', flagged, '#B51226']];
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 132 132'); svg.setAttribute('class', 'donut'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Assets by status: ' + segs.map(function (s) { return s[1] + ' ' + s[0]; }).join(', '));
    function circ(stroke, cls) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 66); c.setAttribute('cy', 66); c.setAttribute('r', R); c.setAttribute('stroke', stroke); if (cls) c.setAttribute('class', cls); return c; }
    svg.appendChild(circ('', 'donut__bg'));
    var offset = 0, arcs = [];
    segs.forEach(function (s) {
      var len = s[1] / a.length * CIRC;
      var c = circ(s[2]);
      c.setAttribute('transform', 'rotate(-90 66 66)');
      c.setAttribute('stroke-dasharray', '0 ' + CIRC);
      c.setAttribute('stroke-dashoffset', -offset);
      c.setAttribute('stroke-linecap', 'round');
      svg.appendChild(c); arcs.push([c, Math.max(len - 2, 0)]);
      offset += len;
    });
    var t1 = document.createElementNS(NS, 'text'); t1.setAttribute('x', 66); t1.setAttribute('y', 70); t1.textContent = a.length;
    var t2 = document.createElementNS(NS, 'text'); t2.setAttribute('x', 66); t2.setAttribute('y', 84); t2.setAttribute('class', 'sub'); t2.textContent = 'ASSETS';
    svg.appendChild(t1); svg.appendChild(t2);
    requestAnimationFrame(function () { requestAnimationFrame(function () { arcs.forEach(function (x) { x[0].setAttribute('stroke-dasharray', x[1] + ' ' + CIRC); }); }); });

    var surface = h('div', { class: 'card card--surface' }, [
      cardHead('Attack surface overview', 'assets'),
      h('div', { class: 'surface-visual' }, [
        svg,
        h('ul', { class: 'legend' }, segs.map(function (s) {
          return h('li', {}, [h('i', { style: 'background:' + s[2] }), s[0], h('b', { text: String(s[1]) })]);
        }))
      ]),
      h('div', { class: 'surface-callout' }, [
        h('span', { class: 'surface-callout__number', text: String(count(a, function (x) { return x.exposure === 'Forgotten'; })) }),
        h('p', {}, ['Assets discovered outside the sample client’s own inventory.'])
      ])
    ]);

    var max = Math.max.apply(null, sevCounts.concat([1]));
    var bars = h('div', { class: 'bars risk-bars' }, sevs.map(function (s, i) {
      var fill = h('span', { class: 'bar__fill' });
      fill.dataset.w = (sevCounts[i] / max * 100) + '%';
      return h('div', { class: 'bar sev--' + s.toLowerCase() }, [
        h('span', { class: 'risk-label' }, [sevDot(s), s]),
        h('span', { class: 'bar__track' }, [fill]),
        h('b', { text: String(sevCounts[i]) })
      ]);
    }));
    var risk = h('div', { class: 'card card--risk' }, [
      cardHead('Risk classification', 'findings'),
      h('div', { class: 'risk-total' }, [
        h('strong', { text: String(real.length) }),
        h('span', { class: 'label', text: 'CONFIRMED + IN VALIDATION' })
      ]),
      bars,
      h('p', { class: 'view-note', text: 'False positives are excluded from severity totals.' })
    ]);

    var validationSegments = [
      ['Validated', validated, 'var(--acc)'],
      ['In validation', inValidation, 'rgba(255,255,255,.55)'],
      ['False positive', falsePositives, 'rgba(255,255,255,.16)']
    ];
    var validation = h('div', { class: 'card card--validation' }, [
      cardHead('Validation status', 'findings'),
      h('div', { class: 'validation-total' }, [
        h('strong', { text: String(validated) }),
        h('span', {}, ['confirmed by human review'])
      ]),
      h('div', { class: 'seg validation-seg', role: 'img', 'aria-label': validationSegments.map(function (v) { return v[1] + ' ' + v[0]; }).join(', ') },
        validationSegments.map(function (v) { var s = h('span', { style: 'background:' + v[2] }); s.style.flex = String(v[1]); return v[1] ? s : null; })),
      h('ul', { class: 'legend legend--inline' }, validationSegments.map(function (v) {
        return h('li', {}, [h('i', { style: 'background:' + v[2] }), v[0], h('b', { text: String(v[1]) })]);
      })),
      h('p', { class: 'view-note', text: 'Tool output alone is never reported as a confirmed finding.' })
    ]);

    var track = h('div', { class: 'card card--remediation' }, [
      cardHead('Remediation tracking', 'remediation'),
      h('div', { class: 'remediation-headline' }, [
        h('div', {}, [h('strong', { text: pct + '%' }), h('span', { class: 'label', text: 'FIXED' })]),
        h('p', { text: 'of confirmed findings have been remediated in this sample.' })
      ]),
      h('div', { class: 'remediation-progress' }, [h('span', { style: 'width:' + pct + '%' })]),
      h('div', { class: 'remediation-stages' }, steps.map(function (s, i) {
        return h('div', { class: 'remediation-stage' }, [
          h('span', { class: 'remediation-stage__name', text: s }),
          h('b', { text: String(rc[i]) })
        ]);
      }))
    ]);

    return h('div', { class: 'app__main-inner overview-layout' }, [
      heading,
      kpis,
      h('div', { class: 'overview-grid' }, [surface, risk, validation, track])
    ]);
  }
  function kpi(n, label) { return h('div', { class: 'kpi' }, [h('b', { text: String(n) }), h('span', { text: label })]); }
  function cardHead(title, view) {
    return h('div', { class: 'card__head' }, [h('span', { class: 'card__title', text: title }),
      h('button', { class: 'card__link', type: 'button', onclick: function () { setView(view); } }, ['Open'])]);
  }

  /* ---------- assets ---------- */
  function assets() {
    var filters = ['All', 'Flagged', 'In review', 'Forgotten'];
    var wrap = h('div', { style: 'display:grid;gap:14px' });
    var tools = h('div', { class: 'tools', role: 'group', 'aria-label': 'Filter assets' });
    var body = h('tbody');
    function render() {
      body.textContent = '';
      data.assets.filter(function (x) {
        return state.assetFilter === 'All' || x.status === state.assetFilter || x.exposure === state.assetFilter;
      }).forEach(function (x) {
        body.appendChild(h('tr', {}, [
          h('td', { class: 'mono', text: x.host }), h('td', { text: x.type }), h('td', { text: x.tech }),
          h('td', {}, [pill(x.exposure, x.exposure === 'Forgotten' ? 'pill--review' : 'pill--mute')]), h('td', {}, [statusPill(x.status)])
        ]));
      });
      Array.prototype.forEach.call(tools.children, function (b) { var on = b.textContent === state.assetFilter; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on); });
    }
    filters.forEach(function (f) { tools.appendChild(h('button', { class: 'chip', type: 'button', text: f, onclick: function () { state.assetFilter = f; render(); } })); });
    var table = h('table', { class: 'tbl' }, [
      h('caption', { class: 'view-note', style: 'caption-side:bottom;text-align:left;padding:12px 16px', text: 'Demonstration data. Hosts use the reserved .test domain.' }),
      h('thead', {}, [h('tr', {}, ['Asset', 'Type', 'Technology', 'Exposure', 'Status'].map(function (t) { return h('th', { scope: 'col', text: t }); }))]), body]);
    wrap.appendChild(tools); wrap.appendChild(h('div', { class: 'tbl-wrap' }, [table]));
    render();
    return wrap;
  }

  /* ---------- API inventory ---------- */
  function api() {
    var rows = data.endpoints.map(function (e) {
      return h('tr', {}, [
        h('td', {}, [h('span', { class: 'method', text: e.method })]), h('td', { class: 'mono', text: e.path }),
        h('td', {}, [pill(e.auth, e.auth === 'None' ? 'pill--review' : 'pill--mute')]), h('td', {}, [statusPill(e.status)])
      ]);
    });
    return h('div', { style: 'display:grid;gap:14px' }, [
      h('p', { class: 'view-note', text: 'Endpoint inventory for api.example.test. Includes versions that are deprecated or missing from documentation.' }),
      h('div', { class: 'tbl-wrap' }, [h('table', { class: 'tbl' }, [
        h('thead', {}, [h('tr', {}, ['Method', 'Endpoint', 'Authentication', 'Review'].map(function (t) { return h('th', { scope: 'col', text: t }); }))]),
        h('tbody', {}, rows)])])
    ]);
  }

  /* ---------- findings ---------- */
  function findings() {
    var detail = h('div', { class: 'fnd-detail', 'aria-live': 'polite' });
    var list = h('div', { class: 'fnd-list' });
    function item(f) {
      return h('button', { class: 'fnd-item' + (f.id === state.finding ? ' is-active' : ''), type: 'button', 'data-id': f.id, 'aria-pressed': f.id === state.finding,
        onclick: function () { state.finding = f.id; refresh(); } }, [
        h('span', { class: 'fnd-item__top' }, [sevDot(f.severity), f.id + ' · ' + f.severity, validationPill(f.validation)]),
        h('span', { class: 'fnd-item__title', text: f.title })]);
    }
    function section(label, content) { return h('section', {}, [h('h5', { text: label }), content]); }
    function refresh() {
      var f = data.findings.filter(function (x) { return x.id === state.finding; })[0];
      list.textContent = ''; data.findings.forEach(function (x) { list.appendChild(item(x)); });
      detail.textContent = '';
      [h('div', { class: 'fnd-meta' }, [h('span', { class: 'sev--' + f.severity.toLowerCase() }, [sevDot(f.severity)]), h('span', { class: 'label', text: f.id + ' · ' + f.severity + ' · ' + f.category }), validationPill(f.validation)]),
        h('h3', { text: f.title }),
        section('Affected', h('p', { class: 'mono', text: f.asset + '  ' + f.where })),
        section('What we found', h('p', { text: f.summary })),
        section('Impact', h('p', { text: f.impact })),
        section('Recommended fix', h('ol', {}, f.fix.map(function (s) { return h('li', { text: s }); }))),
        section('Remediation status', h('p', {}, [pill(f.remediation, f.remediation === 'Fixed' ? 'pill--ok' : 'pill--review')]))
      ].forEach(function (n) { detail.appendChild(n); });
    }
    refresh();
    return h('div', { class: 'fnd' }, [list, detail]);
  }

  /* ---------- remediation ---------- */
  function remediation() {
    var cols = ['Open', 'In progress', 'Retest', 'Fixed'];
    return h('div', { style: 'display:grid;gap:14px' }, [
      h('div', { class: 'kan' }, cols.map(function (c) {
        var items = real.filter(function (f) { return f.remediation === c; });
        return h('div', { class: 'kan__col' }, [
          h('div', { class: 'kan__head' }, [h('span', { text: c }), h('b', { text: String(items.length) })]),
          items.length ? null : h('p', { class: 'kan__empty', text: 'Nothing here.' })
        ].concat(items.map(function (f) {
          return h('button', { class: 'kan__card', type: 'button', 'aria-label': 'Open ' + f.id + ' in findings', onclick: function () { state.finding = f.id; setView('findings'); } }, [
            h('span', {}, [sevDot(f.severity), f.id + ' · ' + f.severity]), h('p', { text: f.title })]);
        })));
      })),
      h('p', { class: 'view-note', text: 'One finding (F-108) was dismissed as a false positive after manual validation and is not tracked here.' })
    ]);
  }

  var RENDER = { overview: overview, assets: assets, api: api, findings: findings, remediation: remediation };

  function setView(v, silent) {
    state.view = v;
    viewLabel.textContent = VIEWS[v];
    Array.prototype.forEach.call(app.querySelectorAll('.side-btn'), function (b) {
      var on = b.getAttribute('data-view') === v;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    main.textContent = '';
    main.appendChild(RENDER[v]());
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      Array.prototype.forEach.call(main.querySelectorAll('.bar__fill'), function (f) { f.style.width = f.dataset.w; });
    }); });
    if (!silent) {
      var top = app.getBoundingClientRect().top;
      if (top < 0) window.scrollTo({ top: window.scrollY + top - 90, behavior: 'smooth' });
    }
  }

  Array.prototype.forEach.call(app.querySelectorAll('.side-btn'), function (b) {
    b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
  });
  setView('overview', true);
})();
