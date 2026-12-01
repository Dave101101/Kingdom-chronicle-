// HTML templates for the static site. Plain template literals; every dynamic value is escaped.
import { CATEGORIES, SECTIONS, categoryName, sectionName } from './classify.mjs';
import { REGIONS } from './geo.mjs';
import { slugify } from './text.mjs';

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const articleUrl = (a) => `/article/${a.slug}/`;
export const countryUrl = (c) => `/country/${slugify(c)}/`;
export const regionUrl = (r) => (r === 'global' ? '/world/#international' : `/world/${r}/`);
export const categoryUrl = (c) => `/category/${c}/`;
export const sectionUrl = (s) => `/section/${s}/`;
export const regionName = (r) => REGIONS[r] || 'International';

const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmtDateTime = (iso) => `${fmtDate(iso)}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC`;

export const time = (iso, cls = '') => `<time class="rel ${cls}" datetime="${esc(iso)}" title="${esc(fmtDateTime(iso))}">${esc(fmtDate(iso))}</time>`;

const CROSS = `<svg class="mark" viewBox="0 0 24 32" aria-hidden="true" focusable="false"><path d="M10 0h4v9h8v4h-8v19h-4V13H2V9h8z"/></svg>`;
const ICON = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="i-sun"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="i-moon"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  ext: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  rss: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 5a14 14 0 0 1 14 14M5 11a8 8 0 0 1 8 8"/><circle cx="6" cy="18" r="1.5"/></svg>',
};

// ---------------------------------------------------------------- layout

export function layout({ site, title, description, path, body, image, type = 'website', jsonLd, bodyClass = '', ticker = [], noindex = false }) {
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} — ${site.tagline}`;
  const canonical = site.url + path;
  const ogImage = image || `${site.url}/assets/og-default.png`;
  return `<!doctype html>
