// Kingdom Chronicle — small progressive enhancements. The site works fully without JavaScript.
(function () {
  'use strict';
  var root = document.documentElement;

  // Shared page chrome (menu hub, headline ticker, footer columns) from the cached /assets/chrome file.
  var C = window.KC_CHROME;
  if (C) {
    var put = function (key) { var slot = document.querySelector('[data-kc="' + key + '"]'); if (slot && C[key]) slot.outerHTML = C[key]; };
    put('m'); put('t'); put('f'); put('n');
    // "More from <region>" on story pages: newest stories in the region, minus this story and its related ones
    document.querySelectorAll('[data-kc="r"]').forEach(function (ul) {
      var list = (C.r && C.r[ul.getAttribute('data-region')]) || [], skip = ' ' + (ul.getAttribute('data-skip') || '') + ' ';
      ul.innerHTML = list.filter(function (x) { return skip.indexOf(' ' + x[0] + ' ') < 0; }).slice(0, 5).map(function (x) { return x[1]; }).join('');
    });
    var langs = document.querySelector('.mega-langs ul'), own = document.querySelector('.lang-menu ul');
    if (langs && own) langs.innerHTML = own.innerHTML.replace(/ aria-current="true"/g, '');
    if (C.mt) document.querySelectorAll('.mt-tag:not([title])').forEach(function (el) { el.title = C.mt; });
  }

  // Theme toggle (remembered per browser when storage is available)
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.querySelectorAll('.theme-toggle').forEach(function (btn) {
    if (C && C.th && !btn.dataset.labelDark) { btn.dataset.labelDark = C.th[0]; btn.dataset.labelLight = C.th[1]; }
    var label = function () { btn.setAttribute('aria-label', currentTheme() === 'dark' ? (btn.dataset.labelLight || 'Switch to light theme') : (btn.dataset.labelDark || 'Switch to dark theme')); };
    label();
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('kc-theme', next); } catch (e) { /* storage unavailable */ }
      label();
    });
  });

  // Story images that fail to load are removed, leaving the designed placeholder.
  var dropImg = function (img) { if (img && img.tagName === 'IMG' && img.parentNode && img.parentNode.classList.contains('media')) img.remove(); };
  document.addEventListener('error', function (e) { dropImg(e.target); }, true);
  document.querySelectorAll('.media img').forEach(function (img) { if (img.complete && !img.naturalWidth) dropImg(img); });

  // Progressive web app: offline reading and installation
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () { /* unsupported */ }); });
  }

  // Menu hub (all screen sizes)
  var menuBtn = document.querySelector('.menu-btn');
  var mega = document.getElementById('mega');
  if (menuBtn && C && C.mn && !menuBtn.dataset.labelOpen) { menuBtn.dataset.labelOpen = C.mn[0]; menuBtn.dataset.labelClose = C.mn[1]; }
  if (menuBtn && mega) {
    var setMenu = function (open) {
      if (open) {
        mega.hidden = false;
        requestAnimationFrame(function () { requestAnimationFrame(function () { mega.classList.add('open'); }); });
        var first = mega.querySelector('input, a');
        setTimeout(function () { if (first && window.innerWidth > 640) first.focus({ preventScroll: true }); }, 250);
      } else {
        mega.classList.remove('open');
        setTimeout(function () { if (!mega.classList.contains('open')) mega.hidden = true; }, 380);
      }
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? menuBtn.dataset.labelClose : menuBtn.dataset.labelOpen);
      menuBtn.classList.toggle('is-open', open);
      document.body.classList.toggle('mega-open', open);
    };
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    mega.addEventListener('click', function (e) { if (e.target.closest('[data-close-mega]')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); }
    });
    mega.querySelectorAll('.mega-langs a').forEach(function (a) {
      var m = /^\/(fr|de|es|pt)(\/|$)/.exec(a.getAttribute('href'));
      a.setAttribute('data-set-lang', m ? m[1] : 'en');
    });
  }

  // Language choice: remember it when a language link is used.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-set-lang], .lang-menu a[hreflang], .footer-langs a[lang], .mega-langs a[hreflang]');
    if (a) { try { localStorage.setItem('kc-lang', a.getAttribute('data-set-lang') || a.getAttribute('hreflang') || a.getAttribute('lang')); } catch (err) { /* storage unavailable */ } }
  });
  document.querySelectorAll('.lang-menu').forEach(function (d) {
    document.addEventListener('click', function (e) { if (d.open && !d.contains(e.target)) d.open = false; });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { d.open = false; d.querySelector('summary').focus(); } });
  });

  // Relative times ("3 hours ago") in the page's language and the reader's own clock
  var LOCALE = root.lang || undefined;
  var rtf = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' }) : null;
  var dtf = window.Intl ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  var tipFmt = null;
  try { tipFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }); } catch (e) { /* old browser */ }
  function relTime() {
    var now = Date.now();
    document.querySelectorAll('time.rel').forEach(function (el) {
      var d = new Date(el.getAttribute('datetime'));
      if (isNaN(d)) return;
      if (!el.title && tipFmt) el.title = tipFmt.format(d) + ' UTC';
      var mins = Math.round((now - d) / 60000);
      if (el.classList.contains('abs')) { el.textContent = d.toLocaleString(LOCALE, { dateStyle: 'long', timeStyle: 'short' }); return; }
      if (!rtf || mins >= 60 * 24 * 6) { el.textContent = dtf ? dtf.format(d) : el.textContent; return; }
      if (mins < 1) el.textContent = rtf.format(0, 'minute');
      else if (mins < 60) el.textContent = rtf.format(-mins, 'minute');
      else if (mins < 60 * 24) el.textContent = rtf.format(-Math.round(mins / 60), 'hour');
      else el.textContent = rtf.format(-Math.round(mins / 1440), 'day');
    });
  }
  window.kcRelTime = relTime;
  relTime();
  setInterval(relTime, 60000);
  var today = document.querySelector('[data-today]');
  if (today) today.textContent = new Date().toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Share bars: copy link, and the device's own share sheet where available
  document.querySelectorAll('.share-bar').forEach(function (bar) {
    var canon = document.querySelector('link[rel="canonical"]'), h1 = document.querySelector('main h1');
    var url = bar.getAttribute('data-share-url') || (canon ? canon.href : location.href);
    var text = bar.getAttribute('data-share-text') || (h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : document.title);
    if (!bar.firstChild && C && C.sh) {
      bar.innerHTML = '<span class="share-label"></span><button class="share-btn share-copy" type="button"></button><button class="share-btn share-native" type="button" hidden></button>';
      bar.firstChild.textContent = C.sh[0];
      bar.children[1].textContent = C.sh[1]; bar.children[1].setAttribute('data-copied', C.sh[2]);
      bar.children[2].textContent = C.sh[3];
    }
    var copy = bar.querySelector('.share-copy'), native = bar.querySelector('.share-native');
    if (!bar.querySelector('a.share-btn')) {
      var e = encodeURIComponent, links = [
        ['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + e(text + ' ' + url)],
        ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + e(url)],
        ['x', 'X', 'https://twitter.com/intent/tweet?text=' + e(text) + '&url=' + e(url)],
        ['telegram', 'Telegram', 'https://t.me/share/url?url=' + e(url) + '&text=' + e(text)],
        ['email', (C && C.email) || 'Email', 'mailto:?subject=' + e(text) + '&body=' + e(text + '\n\n' + url)]];
      links.forEach(function (l) {
        var a = document.createElement('a');
        a.className = 'share-btn share-' + l[0]; a.href = l[2]; a.textContent = l[1];
        if (l[0] !== 'email') { a.target = '_blank'; a.rel = 'noopener'; }
        bar.insertBefore(a, copy);
      });
    }
    if (copy) copy.addEventListener('click', function () {
      var label = copy.textContent;
      var done = function () { copy.textContent = copy.getAttribute('data-copied'); setTimeout(function () { copy.textContent = label; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { window.prompt('', url); });
      else window.prompt('', url);
    });
    if (native && navigator.share) {
      native.hidden = false;
      native.addEventListener('click', function () { navigator.share({ title: text, text: text, url: url }).catch(function () { /* cancelled */ }); });
    }
  });

  // Scroll reveal for page sections
  if ('IntersectionObserver' in window && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var targets = document.querySelectorAll('main .band, main .grid > *, main .river > li, main .topic-grid > li, main .study-block, main .day');
    if (targets.length) {
      root.classList.add('js-reveal');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
      Array.prototype.forEach.call(targets, function (t, i) {
        t.classList.add('reveal');
        if (t.getBoundingClientRect().top < window.innerHeight) t.classList.add('in');
        else { t.style.transitionDelay = (i % 4) * 70 + 'ms'; io.observe(t); }
      });
    }
  }

  // Ticker: speed proportional to length, pausable
  var ticker = document.querySelector('.ticker');
  if (ticker) {
    var lst = ticker.querySelector('.ticker-list');
    if (lst) ticker.style.setProperty('--ticker-duration', Math.max(40, Math.round(lst.scrollWidth / 70)) + 's');
    var pause = ticker.querySelector('.ticker-pause');
    if (pause) pause.addEventListener('click', function () {
      var p = ticker.classList.toggle('paused');
      pause.setAttribute('aria-pressed', String(p));
      pause.setAttribute('aria-label', p ? pause.dataset.labelPlay : pause.dataset.labelPause);
      pause.textContent = p ? '▶' : '❚❚';
    });
  }
})();

