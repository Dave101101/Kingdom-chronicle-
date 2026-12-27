// Kingdom Chronicle Bible reader: public-domain translations stored as static JSON (one file per book).
(function () {
  'use strict';
  var app = document.getElementById('bible-app');
  if (!app || !window.fetch) return;
  var I = {};
  try { I = JSON.parse(document.getElementById('kc-bible-i18n').textContent); } catch (e) { /* defaults */ }
  var LANG = I.lang || 'en';
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    tr: $('b-translation'), canon: $('b-canon'), book: $('b-book'), chapter: $('b-chapter'), prev: $('b-prev'), next: $('b-next'),
    prev2: $('b-prev2'), next2: $('b-next2'), votd: $('b-votd'), random: $('b-random'), fontDown: $('b-font-down'), fontUp: $('b-font-up'),
    theme: $('b-theme'), reading: $('b-reading'), form: $('b-search-form'), q: $('b-search'), text: $('b-text'), results: $('b-results'),
    bar: $('b-verse-bar'), barRef: $('b-verse-ref'), copy: $('b-copy'), share: $('b-share'), licence: $('b-licence'), canonNote: $('b-canon-note'), votdBox: $('b-votd-box'),
  };
  var pr = window.Intl && Intl.PluralRules ? new Intl.PluralRules(I.intl) : null;
  function str(k, vars) {
    var v = I[k];
    if (v && typeof v === 'object') v = v[pr ? pr.select(vars && vars.n || 0) : 'other'] || v.other;
    v = String(v == null ? k : v);
    if (vars) Object.keys(vars).forEach(function (key) { v = v.split('{' + key + '}').join(vars[key]); });
    return v;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`´]/g, ''); }
  function store(k, v) { try { localStorage.setItem('kc-bible-' + k, v); } catch (e) { /* ignore */ } }
  function load(k) { try { return localStorage.getItem('kc-bible-' + k); } catch (e) { return null; } }
  var tidy = function (s, lang) { return lang === 'fr' ? s : s.replace(/\s+([,.;:!?])/g, '$1'); };

  var META = null, BOOKS = {}, TR = {}, cache = {};
  var state = { t: I.defaultTranslation, b: 'GEN', c: 1, hl: null, canon: 'P', sel: [] };

  // ---------------------------------------------------------------- data
  function bookName(code) { var b = BOOKS[code]; return b ? (b.n[LANG] || b.n.en) : code; }
  function sep() { return LANG === 'de' ? ',' : ':'; }
  function refLabel(b, c, v1, v2) { return bookName(b) + ' ' + c + (v1 ? sep() + v1 + (v2 && v2 !== v1 ? '–' + v2 : '') : ''); }
  function getBook(t, b) {
    var k = t + '/' + b;
    if (!cache[k]) cache[k] = fetch('/bible-data/' + t + '/' + b + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[k];
  }
  function inCanon(b) { return BOOKS[b] && BOOKS[b].k.indexOf(state.canon) >= 0; }
  function available(b) { return TR[state.t] && TR[state.t].books.indexOf(b) >= 0; }
  function sequence() { return META.books.filter(function (b) { return inCanon(b.c) && available(b.c); }).map(function (b) { return b.c; }); }
  function chapters(b) { var v = TR[state.t].verses[b]; return v ? v.length : 0; }

  // ---------------------------------------------------------------- controls
  function fillBooks() {
    Array.prototype.forEach.call(el.book.querySelectorAll('option'), function (o) {
      var b = o.value, show = inCanon(b);
      o.hidden = !show;
      o.disabled = !show || !available(b);
    });
    Array.prototype.forEach.call(el.book.querySelectorAll('optgroup'), function (g) {
      g.hidden = !Array.prototype.some.call(g.querySelectorAll('option'), function (o) { return !o.hidden; });
    });
    var missing = state.canon !== 'P' && META.books.some(function (b) { return b.g === 'dc' && inCanon(b.c) && !available(b.c); });
    var note = state.canon === 'C' ? str('canon_note_c') : state.canon === 'O' ? str('canon_note_o') : '';
    if (missing) {
      var with_ = META.translations.filter(function (t) { return t.books.indexOf('TOB') >= 0; }).map(function (t) { return t.name + ' (' + t.abbr + ')'; }).join(', ');
      note += ' ' + str('canon_missing', { list: with_ });
    }
    el.canonNote.textContent = note;
    el.canonNote.hidden = !note;
  }
  function fillChapters() {
    var n = chapters(state.b), html = '';
    for (var i = 1; i <= n; i++) html += '<option value="' + i + '"' + (i === state.c ? ' selected' : '') + '>' + i + '</option>';
    el.chapter.innerHTML = html;
  }
  function syncControls() {
    el.tr.value = state.t; el.canon.value = state.canon; el.book.value = state.b;
    fillBooks(); fillChapters();
    var seq = sequence(), i = seq.indexOf(state.b);
    var hasPrev = state.c > 1 || i > 0, hasNext = state.c < chapters(state.b) || (i >= 0 && i < seq.length - 1);
    [el.prev, el.prev2].forEach(function (b) { b.disabled = !hasPrev; });
    [el.next, el.next2].forEach(function (b) { b.disabled = !hasNext; });
    var t = TR[state.t];
    el.licence.textContent = t ? str('licence', { name: t.name + ' (' + t.abbr + ')', licence: t.licence ? t.licence.charAt(0).toUpperCase() + t.licence.slice(1) : '' }) : '';
  }

  // ---------------------------------------------------------------- reading
  function render() {
    syncControls();
    el.results.hidden = true;
    clearSelection();
    el.text.setAttribute('aria-busy', 'true');
    var t = state.t, b = state.b, c = state.c;
    return getBook(t, b).then(function (data) {
      var ch = data[c - 1] || [];
      var lang = TR[t].lang;
      var html = '<header class="bt-head"><p class="kicker"><span class="k-cat">' + esc(TR[t].abbr) + '</span><span class="k-place">' + esc(str(BOOKS[b].g)) + '</span></p><h2 class="bt-title">' + esc(bookName(b)) + ' <span class="bt-ch">' + c + '</span></h2></header><div class="verses" lang="' + esc(lang) + '">';
      ch.forEach(function (v, i) {
        if (!v) return;
        var n = i + 1, on = state.hl && n >= state.hl[0] && n <= state.hl[1];
        html += '<span class="verse' + (on ? ' hl' : '') + '" id="v' + n + '" data-v="' + n + '" tabindex="0" role="button" aria-pressed="false"><sup class="vn">' + n + '</sup>' + esc(tidy(v, lang)) + ' </span>';
      });
      html += '</div>';
      el.text.innerHTML = html;
      el.text.removeAttribute('aria-busy');
      document.title = refLabel(b, c) + ' (' + TR[t].abbr + ') | Kingdom Chronicle';
      if (state.hl) {
        var target = document.getElementById('v' + state.hl[0]);
        if (target) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }).catch(function () { el.text.innerHTML = '<p class="muted">' + esc(str('error')) + '</p>'; });
  }
  function go(b, c, hl, push) {
    if (!available(b)) {
      // Switch to a translation in the same language that has the book, else the first one that has it.
      var cur = TR[state.t];
      var alt = META.translations.filter(function (t) { return t.books.indexOf(b) >= 0; });
      var pick = alt.filter(function (t) { return t.lang === cur.lang; })[0] || alt[0];
      if (!pick) return;
      state.t = pick.key;
    }
    if (!inCanon(b)) state.canon = BOOKS[b].k.indexOf('C') >= 0 ? 'C' : 'O';
    state.b = b;
    state.c = Math.max(1, Math.min(c || 1, chapters(b)));
    state.hl = hl || null;
    if (push !== false) writeUrl();
    store('t', state.t); store('canon', state.canon);
    return render();
  }
  function step(dir) {
    var seq = sequence(), i = seq.indexOf(state.b);
    if (dir > 0) {
      if (state.c < chapters(state.b)) return go(state.b, state.c + 1);
      if (i < seq.length - 1) return go(seq[i + 1], 1);
    } else {
      if (state.c > 1) return go(state.b, state.c - 1);
      if (i > 0) return go(seq[i - 1], chapters(seq[i - 1]));
    }
  }
  function refString() { return state.b + '.' + state.c + (state.hl ? '.' + state.hl[0] + (state.hl[1] !== state.hl[0] ? '-' + state.hl[1] : '') : ''); }
  function writeUrl() {
    var p = new URLSearchParams();
    p.set('t', state.t);
    p.set('ref', refString());
    history.replaceState(null, '', location.pathname + '?' + p.toString());
  }

  // ---------------------------------------------------------------- verse selection, copy, share
  function clearSelection() { state.sel = []; el.bar.hidden = true; }
  function selectedText() {
    var nodes = state.sel.map(function (n) { return document.getElementById('v' + n); }).filter(Boolean);
    return nodes.map(function (n) { return n.textContent.replace(/^\d+/, '').trim(); }).join(' ');
  }
  function selectionRef() {
    var s = state.sel.slice().sort(function (a, b) { return a - b; });
    return { label: refLabel(state.b, state.c, s[0], s[s.length - 1]), code: state.b + '.' + state.c + '.' + s[0] + (s.length > 1 ? '-' + s[s.length - 1] : '') };
  }
  function toggleVerse(n, extend) {
    var i = state.sel.indexOf(n);
    if (extend && state.sel.length) {
      var lo = Math.min.apply(null, state.sel.concat(n)), hi = Math.max.apply(null, state.sel.concat(n));
      state.sel = []; for (var v = lo; v <= hi; v++) state.sel.push(v);
    } else if (i >= 0) state.sel.splice(i, 1);
    else state.sel.push(n);
    Array.prototype.forEach.call(el.text.querySelectorAll('.verse'), function (node) {
      var on = state.sel.indexOf(+node.dataset.v) >= 0;
      node.classList.toggle('sel', on);
      node.setAttribute('aria-pressed', String(on));
    });
    if (!state.sel.length) { el.bar.hidden = true; return; }
    el.barRef.textContent = selectionRef().label + ' · ' + TR[state.t].abbr;
    el.bar.hidden = false;
  }
  el.text.addEventListener('click', function (e) {
    var v = e.target.closest('.verse');
    if (v) toggleVerse(+v.dataset.v, e.shiftKey);
  });
  el.text.addEventListener('keydown', function (e) {
    var v = e.target.closest && e.target.closest('.verse');
    if (v && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleVerse(+v.dataset.v, e.shiftKey); }
  });
  function shareUrl(code) { return location.origin + location.pathname + '?t=' + state.t + '&ref=' + code; }
  function flash(btn) { var o = btn.textContent; btn.textContent = str('copied'); setTimeout(function () { btn.textContent = o; }, 1500); }
  function copyText(text, btn) {
    var done = function () { flash(btn); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
    }
  }
  el.copy.addEventListener('click', function () {
    var r = selectionRef();
    copyText('“' + selectedText() + '” — ' + r.label + ' (' + TR[state.t].abbr + ')', el.copy);
  });
  var wa = document.getElementById('b-wa');
  if (wa) wa.addEventListener('click', function () {
    var r = selectionRef();
    var text = '“' + selectedText() + '” — ' + r.label + ' (' + TR[state.t].abbr + ')\n' + shareUrl(r.code);
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  });
  el.share.addEventListener('click', function () {
    var r = selectionRef();
    var text = '“' + selectedText() + '” — ' + r.label + ' (' + TR[state.t].abbr + ')';
    var url = shareUrl(r.code);
    if (navigator.share) navigator.share({ title: r.label, text: text, url: url }).catch(function () { /* cancelled */ });
    else copyText(text + '\n' + url, el.share);
  });

  // ---------------------------------------------------------------- reference parsing & search
  var ALIAS = {};
  function buildAliases() {
    META.books.forEach(function (b) {
      var names = [];
      Object.keys(b.n).forEach(function (l) { names.push(b.n[l]); });
      names = names.concat(b.a, [b.c]);
      names.forEach(function (n) { ALIAS[norm(n).replace(/[\s.]+/g, '')] = b.c; });
    });
  }
  function parseReference(q) {
    var m = /^\s*((?:[1-4]\s*)?[^\d:,.]+?)\.?\s*(\d+)(?:\s*[:,.]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/.exec(q);
    if (!m) return null;
    var key = norm(m[1]).replace(/[\s.]+/g, '');
    var code = ALIAS[key];
    if (!code) {
      // Prefix match on any book name ("phili" → Philippians).
      var keys = Object.keys(ALIAS).filter(function (k) { return k.length >= key.length && k.indexOf(key) === 0; });
      if (key.length >= 3 && keys.length) code = ALIAS[keys.sort(function (a, b) { return a.length - b.length; })[0]];
    }
    if (!code) return null;
    var v1 = m[3] ? +m[3] : null;
    return { b: code, c: +m[2], hl: v1 ? [v1, m[4] ? +m[4] : v1] : null };
  }
  var searching = 0;
  function fullText(q) {
    var id = ++searching;
    var words = norm(q).split(/[^\p{L}\p{N}]+/u).filter(function (w) { return w.length > 1; });
    if (!words.length) return;
    el.results.hidden = false;
    el.results.innerHTML = '<p class="muted">' + esc(str('searching')) + '</p>';
    var seq = sequence(), t = state.t, hits = [], LIMIT = 200, done = 0;
    var queue = seq.slice();
    function worker() {
      var b = queue.shift();
      if (!b || id !== searching) return Promise.resolve();
      return getBook(t, b).then(function (data) {
        data.forEach(function (ch, ci) {
          ch.forEach(function (v, vi) {
            if (!v) return;
            var n = norm(v);
            for (var i = 0; i < words.length; i++) if (n.indexOf(words[i]) < 0) return;
            hits.push({ b: b, c: ci + 1, v: vi + 1, text: v, order: seq.indexOf(b) });
          });
        });
        done++;
        if (id === searching) el.results.innerHTML = '<p class="muted">' + esc(str('searching')) + ' ' + Math.round(done / seq.length * 100) + '%</p>';
      }).catch(function () { /* skip book */ }).then(worker);
    }
    Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]).then(function () {
      if (id !== searching) return;
      hits.sort(function (a, b) { return a.order - b.order || a.c - b.c || a.v - b.v; });
      var re = new RegExp('(' + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
      var lang = TR[t].lang;
      var html = '<p class="search-status">' + esc(str('results', { n: hits.length })) + (hits.length > LIMIT ? ' ' + esc(str('results_more', { n: LIMIT })) : '') + '</p>';
      if (!hits.length) html = '<p class="search-status">' + esc(str('no_results')) + '</p>';
      html += '<ol class="bible-hits" lang="' + esc(lang) + '">' + hits.slice(0, LIMIT).map(function (h) {
        var plain = tidy(h.text, lang);
        // Highlight on an accent-insensitive basis when the text has no accents; otherwise plain.
        var body = norm(plain) === plain.toLowerCase() ? esc(plain).replace(re, '<mark>$1</mark>') : esc(plain);
        return '<li><a href="?t=' + t + '&ref=' + h.b + '.' + h.c + '.' + h.v + '" data-go="' + h.b + '.' + h.c + '.' + h.v + '"><strong>' + esc(refLabel(h.b, h.c, h.v)) + '</strong> ' + body + '</a></li>';
      }).join('') + '</ol>';
      el.results.innerHTML = html;
    });
  }
  el.results.addEventListener('click', function (e) {
    var a = e.target.closest('[data-go]');
    if (!a) return;
    e.preventDefault();
    var p = a.dataset.go.split('.');
    go(p[0], +p[1], [+p[2], +p[2]]);
    el.text.scrollIntoView({ behavior: 'smooth' });
  });
  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = el.q.value.trim();
    if (!q) return;
    var r = parseReference(q);
    if (r && BOOKS[r.b]) { go(r.b, r.c, r.hl); return; }
    fullText(q);
  });

  // ---------------------------------------------------------------- verse of the day & random
  function showVerse(ref, label) {
    var m = /^(\w{3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(ref);
    if (!m) return;
    var b = m[1], c = +m[2], v1 = +m[3], v2 = +(m[4] || m[3]);
    var t = available(b) ? state.t : I.defaultTranslation;
    getBook(t, b).then(function (data) {
      var ch = data[c - 1] || [], text = [];
      for (var v = v1; v <= v2; v++) if (ch[v - 1]) text.push(ch[v - 1]);
      el.votdBox.innerHTML = '<p class="votd-label">' + esc(label) + '</p><blockquote class="votd-text" lang="' + esc(TR[t].lang) + '">' + esc(tidy(text.join(' '), TR[t].lang)) + '</blockquote>' +
        '<p class="votd-ref"><strong>' + esc(refLabel(b, c, v1, v2)) + '</strong> <span class="muted">' + esc(TR[t].abbr) + '</span> <button class="btn btn-sm" type="button" data-read="' + ref + '">' + esc(str('read_chapter')) + '</button></p>';
      el.votdBox.hidden = false;
    });
  }
  el.votdBox.addEventListener('click', function (e) {
    var bt = e.target.closest('[data-read]');
    if (!bt) return;
    var m = /^(\w{3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(bt.dataset.read);
    go(m[1], +m[2], [+m[3], +(m[4] || m[3])]);
  });
  el.votd.addEventListener('click', function () { showVerse(window.KC_VOTD ? window.KC_VOTD() : 'JOH.3.16', str('verse_of_day')); });
  el.random.addEventListener('click', function () {
    var list = window.KC_VERSES || ['JOH.3.16'];
    showVerse(list[Math.floor(Math.random() * list.length)], str('random'));
  });

  // ---------------------------------------------------------------- appearance
  var size = +(load('size') || 19);
  function applySize() { app.style.setProperty('--bible-size', size + 'px'); store('size', size); }
  el.fontDown.addEventListener('click', function () { size = Math.max(14, size - 1); applySize(); });
  el.fontUp.addEventListener('click', function () { size = Math.min(30, size + 1); applySize(); });
  el.theme.addEventListener('change', function () { app.setAttribute('data-reading-theme', el.theme.value); store('theme', el.theme.value); });
  function setReading(on) {
    document.body.classList.toggle('reading-mode', on);
    el.reading.setAttribute('aria-pressed', String(on));
    el.reading.textContent = on ? str('exit_reading') : str('reading_mode');
  }
  el.reading.addEventListener('click', function () { setReading(!document.body.classList.contains('reading-mode')); });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if (e.key === 'Escape' && document.body.classList.contains('reading-mode')) setReading(false);
    if (e.key === 'ArrowRight' && !e.altKey && !e.metaKey && !e.ctrlKey) step(1);
    if (e.key === 'ArrowLeft' && !e.altKey && !e.metaKey && !e.ctrlKey) step(-1);
  });

  // ---------------------------------------------------------------- wiring
  el.tr.addEventListener('change', function () { state.t = el.tr.value; if (!available(state.b)) { state.b = sequence()[0]; state.c = 1; } go(state.b, state.c, state.hl); });
  el.canon.addEventListener('change', function () { state.canon = el.canon.value; store('canon', state.canon); if (!inCanon(state.b)) { go('GEN', 1); } else syncControls(); });
  el.book.addEventListener('change', function () { go(el.book.value, 1); });
  el.chapter.addEventListener('change', function () { go(state.b, +el.chapter.value); });
  [el.prev, el.prev2].forEach(function (b) { b.addEventListener('click', function () { step(-1); }); });
  [el.next, el.next2].forEach(function (b) { b.addEventListener('click', function () { step(1); }); });
  document.querySelectorAll('.book-list a[data-book]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); go(a.dataset.book, 1); app.scrollIntoView({ behavior: 'smooth' }); });
  });

  fetch('/data/bible-books.json').then(function (r) { return r.json(); }).then(function (meta) {
    META = meta;
    meta.books.forEach(function (b) { BOOKS[b.c] = b; });
    meta.translations.forEach(function (t) { TR[t.key] = t; });
    buildAliases();
    var p = new URLSearchParams(location.search);
    var savedT = load('t');
    state.t = (p.get('t') && TR[p.get('t')]) ? p.get('t') : (savedT && TR[savedT] && TR[savedT].lang === LANG ? savedT : I.defaultTranslation);
    if (!TR[state.t]) state.t = meta.translations[0].key;
    state.canon = load('canon') || 'P';
    var theme = load('theme'); if (theme) { el.theme.value = theme; app.setAttribute('data-reading-theme', theme); }
    applySize();
    var ref = p.get('ref'), m = ref && /^(\w{3})\.(\d+)(?:\.(\d+)(?:-(\d+))?)?$/.exec(ref);
    var q = p.get('q');
    var last = load('last-' + LANG);
    if (m && BOOKS[m[1]]) go(m[1], +m[2], m[3] ? [+m[3], +(m[4] || m[3])] : null, false);
    else if (last && /^(\w{3})\.(\d+)$/.test(last)) go(last.split('.')[0], +last.split('.')[1], null, false);
    else go('GEN', 1, null, false);
    if (q) { el.q.value = q; el.form.requestSubmit ? el.form.requestSubmit() : fullText(q); }
    setInterval(function () { store('last-' + LANG, state.b + '.' + state.c); }, 3000);
  }).catch(function () { el.text.innerHTML = '<p class="muted">' + esc(str('error')) + '</p>'; });
})();
