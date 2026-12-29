// HTML templates for the static site, bound to a locale. Every dynamic value is escaped.
import { CATEGORIES, SECTIONS } from './classify.mjs';
import { REGIONS } from './geo.mjs';
import { slugify } from './text.mjs';
import { LOCALES } from './i18n.mjs';

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Unprefixed paths (the locale prefix is added by L.url).
export const paths = {
  article: (a) => `/article/${a.slug}/`,
  country: (c) => `/country/${slugify(c)}/`,
  category: (c) => `/category/${c}/`,
  section: (s) => `/section/${s}/`,
  region: (r) => (r === 'global' ? '/world/#international' : `/world/${r}/`),
};

export const CROSS = `<svg class="mark" viewBox="0 0 24 32" aria-hidden="true"><path d="M10 0h4v9h8v4h-8v19h-4V13H2V9h8z"/></svg>`;
export const ICON = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true" class="i-sun"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true" class="i-moon"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  rss: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5a14 14 0 0 1 14 14M5 11a8 8 0 0 1 8 8"/><circle cx="6" cy="18" r="1.5"/></svg>',
  globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
};

export function makeTemplates(L, site) {
  const u = L.url;
  const articleUrl = (a) => u(paths.article(a));
  const regionOf = (c) => Object.keys(REGIONS).find((k) => REGIONS[k] === c);
  const countryUrl = (c) => (regionOf(c) ? u(`/world/${regionOf(c)}/`) : u(paths.country(c)));
  const categoryUrl = (c) => u(paths.category(c));
  const sectionUrl = (s) => u(paths.section(s));

  /** Headline/summary in this language: machine translation when available, else the original. */
  const tr = (a) => (L.code !== 'en' && a.tr && a.tr[L.code]) || null;
  const title = (a) => tr(a)?.t || a.title;
  const summary = (a) => (tr(a) ? tr(a).s || '' : a.summary);
  const placeName = (a) => (a.region === 'global' ? L.t('ui.international') : L.country(a.country));

  const time = (iso, cls = '') => `<time class="rel${cls ? ` ${cls}` : ''}" datetime="${esc(String(iso).replace('.000Z', 'Z'))}"${cls === 'abs' || !chromeSrc ? ` title="${esc(L.fmtDateTime(iso))}"` : ''}>${esc(L.fmtDate(iso))}</time>`;

  // ------------------------------------------------------------------ shared chrome
  // The menu hub, the headline ticker and the footer link columns are the same on every page of an
  // edition, so they live in one cached file per edition (/assets/chrome-<lang>-<hash>.js) instead
  // of being repeated in every page. Pages keep the header navigation, language menu and the
  // essential footer links in their own HTML, so they read and navigate fully without JavaScript.
  let chromeSrc = '';
  const mtTitle = () => `${L.t('article.mt_badge')} · ${L.t('article.original_lang', { lang: L.langName('en') })}`;
  // "More from <region>" lists on story pages: the newest stories per region, as [id, html] pairs.
  function chromeScript(ticker, rails = {}) {
    const parts = { m: megaMenu(), t: tickerBar(ticker), f: footerColumns(), n: `<p class="fine">${esc(L.t('site.free_note'))}</p>`, mt: mtTitle(), email: L.t('share.email'), r: rails,
      sh: [L.t('share.title'), L.t('share.copy'), L.t('share.copied'), L.t('share.more')], th: [L.t('nav.theme_dark'), L.t('nav.theme_light')], mn: [L.t('nav.menu_open'), L.t('nav.menu_close')] };
    return `window.KC_CHROME=${JSON.stringify(parts).replace(/</g, '\\u003c')};\n`;
  }
  function setChrome(src) { chromeSrc = src; }

  // ------------------------------------------------------------------ layout
  function layout({ title: pageTitle, description, path, body, image, type = 'website', jsonLd, bodyClass = '', ticker = [], noindex = false, alternates = true, scripts = '' }) {
    // Pages that exist in one edition only (stories from French, German, Spanish or Portuguese outlets)
    // have no translations, so the language links go to each edition's front page.
    // `alternates` may also list the editions a page exists in (a country covered only by one edition's outlets).
    const has = Array.isArray(alternates) ? new Set(alternates) : alternates === 'none' ? new Set([L.code]) : null;
    const langPath = (code) => (has && !has.has(code) ? '/' : path);
    if (alternates === 'none') alternates = false;
    const fullTitle = pageTitle ? `${pageTitle} | ${site.name}` : `${site.name} — ${L.t('site.tagline')}`;
    const canonical = site.url + u(path);
    const ogImage = image || `${site.url}/assets/og-default.png`;
    const desc = description || L.t('site.description');
    const hreflang = alternates ? LOCALES.filter((m) => !has || has.has(m.code)).map((m) => `<link rel="alternate" hreflang="${m.code}" href="${esc(site.url + (m.code === 'en' ? '' : `/${m.code}`) + path)}">`).join('\n') + (!has || has.has('en') ? `\n<link rel="alternate" hreflang="x-default" href="${esc(site.url + path)}">` : '') : '';
    return `<!doctype html>
<html lang="${L.code}" data-lang="${L.code}" data-prefix="${L.prefix}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
${hreflang}
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="${esc(L.meta.intl.replace('-', '_'))}">
<meta property="og:title" content="${esc(pageTitle || site.name)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#fbfaf7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#111214" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="${L.url('/manifest.webmanifest')}">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Kingdom Chronicle">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="${u('/feed.xml')}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400;1,6..72,500&display=swap">
<link rel="stylesheet" href="/assets/styles.css?v=${site.assetVersion}">
<script>(function(){var d=document.documentElement;d.className+=' js';try{var t=localStorage.getItem('kc-theme');if(t==='dark'||t==='light')d.setAttribute('data-theme',t);}catch(e){}})();</script>
<script src="/assets/lang.js?v=${site.assetVersion}"></script>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
${chromeSrc ? `<script src="${chromeSrc}" defer></script>\n` : ''}<script src="/assets/app.js?v=${site.assetVersion}" defer></script>
${scripts}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">${esc(L.t('nav.skip'))}</a>
${header(path, langPath)}
${ticker.length && chromeSrc ? '<div class="ticker-slot" data-kc="t" aria-hidden="true"></div>' : tickerBar(ticker)}
<main id="main" tabindex="-1">
${body}
</main>
${footer()}
</body>
</html>`;
  }

  function langMenu(langPath) {
    const cur = L.meta;
    return `<details class="lang-menu">
  <summary aria-label="${esc(L.t('nav.language'))}: ${esc(cur.name)}"><span class="flag" aria-hidden="true">${cur.flag}</span><span class="lang-name">${esc(cur.name)}</span>${ICON.chevron}</summary>
  <ul role="list">${LOCALES.map((m) => `<li><a href="${esc((m.code === 'en' ? '' : `/${m.code}`) + langPath(m.code))}" hreflang="${m.code}" lang="${m.code}"${m.code === L.code ? ' aria-current="true"' : ''}><span class="flag" aria-hidden="true">${m.flag}</span>${esc(m.name)}</a></li>`).join('')}</ul>
</details>`;
  }

  function megaMenu() {
    const col = (title, links, cls = '') => `<div class="mega-col ${cls}"><h2>${esc(title)}</h2><ul>${links.map(([href, label, extra = '']) => `<li><a href="${href}">${extra}${esc(label)}</a></li>`).join('')}</ul></div>`;
    return `<div class="mega" id="mega" hidden>
  <div class="mega-backdrop" data-close-mega></div>
  <div class="mega-panel" role="dialog" aria-modal="false" aria-label="${esc(L.t('nav.explore'))}">
    <div class="wrap mega-inner">
      <form class="mega-search" action="${u('/search/')}" method="get" role="search">${ICON.search}<input type="search" name="q" placeholder="${esc(L.t('search.placeholder'))}" aria-label="${esc(L.t('nav.search_label'))}"></form>
      <div class="mega-grid">
        ${col(L.t('nav.learn'), [[u('/bible/'), L.t('bible.title'), '<span class="mega-ico" aria-hidden="true">✦</span>'], [u('/prophecy/'), L.t('prophecy.title'), '<span class="mega-ico" aria-hidden="true">✧</span>'], [u('/bible-events/'), L.t('events.title'), '<span class="mega-ico" aria-hidden="true">✶</span>'], [u('/section/history/'), L.sec('history')]], 'mega-learn')}
        ${col(L.t('nav.news'), [[u('/'), L.t('nav.home')], [u('/latest/'), L.t('nav.latest')], [u('/trending/'), L.t('nav.trending')], ...CATEGORIES.map((c) => [categoryUrl(c.slug), L.cat(c.slug)])])}
        ${col(L.t('nav.sections'), [...SECTIONS.map((s) => [sectionUrl(s.slug), L.sec(s.slug)]), [u('/sections/'), L.t('nav.all_sections')], [u('/about/'), L.t('nav.about')], [u('/sources/'), L.t('nav.sources')]])}
        ${col(L.t('nav.world'), [[u('/world/'), L.t('ui.world_title')], ...Object.keys(REGIONS).map((k) => [u(`/world/${k}/`), L.region(k)])])}
        <div class="mega-col mega-langs"><h2>${esc(L.t('nav.language'))}</h2><ul></ul></div>
      </div>
    </div>
  </div>
</div>`;
  }

  function header(path, langPath = () => path) {
    const cur = (href) => {
      const p = u(href);
      const here = u(path);
      return here === p || (href !== '/' && here.startsWith(p)) ? ' aria-current="page"' : '';
    };
    const link = (href, key) => `<a href="${u(href)}"${cur(href)}>${esc(L.t(key))}</a>`;
    return `<header class="masthead">
  <div class="topbar wrap">
    <div class="topbar-left"><span class="today" data-today>${esc(L.fmtDate(site.buildTime))}</span><span class="sep" aria-hidden="true">·</span><span class="updated">${L.t('ui.updated', { time: time(site.dataUpdated) })}</span></div>
    <div class="topbar-right">
      <a class="icon-btn" href="${u('/search/')}" aria-label="${esc(L.t('nav.search_label'))}">${ICON.search}<span class="lbl">${esc(L.t('nav.search'))}</span></a>
      <button class="icon-btn theme-toggle" type="button"${chromeSrc ? '' : ` data-label-dark="${esc(L.t('nav.theme_dark'))}" data-label-light="${esc(L.t('nav.theme_light'))}"`} aria-label="${esc(L.t('nav.theme_dark'))}">${ICON.moon}${ICON.sun}</button>
    </div>
  </div>
  <div class="brand wrap">
    <a class="wordmark" href="${u('/')}" aria-label="${esc(L.t('nav.home_label'))}">${CROSS}<span>Kingdom Chronicle</span></a>
    <p class="tagline">${esc(L.t('site.tagline'))}</p>
  </div>
  <nav class="primary-nav" aria-label="${esc(L.t('nav.sections_label'))}">
    <div class="wrap nav-inner">
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="mega"${chromeSrc ? '' : ` data-label-open="${esc(L.t('nav.menu_open'))}" data-label-close="${esc(L.t('nav.menu_close'))}"`} aria-label="${esc(L.t('nav.menu_open'))}"><span class="burger" aria-hidden="true"><i></i><i></i><i></i></span><span class="menu-lbl">${esc(L.t('nav.menu'))}</span></button>
      <div class="nav-list" id="nav-list">
        ${link('/', 'nav.home')}
        ${link('/world/', 'nav.world')}
        ${link('/category/persecution/', 'nav.persecution')}
        ${link('/category/religious-freedom/', 'nav.religious_freedom')}
        ${link('/category/church-news/', 'nav.church')}
        ${link('/category/missions/', 'nav.missions')}
        ${link('/section/opinion/', 'nav.opinion')}
        ${link('/section/history/', 'nav.history')}
        <span class="nav-sep" aria-hidden="true"></span>
        ${link('/bible/', 'nav.bible')}
        ${link('/prophecy/', 'nav.prophecy')}
        ${link('/bible-events/', 'nav.events')}
        ${link('/sections/', 'nav.all_sections')}
      </div>
      ${langMenu(langPath)}
    </div>
    <div class="wrap quick-nav" aria-label="${esc(L.t('nav.quick'))}">
      <a href="${u('/bible/')}"${cur('/bible/')}><span aria-hidden="true">✦</span>${esc(L.t('nav.bible'))}</a>
      <a href="${u('/prophecy/')}"${cur('/prophecy/')}>${esc(L.t('nav.prophecy'))}</a>
      <a href="${u('/bible-events/')}"${cur('/bible-events/')}>${esc(L.t('nav.events'))}</a>
      <a href="${u('/latest/')}"${cur('/latest/')}>${esc(L.t('nav.latest'))}</a>
      <a href="${u('/category/persecution/')}"${cur('/category/persecution/')}>${esc(L.t('nav.persecution'))}</a>
      <a href="${u('/world/')}"${cur('/world/')}>${esc(L.t('nav.world'))}</a>
    </div>
    ${chromeSrc ? '<div class="mega" id="mega" hidden data-kc="m"></div>' : megaMenu()}
    <div class="wrap region-nav" aria-label="${esc(L.t('nav.regions_label'))}">
      ${Object.keys(REGIONS).map((k) => `<a href="${u(`/world/${k}/`)}"${cur(`/world/${k}/`)}>${esc(L.region(k))}</a>`).join('')}
    </div>
  </nav>
</header>`;
  }

  function tickerBar(items) {
    if (!items.length) return '';
    const now = Date.now();
    const breaking = items.some((a) => !a.undated && now - new Date(a.date) < 6 * 36e5);
    const li = items.map((a) => `<li><a href="${articleUrl(a)}"><span class="t-place">${esc(a.region === 'global' ? L.t('ui.world_place') : L.country(a.country))}</span>${esc(title(a))}</a></li>`).join('');
    return `<div class="ticker" role="region" aria-label="${esc(L.t(breaking ? 'ui.breaking_news' : 'ui.latest_headlines'))}">
  <div class="wrap ticker-inner">
    <span class="ticker-label${breaking ? ' is-live' : ''}">${esc(L.t(breaking ? 'ui.breaking' : 'ui.latest'))}</span>
    <div class="ticker-track"><ul class="ticker-list">${li}</ul><ul class="ticker-list" aria-hidden="true">${li.replace(/<a /g, '<a tabindex="-1" ')}</ul></div>
    <button class="ticker-pause" type="button" aria-pressed="false" aria-label="${esc(L.t('ui.pause'))}" data-label-pause="${esc(L.t('ui.pause'))}" data-label-play="${esc(L.t('ui.play'))}">❚❚</button>
  </div>
</div>`;
  }

  function footerColumns() {
    return `<div><h2>${esc(L.t('nav.world'))}</h2><ul>${Object.keys(REGIONS).map((k) => `<li><a href="${u(`/world/${k}/`)}">${esc(L.region(k))}</a></li>`).join('')}</ul></div>
    <div><h2>${esc(L.t('nav.coverage'))}</h2><ul>${CATEGORIES.map((c) => `<li><a href="${categoryUrl(c.slug)}">${esc(L.cat(c.slug))}</a></li>`).join('')}</ul></div>
    <div><h2>${esc(L.t('nav.sections'))}</h2><ul>${SECTIONS.map((s) => `<li><a href="${sectionUrl(s.slug)}">${esc(L.sec(s.slug))}</a></li>`).join('')}<li><a href="${u('/trending/')}">${esc(L.t('nav.trending'))}</a></li><li><a href="${u('/latest/')}">${esc(L.t('nav.latest'))}</a></li></ul></div>`;
  }

  function footer() {
    return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a class="wordmark small" href="${u('/')}">${CROSS}<span>Kingdom Chronicle</span></a>
      <p>${esc(L.t('site.tagline'))}</p>
      ${chromeSrc ? '<p class="fine" data-kc="n"></p>' : `<p class="fine">${esc(L.t('site.free_note'))}</p>`}
    </div>
    ${chromeSrc ? '<div hidden data-kc="f"></div>' : footerColumns()}
    <div><h2>${esc(L.t('nav.learn'))}</h2><ul><li><a href="${u('/bible/')}">${esc(L.t('bible.title'))}</a></li><li><a href="${u('/prophecy/')}">${esc(L.t('prophecy.title'))}</a></li><li><a href="${u('/bible-events/')}">${esc(L.t('events.title'))}</a></li><li><a href="${u('/about/')}">${esc(L.t('nav.about'))}</a></li><li><a href="${u('/sources/')}">${esc(L.t('nav.sources'))}</a></li><li><a href="${u('/feed.xml')}">${ICON.rss} ${esc(L.t('nav.rss'))}</a></li><li><a href="${esc(site.repo)}/issues/new?title=Correction%3A%20">${esc(L.t('nav.correction'))}</a></li></ul></div>
  </div>
  <div class="wrap footer-base">
    <p>${esc(L.t('site.rights', { year: new Date(site.buildTime).getUTCFullYear() }))}</p>
    <p class="footer-langs">${LOCALES.map((m) => `<a href="${m.code === 'en' ? '/' : `/${m.code}/`}" lang="${m.code}">${m.flag} ${esc(m.name)}</a>`).join('')}</p>
  </div>
</footer>`;
  }

  // ------------------------------------------------------------------ components
  function media(a, { size = 'md', eager = false } = {}) {
    const ph = `<span class="ph ph-${esc(a.category)}" aria-hidden="true"><span>${esc(a.region === 'global' ? L.t('ui.world_place') : L.country(a.country))}</span></span>`;
    if (!a.image) return `<div class="media media-${size} no-img">${ph}</div>`;
    return `<div class="media media-${size}">${ph}<img src="${esc(a.image)}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer"></div>`;
  }

  function kicker(a, { withCategory = true } = {}) {
    return `<p class="kicker">${withCategory ? `<a class="k-cat" href="${categoryUrl(a.category)}">${esc(L.cat(a.category))}</a>` : ''}<a class="k-place" href="${a.region === 'global' ? u('/world/#international') : countryUrl(a.country)}">${esc(placeName(a))}</a></p>`;
  }

  function byline(a) {
    const more = (a.alsoReportedBy || []).length;
    const mt = tr(a) ? `<span class="mt-tag"${chromeSrc ? '' : ` title="${esc(mtTitle())}"`}>${esc(L.t('article.mt_badge'))}</span>` : '';
    return `<p class="byline"><span class="pub">${esc(a.publisher)}</span>${a.undated ? `<span title="${esc(L.t('ui.no_date'))}">${esc(L.t('ui.found', { date: L.fmtDate(a.date) }))}</span>` : time(a.date)}${more ? `<span class="cov" title="${esc(L.t('ui.reported_by', { n: more + 1 }))}">${esc(L.t('ui.sources_more', { n: more }))}</span>` : ''}${mt}</p>`;
  }

  function card(a, { variant = 'std', summary: withSummary = true, image = true, eager = false } = {}) {
    const s = summary(a);
    const lang = tr(a) ? L.code : a.lang || 'en';
    return `<article class="card card-${variant}"${lang === L.code ? '' : ` lang="${lang}"`}>
  ${image ? `<a class="card-media" href="${articleUrl(a)}" tabindex="-1" aria-hidden="true">${media(a, { size: variant === 'lead' ? 'lg' : 'md', eager })}</a>` : ''}
  <div class="card-body">
    ${kicker(a)}
    <h3 class="headline"><a href="${articleUrl(a)}">${esc(title(a))}</a></h3>
    ${withSummary && s ? `<p class="dek">${esc(s)}</p>` : ''}
    ${byline(a)}
  </div>
</article>`;
  }

  function listItem(a, { n, showImage = false } = {}) {
    return `<li class="li-story">${n ? `<span class="num">${n}</span>` : ''}<div class="li-body">${kicker(a, { withCategory: !n })}<h3 class="headline sm"><a href="${articleUrl(a)}">${esc(title(a))}</a></h3>${byline(a)}</div>${showImage && a.image ? `<a class="li-thumb" href="${articleUrl(a)}" tabindex="-1" aria-hidden="true">${media(a, { size: 'sm' })}</a>` : ''}</li>`;
  }

  function sectionHead(text, href, { as = 'h2', note = '' } = {}) {
    return `<div class="section-head"><${as} class="section-title">${href ? `<a href="${href}">${esc(text)}<span class="arrow" aria-hidden="true">›</span></a>` : esc(text)}</${as}>${note ? `<p class="section-note">${note}</p>` : ''}</div>`;
  }

  function pageHead({ eyebrow, title: h, blurb, extra = '' }) {
    return `<header class="page-head wrap">
  ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
  <h1 class="page-title">${esc(h)}</h1>
  ${blurb ? `<p class="page-blurb">${blurb}</p>` : ''}
  ${extra}
</header>`;
  }

  function emptyState(msg = L.t('ui.empty_section')) {
    return `<div class="empty"><p>${esc(msg)}</p><p><a class="btn" href="${u('/latest/')}">${esc(L.t('ui.see_latest'))}</a></p></div>`;
  }

  function grid(items, opts = {}) {
    if (!items.length) return emptyState();
    return `<div class="grid grid-${opts.cols || 3}">${items.map((a) => card(a, opts)).join('')}</div>`;
  }

  /** Share links. Plain links only: no third-party scripts, no tracking. */
  function shareBar(path, text) {
    const url = site.url + u(path);
    const e = encodeURIComponent;
    const links = [
      ['whatsapp', `https://wa.me/?text=${e(`${text} ${url}`)}`],
      ['facebook', `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`],
      ['x', `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(url)}`],
      ['telegram', `https://t.me/share/url?url=${e(url)}&text=${e(text)}`],
      ['email', `mailto:?subject=${e(text)}&body=${e(`${text}\n\n${url}`)}`],
    ];
    if (chromeSrc) return '<div class="share-bar"></div>';
    return `<div class="share-bar" data-share-url="${esc(url)}" data-share-text="${esc(text)}">
  <span class="share-label">${esc(L.t('share.title'))}</span>
  ${links.map(([k, href]) => `<a class="share-btn share-${k}" href="${esc(href)}"${k === 'email' ? '' : ' target="_blank" rel="noopener"'}>${esc(L.t(`share.${k}`))}</a>`).join('')}
  <button class="share-btn share-copy" type="button" data-copied="${esc(L.t('share.copied'))}">${esc(L.t('share.copy'))}</button>
  <button class="share-btn share-native" type="button" hidden>${esc(L.t('share.more'))}</button>
</div>`;
  }

  function chips(list) {
    return `<ul class="chips">${list.map(({ href, label, count, current }) => `<li><a href="${href}"${current ? ' aria-current="page"' : ''}>${esc(label)}${count != null ? `<span class="count">${count}</span>` : ''}</a></li>`).join('')}</ul>`;
  }

  return {
    L, u, esc, time, layout, media, kicker, byline, card, listItem, sectionHead, pageHead, emptyState, grid, chips,
    articleUrl, countryUrl, categoryUrl, sectionUrl, title, summary, tr, placeName, shareBar, chromeScript, setChrome, hasChrome: () => !!chromeSrc,
  };
}