// ---------------------------------------------------------------- Verse of the day
// Curated, well-known passages. The verse of the day is chosen by date; the random verse from the same list.
window.KC_VERSES = ['GEN.1.1', 'GEN.1.27', 'GEN.12.2-3', 'EXO.14.14', 'EXO.20.2-3', 'NUM.6.24-26', 'DEU.6.4-5', 'DEU.31.6', 'JOS.1.9', 'RUT.1.16', '1SA.16.7',
  '2CH.7.14', 'NEH.8.10', 'JOB.19.25', 'PSA.1.1-3', 'PSA.16.11', 'PSA.18.2', 'PSA.19.1', 'PSA.23.1-3', 'PSA.27.1', 'PSA.34.8', 'PSA.37.4', 'PSA.46.1', 'PSA.46.10',
  'PSA.51.10', 'PSA.62.1-2', 'PSA.90.12', 'PSA.91.1-2', 'PSA.100.4-5', 'PSA.103.2-4', 'PSA.118.24', 'PSA.119.105', 'PSA.121.1-2', 'PSA.139.13-14', 'PSA.145.18',
  'PRO.3.5-6', 'PRO.4.23', 'PRO.16.3', 'PRO.18.10', 'ECC.3.1', 'ISA.9.6', 'ISA.26.3', 'ISA.40.8', 'ISA.40.31', 'ISA.41.10', 'ISA.43.2', 'ISA.53.5', 'ISA.55.8-9',
  'JER.29.11', 'JER.31.3', 'LAM.3.22-23', 'EZE.36.26', 'MIC.6.8', 'HAB.3.17-18', 'ZEP.3.17', 'MAT.5.3-9', 'MAT.5.14-16', 'MAT.6.33', 'MAT.6.34', 'MAT.7.7',
  'MAT.11.28-30', 'MAT.22.37-39', 'MAT.28.19-20', 'MAR.10.45', 'MAR.12.30', 'LUK.1.37', 'LUK.6.31', 'LUK.19.10', 'JOH.1.1', 'JOH.1.14', 'JOH.3.16', 'JOH.8.12',
  'JOH.10.10', 'JOH.11.25', 'JOH.13.34-35', 'JOH.14.6', 'JOH.14.27', 'JOH.15.5', 'JOH.16.33', 'ACT.1.8', 'ACT.2.42', 'ROM.5.8', 'ROM.8.28', 'ROM.8.38-39',
  'ROM.10.9', 'ROM.12.2', 'ROM.12.12', 'ROM.15.13', '1CO.10.13', '1CO.13.4-7', '1CO.13.13', '1CO.16.14', '2CO.4.16-18', '2CO.5.17', '2CO.12.9', 'GAL.2.20',
  'GAL.5.22-23', 'GAL.6.9', 'EPH.2.8-10', 'EPH.3.20', 'EPH.4.32', 'EPH.6.10-11', 'PHI.1.6', 'PHI.4.4-7', 'PHI.4.13', 'PHI.4.19', 'COL.3.12-14', 'COL.3.23',
  '1TH.5.16-18', '2TI.1.7', '2TI.3.16-17', 'HEB.4.12', 'HEB.11.1', 'HEB.12.1-2', 'HEB.13.8', 'JAM.1.5', 'JAM.1.17', '1PE.5.6-7', '1JO.1.9', '1JO.4.7-8',
  '1JO.4.18', 'REV.3.20', 'REV.21.4'];
