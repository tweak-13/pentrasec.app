/* PentraSec — contact form: validation and submission. Configure js/config.js. */
(function () {
  'use strict';
  var form = document.getElementById('contactForm');
  if (!form) return;
  var cfg = window.PENTRASEC_CONFIG || {};
  var status = document.getElementById('formStatus');
  var done = document.getElementById('formDone');
  var btn = document.getElementById('submitBtn');
  var counter = document.getElementById('c-message');
  var msg = document.getElementById('f-message');

  var RULES = {
    name: function (v) { return v.length >= 2 ? '' : 'Enter your full name.'; },
    email: function (v) {
      if (!v) return 'Enter your business email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter a valid email address, for example name@company.com.';
    },
    company: function (v) { return v.length >= 2 ? '' : 'Enter your company name.'; },
    service: function (v) { return v ? '' : 'Choose the service you are interested in.'; },
    message: function (v) {
      if (v.length < 20) return 'Describe the project in at least 20 characters (' + v.length + ' so far).';
      return '';
    }
  };

  function field(name) { return form.elements[name]; }
  function validate(name) {
    var input = field(name), wrap = input.closest('.field');
    var err = RULES[name](input.value.trim());
    wrap.classList.toggle('has-error', !!err);
    document.getElementById('e-' + name).textContent = err;
    if (err) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !err;
  }
  Object.keys(RULES).forEach(function (n) {
    var input = field(n), touched = false;
    input.addEventListener('blur', function () { touched = true; validate(n); });
    input.addEventListener('input', function () { if (touched || input.closest('.field').classList.contains('has-error')) validate(n); });
    input.addEventListener('change', function () { validate(n); });
  });
  msg.addEventListener('input', function () { counter.textContent = msg.value.length + ' / 2000'; });

  function setStatus(text, kind) {
    status.textContent = text;
    status.className = 'form__status' + (kind ? ' is-' + kind : '');
  }
  function setBusy(b) {
    btn.disabled = b; btn.classList.toggle('is-loading', b);
    btn.querySelector('.btn__label').textContent = b ? 'Sending' : 'Initiate Engagement';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    setStatus('', '');
    var firstBad = null;
    Object.keys(RULES).forEach(function (n) { if (!validate(n) && !firstBad) firstBad = field(n); });
    if (firstBad) {
      setStatus('Some fields need attention. Fix the highlighted fields and send again.', 'error');
      firstBad.focus();
      return;
    }
    if (field('website').value) { showDone(); return; }   // honeypot: silently drop bots

    if (!cfg.formEndpoint) {
      setStatus('Your details are valid, but this form is not connected to an email or backend service yet, so nothing was sent. Set formEndpoint in js/config.js to start receiving requests.', 'info');
      return;
    }

    var payload = {
      name: field('name').value.trim(), email: field('email').value.trim(), company: field('company').value.trim(),
      service: field('service').value, message: msg.value.trim(), _subject: cfg.subject || 'New engagement request'
    };
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, cfg.formTimeoutMs || 15000) : null;
    setBusy(true);
    fetch(cfg.formEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      showDone();
    }).catch(function () {
      setStatus('The request could not be sent. Check your connection and try again.', 'error');
    }).then(function () { if (timer) clearTimeout(timer); setBusy(false); });
  });

  function showDone() { form.hidden = true; done.hidden = false; done.focus(); }
  document.getElementById('formReset').addEventListener('click', function () {
    form.reset(); counter.textContent = '0 / 2000'; setStatus('', '');
    Array.prototype.forEach.call(form.querySelectorAll('.has-error'), function (w) { w.classList.remove('has-error'); });
    form.hidden = false; done.hidden = true; field('name').focus();
  });
})();
