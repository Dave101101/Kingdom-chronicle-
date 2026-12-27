// Bible reader, Biblical Prophecy and Biblical Events: data loading and page generation.
import { readFile, readdir, mkdir, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { esc, ICON } from './templates.mjs';

export async function prepareStudy(ROOT) {
  const booksRaw = JSON.parse(await readFile(path.join(ROOT, 'i18n/books.json'), 'utf8')).books;
  const LANGS = ['en', 'fr', 'de', 'es', 'pt'];
  const books = booksRaw.map(([code, group, canons, en, fr, de, es, pt, aliases]) => ({ code, group, canons, names: { en, fr, de, es, pt }, aliases: aliases.split(',').filter(Boolean) }));
  const byCode = new Map(books.map((b) => [b.code, b]));

  const cfg = JSON.parse(await readFile(path.join(ROOT, 'config/bibles.json'), 'utf8')).translations;
  const translations = [];
  for (const c of cfg) {
    const idx = path.join(ROOT, 'bible', c.key, 'index.json');
    if (!existsSync(idx)) continue;
    const m = JSON.parse(await readFile(idx, 'utf8'));
    translations.push({ key: c.key, lang: c.lang, abbr: m.abbr, name: m.name, licence: m.licence, source: m.source, default: !!c.default, books: m.books });
  }
  const defaultTranslation = (lang) => (translations.find((t) => t.lang === lang && t.default) || translations.find((t) => t.lang === lang) || translations[0] || {}).key;

  const chapterCache = new Map();
  async function bookData(tkey, code) {
    const k = `${tkey}/${code}`;
    if (!chapterCache.has(k)) {
      const f = path.join(ROOT, 'bible', tkey, `${code}.json`);
      chapterCache.set(k, existsSync(f) ? JSON.parse(await readFile(f, 'utf8')) : null);
    }
    return chapterCache.get(k);
  }

  const content = {};
  for (const kind of ['prophecy', 'events']) {
    content[kind] = {};
    for (const lang of LANGS) {
      const f = path.join(ROOT, 'content', `${kind}.${lang}.json`);
      content[kind][lang] = existsSync(f) ? JSON.parse(await readFile(f, 'utf8')) : null;
    }
  }
  const en = (kind) => content[kind].en?.topics || [];

  return {
    books, byCode, translations, defaultTranslation, bookData, content,
    prophecyCount: en('prophecy').length,
    eventsCount: en('events').length,
    booksPublic: {
      books: books.map((b) => ({ c: b.code, g: b.group, k: b.canons, n: b.names, a: b.aliases })),
      translations: translations.map(({ books: bk, ...t }) => ({ ...t, books: bk.map((b) => b.b), verses: Object.fromEntries(bk.map((b) => [b.b, b.v])) })),
    },
    async copyBibleData(DIST) {
      for (const t of translations) {
        await mkdir(path.join(DIST, 'bible-data', t.key), { recursive: true });
        await cp(path.join(ROOT, 'bible', t.key), path.join(DIST, 'bible-data', t.key), { recursive: true });
      }
    },
  };
}

// "REV.6.1-8" | "DAN.7" | "MAT.24.1-31" | "PSA.23" | "GEN.1-2" (chapter range)
export function parseRef(ref) {
  const m = /^([1-4A-Z][A-Z0-9]{2})\.(\d+)(?:-(\d+))?(?:\.(\d+)(?:-(\d+))?)?$/.exec(ref);
  if (!m) return null;
  const [, book, c1, c2, v1, v2] = m;
  return { book, c: +c1, c2: c2 ? +c2 : null, v1: v1 ? +v1 : null, v2: v2 ? +v2 : v1 ? +v1 : null };
}

export function formatRef(L, study, ref) {
  const r = parseRef(ref);
  if (!r) return ref;
  const b = study.byCode.get(r.book);
  const name = b ? b.names[L.code] || b.names.en : r.book;
  const sep = L.code === 'de' ? ',' : ':';
  if (r.c2) return `${name} ${r.c}–${r.c2}`;
  if (!r.v1) return `${name} ${r.c}`;
  return `${name} ${r.c}${sep}${r.v1}${r.v2 && r.v2 !== r.v1 ? `–${r.v2}` : ''}`;
}

async function passageText(study, tkey, ref, max = 3) {
  const r = parseRef(ref);
  if (!r || !r.v1 || r.c2) return null;
  const data = await study.bookData(tkey, r.book);
  const ch = data?.[r.c - 1];
  if (!ch) return null;
  const verses = [];
  for (let v = r.v1; v <= r.v2 && verses.length < max; v++) if (ch[v - 1]) verses.push([v, ch[v - 1]]);
  if (!verses.length) return null;
  return { verses, truncated: r.v2 - r.v1 + 1 > verses.length };
}

const fixSpacing = (s, lang) => (lang === 'fr' ? s : s.replace(/\s+([,.;:!?])/g, '$1'));

export async function buildStudyPages({ L, T, site, study, page, common }) {
  const t = L.t;
  const u = L.url;
  const tkey = study.defaultTranslation(L.code);
  const tr = study.translations.find((x) => x.key === tkey);
  const bibleLink = (ref) => `${u('/bible/')}?ref=${encodeURIComponent(ref)}`;
  const refLink = (ref) => `<a class="ref" href="${bibleLink(ref)}">${esc(formatRef(L, study, ref))}</a>`;

  async function passagesBlock(passages, heading) {
    if (!passages?.length) return '';
    const items = [];
    for (const p of passages) {
      const q = await passageText(study, tkey, p.ref);
      items.push(`<li class="passage">
  <p class="passage-ref">${refLink(p.ref)}${p.note ? ` <span class="passage-note">— ${esc(p.note)}</span>` : ''}</p>
  ${q ? `<blockquote class="scripture" lang="${esc(tr.lang)}">${q.verses.map(([v, s]) => `<sup>${v}</sup>${esc(fixSpacing(s, tr.lang))}`).join(' ')}${q.truncated ? ` <a class="more-verses" href="${bibleLink(p.ref)}">…</a>` : ''}<cite>${esc(tr.abbr)}</cite></blockquote>` : ''}
</li>`);
    }
    return `<section class="study-block"><h2>${esc(heading)}</h2><ul class="passages">${items.join('')}</ul></section>`;
  }
  const paras = (arr) => (arr || []).map((p) => `<p>${esc(p)}</p>`).join('');
  const block = (h, arr) => (arr?.length ? `<section class="study-block"><h2>${esc(h)}</h2>${paras(arr)}</section>` : '');
  const allRefs = (list) => [...new Set(list.flatMap((x) => x.passages?.map((p) => p.ref) || []))];

  // ------------------------------------------------------------------ BIBLE READER
  {
    const ordered = [...study.translations].sort((a, b) => (a.lang === L.code ? -1 : 0) - (b.lang === L.code ? -1 : 0));
    const groups = ['ot', 'nt', 'dc'].map((g) => ({ g, books: study.books.filter((b) => b.group === g) }));
    const clientStrings = {};
    for (const k of ['prev', 'next', 'searching', 'loading', 'results', 'results_more', 'no_results', 'copy', 'copied', 'share', 'reading_mode', 'exit_reading', 'licence', 'error', 'canon_missing', 'verse_of_day', 'random', 'chapter', 'read_chapter', 'select_verse', 'canon_note_c', 'canon_note_o', 'ot', 'nt', 'dc']) clientStrings[k] = L.raw(`bible.${k}`);
    clientStrings.lang = L.code;
    clientStrings.intl = L.meta.intl;
    clientStrings.defaultTranslation = tkey;
    const body = `${T.pageHead({ eyebrow: esc(t('bible.eyebrow')), title: t('bible.title'), blurb: esc(t('bible.blurb')) })}
<div class="wrap bible-wrap">
  <div class="bible-app" id="bible-app" data-reading-theme="auto">
    <div class="bible-toolbar" role="toolbar" aria-label="${esc(t('bible.title'))}">
      <div class="bt-row">
        <label class="bt-field">${esc(t('bible.translation'))}<select id="b-translation">${ordered.map((x) => `<option value="${x.key}"${x.key === tkey ? ' selected' : ''}>${esc(x.abbr)} — ${esc(x.name)} (${x.lang.toUpperCase()})</option>`).join('')}</select></label>
        <label class="bt-field">${esc(t('bible.canon'))}<select id="b-canon"><option value="P">${esc(t('bible.canon_p'))}</option><option value="C">${esc(t('bible.canon_c'))}</option><option value="O">${esc(t('bible.canon_o'))}</option></select></label>
        <label class="bt-field">${esc(t('bible.book'))}<select id="b-book">${groups.map(({ g, books }) => `<optgroup label="${esc(t(`bible.${g}`))}" data-group="${g}">${books.map((b) => `<option value="${b.code}" data-canons="${b.canons}">${esc(b.names[L.code])}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="bt-field bt-chapter">${esc(t('bible.chapter'))}<select id="b-chapter"><option>1</option></select></label>
      </div>
      <div class="bt-row bt-actions">
        <button class="btn btn-sm" type="button" id="b-prev" aria-label="${esc(t('bible.prev'))}">‹ <span class="lbl">${esc(t('bible.prev'))}</span></button>
        <button class="btn btn-sm" type="button" id="b-next" aria-label="${esc(t('bible.next'))}"><span class="lbl">${esc(t('bible.next'))}</span> ›</button>
        <span class="bt-spacer"></span>
        <button class="btn btn-sm" type="button" id="b-votd">${esc(t('bible.verse_of_day'))}</button>
        <button class="btn btn-sm" type="button" id="b-random">${esc(t('bible.random'))}</button>
        <span class="bt-group" role="group" aria-label="${esc(t('bible.theme'))}">
          <button class="icon-btn" type="button" id="b-font-down" aria-label="${esc(t('bible.font_smaller'))}">A−</button>
          <button class="icon-btn" type="button" id="b-font-up" aria-label="${esc(t('bible.font_larger'))}">A+</button>
          <select id="b-theme" aria-label="${esc(t('bible.theme'))}"><option value="auto">${esc(t('bible.theme'))}</option><option value="paper">${esc(t('bible.theme_paper'))}</option><option value="sepia">${esc(t('bible.theme_sepia'))}</option><option value="night">${esc(t('bible.theme_night'))}</option></select>
        </span>
        <button class="btn btn-sm" type="button" id="b-reading" aria-pressed="false">${esc(t('bible.reading_mode'))}</button>
      </div>
      <form class="bible-search" id="b-search-form" role="search">
        <label class="sr-only" for="b-search">${esc(t('bible.search'))}</label>
        <div class="search-box">${ICON.search}<input id="b-search" type="search" placeholder="${esc(t('bible.search_ph'))}" autocomplete="off"></div>
        <button class="btn btn-primary" type="submit">${esc(t('bible.go'))}</button>
      </form>
      <p class="fine bt-hint">${esc(t('bible.search_hint'))}</p>
      <p class="fine canon-note" id="b-canon-note" hidden></p>
    </div>
    <div class="votd" id="b-votd-box" hidden></div>
    <div class="bible-results" id="b-results" hidden aria-live="polite"></div>
    <article class="bible-text" id="b-text" aria-live="polite">
      <noscript><p>${esc(t('bible.noscript'))}</p></noscript>
    </article>
    <div class="verse-bar" id="b-verse-bar" hidden role="toolbar">
      <span id="b-verse-ref"></span>
      <button class="btn btn-sm" type="button" id="b-copy">${esc(t('bible.copy'))}</button>
      <button class="btn btn-sm" type="button" id="b-wa">WhatsApp</button>
      <button class="btn btn-sm btn-primary" type="button" id="b-share">${esc(t('bible.share'))}</button>
    </div>
    <nav class="chapter-nav" aria-label="${esc(t('bible.chapters'))}"><button class="btn" type="button" id="b-prev2">‹ ${esc(t('bible.prev'))}</button><button class="btn" type="button" id="b-next2">${esc(t('bible.next'))} ›</button></nav>
    <p class="fine bible-licence" id="b-licence"></p>
  </div>
  <section class="band bible-index" aria-labelledby="h-books">
    <h2 class="section-title" id="h-books">${esc(t('bible.testaments'))}</h2>
    <div class="grid grid-3 testament-grid">
      ${groups.map(({ g, books }) => `<div><h3 class="region-name">${esc(t(`bible.${g}`))}</h3><p class="fine">${esc(t('bible.books_n', { n: books.length }))}${g === 'dc' ? ` — ${esc(t('bible.canon_c'))} / ${esc(t('bible.canon_o'))}` : ''}</p><ul class="book-list">${books.map((b) => `<li><a href="${u('/bible/')}?ref=${b.code}.1" data-book="${b.code}">${esc(b.names[L.code])}</a></li>`).join('')}</ul></div>`).join('')}
    </div>
    <p class="fine">${esc(t('bible.canon_note_c'))} ${esc(t('bible.canon_note_o'))}</p>
  </section>
</div>
<script id="kc-bible-i18n" type="application/json">${JSON.stringify(clientStrings).replace(/</g, '\\u003c')}</script>
<script src="/assets/bible.js?v=${site.assetVersion}" defer></script>`;
    await page('/bible/', T.layout({ ...common, path: '/bible/', title: t('bible.title'), description: t('bible.desc'), body, bodyClass: 'bible-page' }));
  }

  // ------------------------------------------------------------------ PROPHECY & EVENTS
  for (const kind of ['prophecy', 'events']) {
    const base = kind === 'prophecy' ? '/prophecy/' : '/bible-events/';
    const data = study.content[kind][L.code] || study.content[kind].en;
    if (!data) continue;
    const topics = data.topics;
    const bySlug = new Map(topics.map((x) => [x.slug, x]));
    const key = kind === 'prophecy' ? 'prophecy' : 'events';

    // Index page
    let indexBody;
    if (kind === 'prophecy') {
      const pairs = (arr) => `<dl class="views">${arr.map(([h, d]) => `<div><dt>${esc(h)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>`;
      indexBody = `${T.pageHead({ eyebrow: esc(t('prophecy.eyebrow')), title: t('prophecy.title'), blurb: esc(t('prophecy.blurb')) })}
<div class="wrap study">
  <div class="prose study-intro">${L.raw('prophecy.intro').map((p) => `<p>${esc(p)}</p>`).join('')}</div>
  <section class="band">${T.sectionHead(t('prophecy.topics_h'), null)}<ol class="topic-grid">${topics.map((x, i) => `<li><a href="${u(base + x.slug + '/')}"><span class="topic-num">${String(i + 1).padStart(2, '0')}</span><span class="topic-title">${esc(x.title)}</span><span class="topic-sum">${esc(x.summary)}</span></a></li>`).join('')}</ol></section>
  <section class="band grid grid-2 views-grid"><div>${T.sectionHead(t('prophecy.views_h'), null)}${pairs(L.raw('prophecy.views'))}</div><div>${T.sectionHead(t('prophecy.mill_h'), null)}${pairs(L.raw('prophecy.mill'))}</div></section>
  <p class="study-disclaimer">${esc(t('prophecy.disclaimer'))}</p>
</div>`;
    } else {
      const part = (test) => topics.filter((x) => x.testament === test);
      indexBody = `${T.pageHead({ eyebrow: esc(t('events.eyebrow')), title: t('events.title'), blurb: esc(t('events.blurb')) })}
<div class="wrap study">
  <div class="prose study-intro"><p>${esc(t('events.intro'))}</p></div>
  ${['ot', 'nt'].map((test) => `<section class="band">${T.sectionHead(t(`events.${test}`), null)}<ol class="topic-grid">${part(test).map((x) => `<li><a href="${u(base + x.slug + '/')}"><span class="topic-num">${esc(x.era || '')}</span><span class="topic-title">${esc(x.title)}</span><span class="topic-sum">${esc(x.summary)}</span></a></li>`).join('')}</ol></section>`).join('')}
  <p class="study-disclaimer">${esc(t('events.note'))}</p>
</div>`;
    }
    await page(base, T.layout({ ...common, path: base, title: t(`${key}.title`), description: t(`${key}.desc`), body: indexBody, bodyClass: 'study-page' }));

    // Topic pages
    for (let i = 0; i < topics.length; i++) {
      const x = topics[i];
      const prev = topics[i - 1], next = topics[i + 1];
      const related = (x.related || []).map((s) => bySlug.get(s)).filter(Boolean);
      const refs = allRefs([x]);
      let main;
      if (kind === 'prophecy') {
        main = `${block(t('prophecy.explanation'), x.explanation)}
${block(t('prophecy.context'), x.context)}
${await passagesBlock(x.passages, t('prophecy.passages'))}
${x.events?.length ? `<section class="study-block"><h2>${esc(t('prophecy.events'))}</h2><ul class="bullets">${x.events.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></section>` : ''}
${x.interpretations?.length ? `<section class="study-block"><h2>${esc(t('prophecy.interpretations'))}</h2><dl class="views">${x.interpretations.map(([h, d]) => `<div><dt>${esc(h)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></section>` : ''}
<p class="study-disclaimer">${esc(t('prophecy.disclaimer'))}</p>`;
      } else {
        main = `${block(t('events.background'), x.background)}
${block(t('events.explanation'), x.explanation)}
${await passagesBlock(x.passages, t('events.passages'))}
${x.people?.length ? `<section class="study-block"><h2>${esc(t('events.people'))}</h2><dl class="views people">${x.people.map(([n, d]) => `<div><dt>${esc(n)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></section>` : ''}
${block(t('events.significance'), x.significance)}
${x.history?.length ? `<section class="study-block history-note"><h2>${esc(t('events.history'))}</h2>${paras(x.history)}</section>` : ''}
<p class="study-disclaimer">${esc(t('events.note'))}</p>`;
      }
      const body = `<article class="wrap study-article">
  <header class="story-head">
    <p class="kicker"><a class="k-cat" href="${u(base)}">${esc(t(`${key}.title`))}</a>${x.era ? `<span class="k-place">${esc(x.era)}</span>` : ''}</p>
    <h1 class="story-title">${esc(x.title)}</h1>
    <p class="story-dek">${esc(x.summary)}</p>
  </header>
  <div class="story-grid">
    <div class="story-main prose-study">${main}${T.shareBar(`${base}${x.slug}/`, x.title)}</div>
    <aside class="story-rail">
      <h2 class="rail-title">${esc(t('prophecy.references'))}</h2>
      <ul class="ref-list">${refs.map((r) => `<li>${refLink(r)}</li>`).join('')}</ul>
      ${related.length ? `<h2 class="rail-title">${esc(t(`${key}.related`))}</h2><ul class="plain rel-topics">${related.map((r) => `<li><a href="${u(base + r.slug + '/')}">${esc(r.title)}</a></li>`).join('')}</ul>` : ''}
      <p><a class="btn" href="${u(base)}">${esc(t(`${key}.back`))}</a></p>
    </aside>
  </div>
  <nav class="topic-nav" aria-label="${esc(t(`${key}.title`))}">${prev ? `<a class="tn-prev" href="${u(base + prev.slug + '/')}"><span>‹</span> ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="tn-next" href="${u(base + next.slug + '/')}">${esc(next.title)} <span>›</span></a>` : ''}</nav>
</article>`;
      await page(`${base}${x.slug}/`, T.layout({ ...common, path: `${base}${x.slug}/`, title: x.title, description: x.summary, body, type: 'article', bodyClass: 'study-page',
        jsonLd: { '@context': 'https://schema.org', '@type': 'Article', headline: x.title, description: x.summary, inLanguage: L.code, isPartOf: { '@type': 'CreativeWorkSeries', name: t(`${key}.title`) }, publisher: { '@type': 'Organization', name: site.name } } }));
    }
  }
}