window.KC_VOTD = function (date) {
  var d = date || new Date();
  var start = Date.UTC(d.getFullYear(), 0, 0);
  var day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 864e5);
  var list = window.KC_VERSES;
  return list[(day + d.getFullYear() * 7) % list.length];
};
(function () {
  var box = document.querySelector('[data-votd]');
  if (!box || !window.fetch) return;
  var ref = window.KC_VOTD();
  var m = /^(\w{3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(ref);
  var tkey = box.getAttribute('data-translation');
  var lang = document.documentElement.lang || 'en';
  Promise.all([
    fetch('/data/bible-books.json').then(function (r) { return r.json(); }),
    fetch('/bible-data/' + tkey + '/' + m[1] + '.json').then(function (r) { return r.json(); }),
  ]).then(function (res) {
    var meta = res[0], chapter = res[1][+m[2] - 1] || [];
    var book = meta.books.filter(function (b) { return b.c === m[1]; })[0];
    var tr = meta.translations.filter(function (t) { return t.key === tkey; })[0];
    var v1 = +m[3], v2 = +(m[4] || m[3]), text = [];
    for (var v = v1; v <= v2; v++) if (chapter[v - 1]) text.push(chapter[v - 1]);
    if (!text.length) return;
    var label = (book.n[lang] || book.n.en) + ' ' + m[2] + (lang === 'de' ? ',' : ':') + v1 + (v2 !== v1 ? '–' + v2 : '');
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    box.innerHTML = '<p class="votd-label">' + esc(box.getAttribute('data-label')) + '</p><blockquote class="votd-text">' + esc(text.join(' ').replace(/\s+([,.;:!?])/g, lang === 'fr' ? ' $1' : '$1')) +
      '</blockquote><p class="votd-ref"><a href="' + esc(box.getAttribute('data-bible-url')) + '?ref=' + ref + '">' + esc(label) + '</a> <span class="muted">' + esc(tr ? tr.abbr : '') + '</span></p>';
    box.hidden = false;
  }).catch(function () { /* leave hidden */ });
})();