<html lang="en" data-theme-pending>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description || site.description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title || site.name)}">
<meta property="og:description" content="${esc(description || site.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#fbfaf7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#111214" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="/feed.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400;1,6..72,500&display=swap">
<link rel="stylesheet" href="/assets/styles.css?v=${site.assetVersion}">
<script>(function(){try{var t=localStorage.getItem('kc-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}document.documentElement.removeAttribute('data-theme-pending');})();</script>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
<script src="/assets/app.js?v=${site.assetVersion}" defer></script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
${header(site, path)}
${tickerBar(ticker)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(site)}
</body>
</html>`;
}

function header(site, path) {
  const navLink = (href, label) => `<a href="${href}"${path === href || (href !== '/' && path.startsWith(href)) ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<header class="masthead">
  <div class="topbar wrap">
    <div class="topbar-left"><span class="today" data-today>${esc(fmtDate(site.buildTime))}</span><span class="sep" aria-hidden="true">·</span><span class="updated">Updated ${time(site.dataUpdated)}</span></div>
    <div class="topbar-right">
      <a class="icon-btn" href="/search/" aria-label="Search the news">${ICON.search}<span class="lbl">Search</span></a>
      <button class="icon-btn theme-toggle" type="button" aria-label="Switch colour theme">${ICON.moon}${ICON.sun}</button>
    </div>
  </div>
  <div class="brand wrap">
    <a class="wordmark" href="/" aria-label="${esc(site.name)} home">${CROSS}<span>Kingdom Chronicle</span></a>
    <p class="tagline">${esc(site.tagline)}</p>
  </div>
  <nav class="primary-nav" aria-label="Sections">
    <div class="wrap nav-inner">
      <button class="icon-btn nav-toggle" type="button" aria-expanded="false" aria-controls="nav-list" aria-label="Open menu">${ICON.menu}</button>
      <div class="nav-list" id="nav-list">
        ${navLink('/', 'Home')}
        ${navLink('/world/', 'World')}
        ${navLink('/category/persecution/', 'Persecution')}
        ${navLink('/category/religious-freedom/', 'Religious Freedom')}
        ${navLink('/category/church-news/', 'Church')}
        ${navLink('/category/leaders/', 'Leaders')}
        ${navLink('/category/missions/', 'Missions')}
        ${navLink('/category/humanitarian/', 'Humanitarian')}
        ${navLink('/category/government/', 'Government')}
        ${navLink('/section/global-church/', 'Global Church')}
        ${navLink('/section/opinion/', 'Opinion')}
        ${navLink('/section/history/', 'History')}
        ${navLink('/section/special-reports/', 'Special Reports')}
        ${navLink('/sections/', 'All sections')}
      </div>
    </div>
    <div class="wrap region-nav" aria-label="World regions">
      ${Object.entries(REGIONS).map(([k, v]) => navLink(`/world/${k}/`, v)).join('')}
    </div>
  </nav>
</header>`;
}

function tickerBar(items) {
  if (!items.length) return '';
  const now = Date.now();
  const breaking = items.some((a) => now - new Date(a.date) < 6 * 36e5);
  const li = items.map((a) => `<li><a href="${articleUrl(a)}"><span class="t-place">${esc(a.country === 'International' ? 'World' : a.country)}</span>${esc(a.title)}</a></li>`).join('');
  return `<div class="ticker" role="region" aria-label="${breaking ? 'Breaking news' : 'Latest headlines'}">
  <div class="wrap ticker-inner">
    <span class="ticker-label${breaking ? ' is-live' : ''}">${breaking ? 'Breaking' : 'Latest'}</span>
    <div class="ticker-track"><ul class="ticker-list">${li}</ul><ul class="ticker-list" aria-hidden="true">${li.replace(/<a /g, '<a tabindex="-1" ')}</ul></div>
    <button class="ticker-pause" type="button" aria-pressed="false" aria-label="Pause headlines">❚❚</button>
  </div>
</div>`;
}

function footer(site) {
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a class="wordmark small" href="/">${CROSS}<span>Kingdom Chronicle</span></a>
      <p>${esc(site.tagline)}</p>
      <p class="fine">A free, independent, denominationally neutral index of Christian news from around the world. No registration, no paywall, no subscriptions.</p>
    </div>
    <div><h2>World</h2><ul>${Object.entries(REGIONS).map(([k, v]) => `<li><a href="/world/${k}/">${v}</a></li>`).join('')}</ul></div>
    <div><h2>Coverage</h2><ul>${CATEGORIES.map((c) => `<li><a href="${categoryUrl(c.slug)}">${esc(c.name)}</a></li>`).join('')}</ul></div>
    <div><h2>Sections</h2><ul>${SECTIONS.map((s) => `<li><a href="${sectionUrl(s.slug)}">${esc(s.name)}</a></li>`).join('')}<li><a href="/trending/">Trending</a></li><li><a href="/latest/">Latest</a></li></ul></div>
    <div><h2>About</h2><ul><li><a href="/about/">About &amp; standards</a></li><li><a href="/sources/">Our sources</a></li><li><a href="/search/">Search</a></li><li><a href="/feed.xml">${ICON.rss} RSS feed</a></li><li><a href="${esc(site.repo)}/issues/new?title=Correction%3A%20">Report a correction</a></li></ul></div>
  </div>
  <div class="wrap footer-base">
    <p>Headlines and short summaries link to the original publishers, who own their reporting. © ${new Date(site.buildTime).getUTCFullYear()} Kingdom Chronicle.</p>
  </div>
</footer>`;
}

// ---------------------------------------------------------------- components

const PLACEHOLDER_INITIAL = (a) => esc((a.country === 'International' ? 'World' : a.country) || 'World');

export function media(a, { size = 'md', eager = false } = {}) {
  const ph = `<span class="ph ph-${esc(a.category)}" aria-hidden="true"><span>${PLACEHOLDER_INITIAL(a)}</span></span>`;
  if (!a.image) return `<div class="media media-${size} no-img">${ph}</div>`;
  return `<div class="media media-${size}">${ph}<img src="${esc(a.image)}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"></div>`;
}

export function kicker(a, { withCategory = true } = {}) {
  const place = a.country === 'International' ? 'International' : a.country;
  return `<p class="kicker">${withCategory ? `<a class="k-cat" href="${categoryUrl(a.category)}">${esc(categoryName(a.category))}</a>` : ''}<a class="k-place" href="${a.region === 'global' ? '/world/#international' : countryUrl(a.country)}">${esc(place)}</a></p>`;
}

export function byline(a) {
  const more = (a.alsoReportedBy || []).length;
  return `<p class="byline"><span class="pub">${esc(a.publisher)}</span>${a.undated ? `<span title="The publisher did not give a date">Found ${esc(fmtDate(a.date))}</span>` : time(a.date)}${more ? `<span class="cov" title="Reported by ${more + 1} outlets">+${more} source${more > 1 ? 's' : ''}</span>` : ''}</p>`;
}

export function card(a, { variant = 'std', summary = true, image = true, eager = false } = {}) {
  return `<article class="card card-${variant}">
  ${image ? `<a class="card-media" href="${articleUrl(a)}" tabindex="-1" aria-hidden="true">${media(a, { size: variant === 'lead' ? 'lg' : 'md', eager })}</a>` : ''}
  <div class="card-body">
    ${kicker(a)}
    <h3 class="headline"><a href="${articleUrl(a)}">${esc(a.title)}</a></h3>
    ${summary && a.summary ? `<p class="dek">${esc(a.summary)}</p>` : ''}
    ${byline(a)}
  </div>
</article>`;
}

export function listItem(a, { n, showImage = false } = {}) {
  return `<li class="li-story">${n ? `<span class="num">${n}</span>` : ''}<div class="li-body">${kicker(a, { withCategory: !n })}<h3 class="headline sm"><a href="${articleUrl(a)}">${esc(a.title)}</a></h3>${byline(a)}</div>${showImage && a.image ? `<a class="li-thumb" href="${articleUrl(a)}" tabindex="-1" aria-hidden="true">${media(a, { size: 'sm' })}</a>` : ''}</li>`;
}

export function sectionHead(title, href, { as = 'h2', note = '' } = {}) {
  return `<div class="section-head"><${as} class="section-title">${href ? `<a href="${href}">${esc(title)}<span class="arrow" aria-hidden="true">›</span></a>` : esc(title)}</${as}>${note ? `<p class="section-note">${note}</p>` : ''}</div>`;
}

export function pageHead({ eyebrow, title, blurb, extra = '' }) {
  return `<header class="page-head wrap">
  ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
  <h1 class="page-title">${esc(title)}</h1>
  ${blurb ? `<p class="page-blurb">${blurb}</p>` : ''}
  ${extra}
</header>`;
}

export function grid(items, opts = {}) {
  if (!items.length) return emptyState();
  return `<div class="grid grid-${opts.cols || 3}">${items.map((a) => card(a, opts)).join('')}</div>`;
}

export function emptyState(msg = 'No reports in this section yet. Kingdom Chronicle checks its sources every two hours and new stories will appear here automatically.') {
  return `<div class="empty"><p>${msg}</p><p><a class="btn" href="/latest/">See the latest news</a></p></div>`;
}

export function chips(list) {
  return `<ul class="chips">${list.map(({ href, label, count, current }) => `<li><a href="${href}"${current ? ' aria-current="page"' : ''}>${esc(label)}${count != null ? `<span class="count">${count}</span>` : ''}</a></li>`).join('')}</ul>`;
}

export { CATEGORIES, SECTIONS, categoryName, sectionName, REGIONS, fmtDate, fmtDateTime, ICON };
