// Client-side search over the static archive index.
(function () {
  'use strict';
  var form = document.getElementById('search-form');
  if (!form) return;
  var status = document.getElementById('search-status');
  var out = document.getElementById('search-results');
  var moreBtn = document.getElementById('search-more');
  var f = {
    q: document.getElementById('q'), region: document.getElementById('f-region'), country: document.getElementById('f-country'),
    category: document.getElementById('f-category'), when: document.getElementById('f-when'), from: document.getElementById('f-from'),
    to: document.getElementById('f-to'), sort: document.getElementById('f-sort'),
  };
  var CAT = {};
  Array.prototype.forEach.call(f.category.options, function (o) { if (o.value) CAT[o.value.replace(/^s:/, '')] = o.textContent; });
  var REG = {};
  Array.prototype.forEach.call(f.region.options, function (o) { if (o.value) REG[o.value] = o.textContent; });
  var data = [], page = 1, PER = 30, results = [];
  var I = {};
  try { I = JSON.parse(document.getElementById('kc-search-i18n').textContent); } catch (e) { /* defaults below */ }
  var pr = window.Intl && Intl.PluralRules ? new Intl.PluralRules(I.intl) : null;
  function plural(obj, n) {
    if (!obj || typeof obj === 'string') return String(obj || '').replace('{n}', n);
    var form = pr ? pr.select(n) : (n === 1 ? 'one' : 'other');
    return String(obj[form] || obj.other).replace('{n}', n.toLocaleString(I.intl));
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); }
  function terms(q) { return norm(q).split(/[^\p{L}\p{N}]+/u).filter(function (w) { return w.length > 1; }); }
  function highlight(text, ts) {
    var h = esc(text);
    if (!ts.length) return h;
    var re = new RegExp('(' + ts.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
    return h.replace(re, '<mark>$1</mark>');
  }

  function readParams() {
    var p = new URLSearchParams(location.search);
    Object.keys(f).forEach(function (k) { if (p.has(k)) f[k].value = p.get(k); });
    toggleCustom();
  }
  function writeParams() {
    var p = new URLSearchParams();
    Object.keys(f).forEach(function (k) { if (f[k].value) p.set(k, f[k].value); });
    var qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }
  function toggleCustom() {
    var custom = f.when.value === 'custom';
    document.querySelectorAll('.custom-date').forEach(function (el) { el.hidden = !custom; });
  }

  function run() {
    var ts = terms(f.q.value);
    var now = Date.now();
    var minD = 0, maxD = Infinity;
    if (f.when.value && f.when.value !== 'custom') minD = now - Number(f.when.value) * 864e5;
    if (f.when.value === 'custom') {
      if (f.from.value) minD = new Date(f.from.value + 'T00:00:00').getTime();
      if (f.to.value) maxD = new Date(f.to.value + 'T23:59:59').getTime();
    }
    var cat = f.category.value, sec = null;
    if (cat.indexOf('s:') === 0) { sec = cat.slice(2); cat = ''; }
    results = [];
    for (var i = 0; i < data.length; i++) {
      var a = data[i];
      var t = new Date(a.d).getTime();
      if (t < minD || t > maxD) continue;
      if (f.region.value && a.r !== f.region.value) continue;
      if (f.country.value && a.co !== f.country.value) continue;
      if (cat && (a.cs || [a.c]).indexOf(cat) < 0) continue;
      if (sec && (a.se || []).indexOf(sec) < 0) continue;
      var score = 0;
      if (ts.length) {
        var title = a._t || (a._t = norm(a.t + ' ' + (a.o || ''))), sum = a._s || (a._s = norm(a.s)), meta = a._m || (a._m = norm(a.p + ' ' + a.co + ' ' + (a.cl || '') + ' ' + (CAT[a.c] || '')));
        var all = true;
        for (var j = 0; j < ts.length; j++) {
          var w = ts[j], hit = 0;
          if (title.indexOf(w) >= 0) hit += 5;
          if (sum.indexOf(w) >= 0) hit += 2;
          if (meta.indexOf(w) >= 0) hit += 3;
          if (!hit) { all = false; break; }
          score += hit;
        }
        if (!all) continue;
        if (title.indexOf(norm(f.q.value).trim()) >= 0) score += 6;
      }
      score += Math.max(0, 4 - (now - t) / (864e5 * 3)) + (a.n - 1);
      results.push({ a: a, score: score, t: t });
    }
    var sort = f.sort.value || (ts.length ? '' : 'new');
    results.sort(sort === 'new' ? function (x, y) { return y.t - x.t; } : sort === 'covered' ? function (x, y) { return (y.a.n - x.a.n) || (y.t - x.t); } : function (x, y) { return (y.score - x.score) || (y.t - x.t); });
    page = 1;
    render(ts);
  }

  function itemHtml(a, ts) {
    var place = a.cl || a.co;
    return '<article class="river-item"' + (a.mt ? '' : ' lang="en"') + '><div class="river-time"><time class="rel" datetime="' + esc(a.d) + '">' + esc(new Date(a.d).toLocaleDateString(I.intl)) + '</time></div>' +
      '<div class="river-body"><p class="kicker"><span class="k-cat">' + esc(CAT[a.c] || '') + '</span><span class="k-place">' + esc(place) + '</span></p>' +
      '<h3 class="headline sm"><a href="' + esc(a.u) + '">' + highlight(a.t, ts) + '</a></h3>' + (a.s ? '<p class="dek">' + highlight(a.s, ts) + '</p>' : '') +
      '<p class="byline"><span class="pub">' + esc(a.p) + '</span>' + (a.n > 1 ? '<span class="cov">' + esc(plural(I.sources, a.n - 1)) + '</span>' : '') + (a.mt ? '<span class="mt-tag">' + esc(I.mt) + '</span>' : '') + '</p></div>' +
      (a.m ? '<a class="river-thumb" href="' + esc(a.u) + '" tabindex="-1" aria-hidden="true"><div class="media media-sm"><span class="ph"><span>' + esc(place) + '</span></span><img src="' + esc(a.m) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"></div></a>' : '') +
      '</article>';
  }

  function render(ts) {
    var shown = results.slice(0, page * PER);
    out.innerHTML = shown.map(function (r) { return itemHtml(r.a, ts || terms(f.q.value)); }).join('');
    var n = results.length;
    var filtered = f.q.value || f.region.value || f.country.value || f.category.value || f.when.value;
    status.textContent = n ? plural(filtered ? I.match : I.all, n) : (I.none || 'No stories match.');
    moreBtn.hidden = shown.length >= n;
    if (window.kcRelTime) window.kcRelTime();
  }

  var timer;
  function schedule() { clearTimeout(timer); timer = setTimeout(function () { writeParams(); run(); }, 160); }
  form.addEventListener('submit', function (e) { e.preventDefault(); writeParams(); run(); });
  form.addEventListener('input', schedule);
  form.addEventListener('change', function (e) { if (e.target === f.when) toggleCustom(); schedule(); });
  moreBtn.addEventListener('click', function () { page++; render(); });

  readParams();
  fetch(I.index || '/data/search-en.json').then(function (r) { return r.json(); }).then(function (d) {
    data = d;
    run();
  }).catch(function () { status.textContent = I.error || 'The search archive could not be loaded.'; });
})();
