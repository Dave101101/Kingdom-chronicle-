// Kingdom Chronicle — small progressive enhancements. The site works fully without JavaScript.
(function () {
  'use strict';
  var root = document.documentElement;

  // Theme toggle (remembered per browser when storage is available)
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.querySelectorAll('.theme-toggle').forEach(function (btn) {
    var label = function () { btn.setAttribute('aria-label', currentTheme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); };
    label();
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('kc-theme', next); } catch (e) { /* storage unavailable */ }
      label();
    });
  });

  // Mobile menu
  var toggle = document.querySelector('.nav-toggle');
  var list = document.getElementById('nav-list');
  if (toggle && list) {
    toggle.addEventListener('click', function () {
      var open = list.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && list.classList.contains('open')) { list.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); }
    });
  }

  // Relative times ("3 hours ago") computed in the reader's own clock and language
  var rtf = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }) : null;
  var dtf = window.Intl ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  function relTime() {
    var now = Date.now();
    document.querySelectorAll('time.rel').forEach(function (el) {
      var d = new Date(el.getAttribute('datetime'));
      if (isNaN(d)) return;
      var mins = Math.round((now - d) / 60000);
      if (el.classList.contains('abs')) { el.textContent = d.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' }); return; }
      if (!rtf || mins >= 60 * 24 * 6) { el.textContent = dtf ? dtf.format(d) : el.textContent; return; }
      if (mins < 1) el.textContent = 'just now';
      else if (mins < 60) el.textContent = rtf.format(-mins, 'minute');
      else if (mins < 60 * 24) el.textContent = rtf.format(-Math.round(mins / 60), 'hour');
      else el.textContent = rtf.format(-Math.round(mins / 1440), 'day');
    });
  }
  window.kcRelTime = relTime;
  relTime();
  setInterval(relTime, 60000);
  var today = document.querySelector('[data-today]');
  if (today) today.textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Ticker: speed proportional to length, pausable
  var ticker = document.querySelector('.ticker');
  if (ticker) {
    var lst = ticker.querySelector('.ticker-list');
    if (lst) ticker.style.setProperty('--ticker-duration', Math.max(40, Math.round(lst.scrollWidth / 70)) + 's');
    var pause = ticker.querySelector('.ticker-pause');
    if (pause) pause.addEventListener('click', function () {
      var p = ticker.classList.toggle('paused');
      pause.setAttribute('aria-pressed', String(p));
      pause.setAttribute('aria-label', p ? 'Play headlines' : 'Pause headlines');
      pause.textContent = p ? '▶' : '❚❚';
    });
  }
})();
