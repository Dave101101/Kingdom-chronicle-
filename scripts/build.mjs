#!/usr/bin/env node
// Builds the static Kingdom Chronicle site into dist/ from data/*.json.
import { readFile, writeFile, mkdir, rm, cp, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import {
  layout, card, listItem, sectionHead, pageHead, grid, emptyState, chips, media, kicker, byline, time, esc,
  articleUrl, countryUrl, categoryUrl, sectionUrl, regionName,
  CATEGORIES, SECTIONS, categoryName, sectionName, REGIONS, fmtDate, fmtDateTime, ICON,
} from './lib/templates.mjs';
import { importance, trending, coverage } from './lib/rank.mjs';
import { tokens, slugify, truncate } from './lib/text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const HOUR = 36e5;

const readJson = async (f, fb) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return fb; } };

async function write(rel, content) {
  const file = path.join(DIST, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}
const page = (urlPath, html) => write(urlPath.replace(/^\//, '') + (urlPath.endsWith('/') ? 'index.html' : ''), html);

function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'https://kingdom-chronicle.vercel.app';
}

async function main() {
  const { articles = [], updated } = await readJson(path.join(ROOT, 'data/articles.json'), {});
  const meta = await readJson(path.join(ROOT, 'data/meta.json'), {});
  const history = await readJson(path.join(ROOT, 'data/history.json'), {});
  const sources = await readJson(path.join(ROOT, 'config/sources.json'), { feeds: [] });

  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });
  await cp(path.join(ROOT, 'site'), path.join(DIST, 'assets'), { recursive: true });

  const assetHash = createHash('sha1');
  for (const f of await readdir(path.join(ROOT, 'site'))) assetHash.update(await readFile(path.join(ROOT, 'site', f)));

  const now = Date.now();
  const site = {
    name: 'Kingdom Chronicle',
    tagline: 'Reporting the Stories That Matter to Christianity.',
    description: 'Kingdom Chronicle is a free global Christian news publication: church news, persecution and religious freedom, missions, leaders and developments from every continent and denomination.',
    url: siteUrl(),
    repo: 'https://github.com/Dave101101/Kingdom-chronicle-',
    buildTime: new Date(now).toISOString(),
    dataUpdated: updated || new Date(now).toISOString(),
    assetVersion: assetHash.digest('hex').slice(0, 8),
  };

  // ---- derived collections ------------------------------------------------
  const all = [...articles].sort((a, b) => new Date(b.date) - new Date(a.date));
  for (const a of all) { a._imp = importance(a, now); a._trend = trending(a, now); }
  const within = (h) => all.filter((a) => now - new Date(a.date) <= h * HOUR);
  const byImportance = (list) => [...list].sort((a, b) => b._imp - a._imp);
  const used = new Set();
  const take = (list, n, { requireImage = false } = {}) => {
    const out = [];
    for (const a of list) {
      if (out.length >= n) break;
      if (used.has(a.id) || (requireImage && !a.image)) continue;
      used.add(a.id);
      out.push(a);
    }
    return out;
  };

  const recent48 = within(48).length >= 8 ? within(48) : all.slice(0, 60);
  const ticker = (within(12).length >= 5 ? within(12) : all).slice(0, 12);
  const trendingList = all.filter((a) => a._trend > 0).sort((a, b) => b._trend - a._trend).slice(0, 20);
  const inCat = (slug) => all.filter((a) => (a.categories || [a.category]).includes(slug));
  const inSection = (slug) => all.filter((a) => (a.sections || []).includes(slug));
  const inRegion = (r) => all.filter((a) => a.region === r);
  const reportsList = () => {
    // Special reports: explicitly in-depth pieces, plus the week's most widely reported developments.
    const explicit = inSection('special-reports');
    const wide = within(24 * 7).filter((a) => coverage(a) >= 3).sort((a, b) => coverage(b) - coverage(a));
    const seen = new Set();
    return [...explicit, ...wide].filter((a) => !seen.has(a.id) && seen.add(a.id));
  };

  const countryCounts = new Map();
  for (const a of all) if (a.region !== 'global' && !Object.values(REGIONS).includes(a.country)) countryCounts.set(a.country, (countryCounts.get(a.country) || 0) + 1);

  const common = { site, ticker };

  // ---- HOME -------------------------------------------------------------------
  {
    const lead = take(byImportance(recent48), 1, { requireImage: true }).concat([]);
    if (!lead.length) lead.push(...take(byImportance(recent48), 1));
    const secondary = take(byImportance(recent48), 4, { requireImage: true });
    const topList = take(byImportance(recent48), 6);
    const latest = all.filter((a) => !used.has(a.id)).slice(0, 10);
    latest.forEach((a) => used.add(a.id));
    const persecution = take(inCat('persecution'), 4);
    const freedom = take(inCat('religious-freedom'), 4);
    const trend = trendingList.slice(0, 6);
    const regions = Object.keys(REGIONS).map((r) => ({ r, items: take(inRegion(r), 3) }));
    const catBlocks = ['church-news', 'leaders', 'missions', 'humanitarian', 'government', 'events', 'education', 'global']
      .map((slug) => ({ slug, items: take(inCat(slug), 4) })).filter((b) => b.items.length);
    const opinion = take(inSection('opinion'), 4);
    const reports = take(reportsList(), 3);
    const globalChurch = take(inSection('global-church'), 5);
    const historyToday = onThisDay(history, now);
    const historyNews = take(inSection('history'), 3);

    const body = all.length === 0 ? `<div class="wrap">${pageHead({ title: 'The newsroom is gathering the first reports', blurb: 'Kingdom Chronicle discovers Christian news from more than forty publishers and global news searches every two hours. The first stories will appear here as soon as the next collection run completes.' })}</div>` : `
<section class="wrap lead-package" aria-label="Top stories">
  <div class="lp-main">${lead.map((a) => card(a, { variant: 'lead', eager: true })).join('')}</div>
  <div class="lp-side">${secondary.slice(0, 2).map((a) => card(a, { variant: 'compact', summary: false })).join('')}</div>
  <aside class="lp-rail" aria-labelledby="h-important">
    <h2 class="rail-title" id="h-important">Most important</h2>
    <ol class="ranked">${topList.map((a, i) => listItem(a, { n: i + 1 })).join('')}</ol>
  </aside>
</section>
${secondary.length > 2 ? `<section class="wrap band"><div class="grid grid-2 grid-feature">${secondary.slice(2).map((a) => card(a, { variant: 'feature' })).join('')}</div></section>` : ''}

<section class="wrap band split">
  <div class="split-main">
    ${sectionHead('Latest stories', '/latest/')}
    <ol class="river">${latest.map((a) => `<li>${riverItem(a)}</li>`).join('')}</ol>
  </div>
  <aside class="split-rail" aria-labelledby="h-trending">
    <h2 class="rail-title" id="h-trending"><a href="/trending/">Trending</a></h2>
    ${trend.length ? `<ol class="ranked">${trend.map((a, i) => listItem(a, { n: i + 1 })).join('')}</ol>` : '<p class="muted">Trending is calculated from how many outlets are reporting a story.</p>'}
  </aside>
</section>

${persecution.length || freedom.length ? `<section class="band band-dark"><div class="wrap">
  <div class="grid grid-2 duo">
    <div>${sectionHead('Christian persecution', categoryUrl('persecution'))}${persecution.map((a, i) => i === 0 ? card(a, { variant: 'feature' }) : card(a, { variant: 'row', summary: false })).join('')}</div>
    <div>${sectionHead('Religious freedom', categoryUrl('religious-freedom'))}${freedom.map((a, i) => i === 0 ? card(a, { variant: 'feature' }) : card(a, { variant: 'row', summary: false })).join('')}</div>
  </div>
</div></section>` : ''}

<section class="wrap band" aria-labelledby="h-world">
  ${sectionHead('Around the world', '/world/', { as: 'h2' })}
  <div class="grid grid-3 regions">
    ${regions.map(({ r, items }) => `<div class="region-col"><h3 class="region-name"><a href="/world/${r}/">${regionName(r)}</a></h3>${items.length ? `<ul class="plain">${items.map((a, i) => i === 0 ? `<li>${card(a, { variant: 'compact', summary: false })}</li>` : `<li>${listItem(a)}</li>`).join('')}</ul>` : '<p class="muted">No recent reports.</p>'}</div>`).join('')}
  </div>
</section>

${reports.length ? `<section class="band band-tint"><div class="wrap">${sectionHead('Special reports', sectionUrl('special-reports'))}<div class="grid grid-3">${reports.map((a) => card(a, { variant: 'feature' })).join('')}</div></div></section>` : ''}

${catBlocks.map(({ slug, items }) => `<section class="wrap band cat-block">${sectionHead(categoryName(slug), categoryUrl(slug))}<div class="grid grid-4">${items.map((a) => card(a, { summary: false })).join('')}</div></section>`).join('')}

<section class="wrap band split">
  <div class="split-main">
    ${opinion.length ? `${sectionHead('Opinion & editorials', sectionUrl('opinion'), { note: 'Commentary from Christian and religion publications. Views are the authors’ own.' })}<div class="grid grid-2">${opinion.map((a) => card(a, { variant: 'opinion', image: false })).join('')}</div>` : ''}
    ${globalChurch.length ? `${sectionHead('Global church updates', sectionUrl('global-church'))}<ul class="plain stack">${globalChurch.map((a) => listItem(a, { showImage: true })).join('')}</ul>` : ''}
  </div>
  <aside class="split-rail" aria-labelledby="h-history">
    <h2 class="rail-title" id="h-history"><a href="${sectionUrl('history')}">Christian history</a></h2>
    ${historyToday}
    ${historyNews.length ? `<ul class="plain">${historyNews.map((a) => listItem(a)).join('')}</ul>` : ''}
  </aside>
</section>`;

    await page('/', layout({
      ...common, path: '/', body, bodyClass: 'home',
      jsonLd: { '@context': 'https://schema.org', '@type': 'NewsMediaOrganization', name: site.name, url: site.url, slogan: site.tagline, logo: `${site.url}/assets/favicon.svg`, publishingPrinciples: `${site.url}/about/` },
    }));
  }

  // ---- LATEST & TRENDING ------------------------------------------------------
  await page('/latest/', layout({ ...common, path: '/latest/', title: 'Latest Christian news', description: 'The most recent Christian news from around the world, updated automatically.',
    body: `${pageHead({ eyebrow: 'Live desk', title: 'Latest', blurb: `The newest reports from ${sources.feeds.length}+ Christian publishers and global news searches. Updated ${time(site.dataUpdated)}.` })}
<div class="wrap">${dayGroups(all.slice(0, 150))}<p class="more"><a class="btn" href="/search/">Search the full archive</a></p></div>` }));

  await page('/trending/', layout({ ...common, path: '/trending/', title: 'Trending Christian news', description: 'The Christian news stories being reported most widely right now.',
    body: `${pageHead({ eyebrow: 'Most reported', title: 'Trending', blurb: 'Stories ranked by how many independent outlets are covering them in the last 72 hours, weighted towards the newest developments.' })}
<div class="wrap">${trendingList.length ? `<ol class="ranked big">${trendingList.map((a, i) => listItem(a, { n: i + 1, showImage: true })).join('')}</ol>` : emptyState()}</div>` }));

  // ---- WORLD ------------------------------------------------------------------
  {
    const intl = all.filter((a) => a.region === 'global').slice(0, 9);
    const body = `${pageHead({ eyebrow: 'World', title: 'World news', blurb: 'Christian news from every continent. Choose a region or a country, or browse international stories below.' })}
<div class="wrap">
  ${Object.keys(REGIONS).map((r) => {
    const items = inRegion(r).slice(0, 4);
    const countries = [...countryCounts.entries()].filter(([c]) => all.find((a) => a.country === c)?.region === r).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return `<section class="band world-region">${sectionHead(regionName(r), `/world/${r}/`)}${countries.length ? chips(countries.map(([c, n]) => ({ href: countryUrl(c), label: c, count: n }))) : ''}${items.length ? `<div class="grid grid-4">${items.map((a) => card(a, { summary: false })).join('')}</div>` : '<p class="muted">No recent reports.</p>'}</section>`;
  }).join('')}
  <section class="band" id="international">${sectionHead('International', null)}<p class="muted">Stories that concern Christians in many countries or do not name a single place.</p>${grid(intl, { summary: false, cols: 3 })}</section>
</div>`;
    await page('/world/', layout({ ...common, path: '/world/', title: 'World', description: 'Christian news from Africa, Europe, the Americas, Asia and Oceania.', body }));

    for (const r of Object.keys(REGIONS)) {
      const list = inRegion(r);
      const countries = [...countryCounts.entries()].filter(([c]) => list.some((a) => a.country === c)).sort((a, b) => b[1] - a[1]);
      await page(`/world/${r}/`, layout({ ...common, path: `/world/${r}/`, title: `${regionName(r)} — Christian news`, description: `Christian news from ${regionName(r)}: churches, persecution, religious freedom, missions and leaders.`,
        body: `${pageHead({ eyebrow: '<a href="/world/">World</a>', title: regionName(r), blurb: `${list.length} report${list.length === 1 ? '' : 's'} from ${countries.length} countr${countries.length === 1 ? 'y' : 'ies'} in the archive.`, extra: countries.length ? chips(countries.map(([c, n]) => ({ href: countryUrl(c), label: c, count: n }))) : '' })}
<div class="wrap">${listingPage(list)}</div>` }));
    }

    for (const [country] of countryCounts) {
      const list = all.filter((a) => a.country === country || (a.countries || []).includes(country));
      const r = list[0]?.region;
      await page(countryUrl(country), layout({ ...common, path: countryUrl(country), title: `${country} — Christian news`, description: `The latest Christian news from ${country}.`,
        body: `${pageHead({ eyebrow: `<a href="/world/">World</a> › <a href="/world/${r}/">${regionName(r)}</a>`, title: country, blurb: `${list.length} report${list.length === 1 ? '' : 's'} concerning Christians in ${esc(country)}.` })}
<div class="wrap">${listingPage(list)}</div>` }));
    }
  }

  // ---- CATEGORIES & SECTIONS ----------------------------------------------------
  for (const c of CATEGORIES) {
    const list = inCat(c.slug);
    await page(categoryUrl(c.slug), layout({ ...common, path: categoryUrl(c.slug), title: c.name, description: c.blurb,
      body: `${pageHead({ eyebrow: 'Coverage', title: c.name, blurb: esc(c.blurb), extra: regionChips(list, c.slug) })}<div class="wrap">${listingPage(list)}</div>` }));
  }
  for (const s of SECTIONS) {
    let list = s.slug === 'special-reports' ? reportsList() : inSection(s.slug);
    let extra = '';
    if (s.slug === 'history') extra = `<section class="band"><div class="grid grid-2 history-grid"><div>${sectionHead('On this day', null)}${onThisDay(history, now, 12)}</div><div>${sectionHead('History in the news', null)}${list.length ? `<ul class="plain">${list.slice(0, 8).map((a) => listItem(a, { showImage: true })).join('')}</ul>` : '<p class="muted">No recent history stories.</p>'}</div></div></section>`;
    await page(sectionUrl(s.slug), layout({ ...common, path: sectionUrl(s.slug), title: s.name, description: s.blurb,
      body: `${pageHead({ eyebrow: 'Section', title: s.name, blurb: esc(s.blurb) })}<div class="wrap">${extra}${s.slug === 'history' ? (list.length > 8 ? listingPage(list.slice(8)) : '') : listingPage(list)}</div>` }));
  }
  await page('/sections/', layout({ ...common, path: '/sections/', title: 'All sections', description: 'Every section of Kingdom Chronicle.',
    body: `${pageHead({ title: 'All sections' })}<div class="wrap"><div class="grid grid-3 dir">
${[...CATEGORIES.map((c) => ({ href: categoryUrl(c.slug), name: c.name, blurb: c.blurb, n: inCat(c.slug).length })), ...SECTIONS.map((s) => ({ href: sectionUrl(s.slug), name: s.name, blurb: s.blurb, n: s.slug === 'special-reports' ? reportsList().length : inSection(s.slug).length })),
  ...Object.keys(REGIONS).map((r) => ({ href: `/world/${r}/`, name: regionName(r), blurb: `Christian news from ${regionName(r)}.`, n: inRegion(r).length }))]
  .map((d) => `<a class="dir-card" href="${d.href}"><h2>${esc(d.name)}</h2><p>${esc(d.blurb)}</p><span class="count">${d.n} stories</span></a>`).join('')}
</div></div>` }));

  // ---- ARTICLES -----------------------------------------------------------------
  const tokenCache = new Map(all.map((a) => [a.id, new Set(tokens(`${a.title} ${a.summary}`))]));
  for (const a of all) {
    const related = relatedTo(a, all, tokenCache).slice(0, 4);
    const moreRegion = all.filter((o) => o.id !== a.id && o.region === a.region && !related.includes(o)).slice(0, 5);
    const others = a.alsoReportedBy || [];
    const body = `<article class="story wrap" itemscope itemtype="https://schema.org/NewsArticle">
  <header class="story-head">
    ${kicker(a)}
    <h1 class="story-title" itemprop="headline">${esc(a.title)}</h1>
    ${a.summary ? `<p class="story-dek" itemprop="description">${esc(a.summary)}</p>` : `<p class="story-dek muted">The publisher did not provide a summary for this report. Read the full story at ${esc(a.publisher)}.</p>`}
    <dl class="story-meta">
      <div><dt>Source</dt><dd><a href="${esc(a.publisherHome)}" rel="noopener" target="_blank">${esc(a.publisher)}</a>${a.author ? ` · ${esc(a.author)}` : ''}</dd></div>
      <div><dt>Published</dt><dd>${a.undated ? `Date not given by publisher (found ${esc(fmtDate(a.date))})` : time(a.date, 'abs')}</dd></div>
      <div><dt>Location</dt><dd>${a.region === 'global' ? 'International' : `<a href="${countryUrl(a.country)}">${esc(a.country)}</a>${a.region ? `, <a href="/world/${a.region}/">${regionName(a.region)}</a>` : ''}`}</dd></div>
      <div><dt>Category</dt><dd>${(a.categories || [a.category]).map((c) => `<a href="${categoryUrl(c)}">${esc(categoryName(c))}</a>`).join(', ')}${(a.sections || []).length ? ` · ${(a.sections).map((s) => `<a href="${sectionUrl(s)}">${esc(sectionName(s))}</a>`).join(', ')}` : ''}</dd></div>
    </dl>
  </header>
  <div class="story-grid">
    <div class="story-main">
      ${a.image ? `<figure class="story-figure">${media(a, { size: 'xl', eager: true })}<figcaption>Image: ${esc(a.imageCredit || a.publisher)}</figcaption></figure>` : ''}
      <div class="read-original">
        <a class="btn btn-primary" href="${esc(a.url)}" rel="noopener" target="_blank" itemprop="url">Read the full story at ${esc(a.publisher)} ${ICON.ext}</a>
        <p class="fine">Kingdom Chronicle shows the headline and a short summary from the publisher’s own description. The full report, and the rights to it, belong to ${esc(a.publisher)}.</p>
      </div>
      ${others.length ? `<section class="coverage" aria-labelledby="h-cov"><h2 id="h-cov" class="rail-title">Also reported by</h2><ul>${others.map((o) => `<li><a href="${esc(o.url)}" rel="noopener" target="_blank">${esc(o.publisher)} ${ICON.ext}</a>${o.date ? ` <span class="muted">${time(o.date)}</span>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${related.length ? `<section class="related" aria-labelledby="h-rel">${sectionHead('Related stories', null, { as: 'h2' })}<div class="grid grid-2">${related.map((r) => card(r, { summary: false })).join('')}</div></section>` : ''}
    </div>
    <aside class="story-rail" aria-labelledby="h-more">
      <h2 class="rail-title" id="h-more">More from ${a.region === 'global' ? 'around the world' : regionName(a.region)}</h2>
      <ul class="plain">${moreRegion.map((o) => listItem(o)).join('')}</ul>
      <p><a class="btn" href="/search/?country=${encodeURIComponent(a.country)}">More from ${esc(a.country)}</a></p>
    </aside>
  </div>
  <meta itemprop="datePublished" content="${esc(a.date)}">
</article>`;
    await page(articleUrl(a), layout({ ...common, path: articleUrl(a), title: a.title, description: a.summary || `${a.title} — reported by ${a.publisher}.`, image: a.image, type: 'article', body, bodyClass: 'article',
      jsonLd: { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: truncate(a.title, 110), description: a.summary, datePublished: a.date, image: a.image ? [a.image] : undefined,
        isBasedOn: a.url, publisher: { '@type': 'Organization', name: a.publisher }, sourceOrganization: { '@type': 'Organization', name: a.publisher }, mainEntityOfPage: `${site.url}${articleUrl(a)}`, contentLocation: a.region === 'global' ? undefined : { '@type': 'Place', name: a.country } } }));
  }

  // ---- SEARCH -------------------------------------------------------------------
  const index = all.map((a) => ({ i: a.id, t: a.title, s: truncate(a.summary, 220), d: a.date, c: a.category, cs: a.categories, se: a.sections, co: a.country, r: a.region, p: a.publisher, u: articleUrl(a), m: a.image || '', n: coverage(a) }));
  await write('data/search-index.json', JSON.stringify(index));
  await page('/search/', layout({ ...common, path: '/search/', title: 'Search', description: 'Search Christian news by keyword, country, region, category and date.', noindex: false,
    body: `${pageHead({ eyebrow: 'Archive', title: 'Search the news', blurb: 'Search every story in the Kingdom Chronicle archive. Filter by country, region, category and date.' })}
<div class="wrap search-wrap">
  <form class="search-form" role="search" id="search-form" action="/search/" method="get">
    <label class="sr-only" for="q">Search terms</label>
    <div class="search-box">${ICON.search}<input id="q" name="q" type="search" placeholder="Search headlines, places, publishers…" autocomplete="off"></div>
    <div class="filters">
      <label>Region<select name="region" id="f-region"><option value="">All regions</option>${Object.entries(REGIONS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}<option value="global">International</option></select></label>
      <label>Country<select name="country" id="f-country"><option value="">All countries</option>${[...countryCounts.keys()].sort().map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
      <label>Category<select name="category" id="f-category"><option value="">All categories</option>${CATEGORIES.map((c) => `<option value="${c.slug}">${esc(c.name)}</option>`).join('')}${SECTIONS.map((s) => `<option value="s:${s.slug}">${esc(s.name)}</option>`).join('')}</select></label>
      <label>Date<select name="when" id="f-when"><option value="">Any time</option><option value="1">Past 24 hours</option><option value="7">Past week</option><option value="30">Past month</option><option value="custom">Custom range…</option></select></label>
      <label class="custom-date" hidden>From<input type="date" name="from" id="f-from"></label>
      <label class="custom-date" hidden>To<input type="date" name="to" id="f-to"></label>
      <label>Sort<select name="sort" id="f-sort"><option value="">Best match</option><option value="new">Newest first</option><option value="covered">Most reported</option></select></label>
    </div>
  </form>
  <p class="search-status" id="search-status" role="status" aria-live="polite">Loading archive…</p>
  <div id="search-results" class="results"></div>
  <p class="more"><button class="btn" id="search-more" type="button" hidden>Show more results</button></p>
  <noscript><p>Search needs JavaScript. You can still browse by <a href="/world/">region</a> or <a href="/sections/">section</a>.</p></noscript>
</div>
<script src="/assets/search.js?v=${site.assetVersion}" defer></script>` }));

  // ---- ABOUT & SOURCES ------------------------------------------------------------
  await page('/about/', layout({ ...common, path: '/about/', title: 'About & editorial standards', description: 'How Kingdom Chronicle finds, verifies and presents Christian news.', body: aboutPage(site, sources, all.length) }));
  await page('/sources/', layout({ ...common, path: '/sources/', title: 'Our sources', description: 'The publishers and searches Kingdom Chronicle uses to discover Christian news.', body: sourcesPage(sources, meta, all) }));
  await write('404.html', layout({ ...common, path: '/404.html', title: 'Page not found', noindex: true,
    body: `${pageHead({ title: 'Page not found', blurb: 'This page has moved or no longer exists. Stories leave the archive after sixty days.' })}<div class="wrap"><p><a class="btn btn-primary" href="/">Go to the front page</a> <a class="btn" href="/search/">Search the news</a></p>${sectionHead('Latest', '/latest/')}${grid(all.slice(0, 6), { summary: false })}</div>` }));

  // ---- FEEDS, SITEMAP, ROBOTS -----------------------------------------------------
  const x = (s) => esc(s);
  await write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Kingdom Chronicle</title><link>${site.url}/</link><description>${x(site.tagline)}</description><language>en</language>
<atom:link href="${site.url}/feed.xml" rel="self" type="application/rss+xml"/><lastBuildDate>${new Date(site.dataUpdated).toUTCString()}</lastBuildDate>
${all.slice(0, 60).map((a) => `<item><title>${x(a.title)}</title><link>${site.url}${articleUrl(a)}</link><guid isPermaLink="false">kc-${a.id}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate><category>${x(categoryName(a.category))}</category><description>${x(`${a.summary ? a.summary + ' ' : ''}(${a.publisher}, ${a.country})`)}</description><source url="${x(a.url)}">${x(a.publisher)}</source></item>`).join('\n')}
</channel></rss>`);
  const urls = ['/', '/latest/', '/trending/', '/world/', '/sections/', '/search/', '/about/', '/sources/',
    ...Object.keys(REGIONS).map((r) => `/world/${r}/`), ...CATEGORIES.map((c) => categoryUrl(c.slug)), ...SECTIONS.map((s) => sectionUrl(s.slug)),
    ...[...countryCounts.keys()].map(countryUrl), ...all.map(articleUrl)];
  await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${site.url}${u}</loc></url>`).join('\n')}\n</urlset>`);
  await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);

  console.log(`Built ${all.length} articles, ${countryCounts.size} country pages → dist/ (site URL ${site.url})`);

  // ---- helpers (closures over data) ----------------------------------------------
  function riverItem(a) {
    return `<article class="river-item"><div class="river-time">${time(a.date)}</div><div class="river-body">${kicker(a)}<h3 class="headline sm"><a href="${articleUrl(a)}">${esc(a.title)}</a></h3>${a.summary ? `<p class="dek">${esc(truncate(a.summary, 200))}</p>` : ''}<p class="byline"><span class="pub">${esc(a.publisher)}</span>${(a.alsoReportedBy || []).length ? `<span class="cov">+${a.alsoReportedBy.length} sources</span>` : ''}</p></div>${a.image ? `<a class="river-thumb" href="${articleUrl(a)}" tabindex="-1" aria-hidden="true">${media(a, { size: 'sm' })}</a>` : ''}</article>`;
  }
  function dayGroups(list) {
    if (!list.length) return emptyState();
    const groups = new Map();
    for (const a of list) {
      const k = fmtDate(a.date);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(a);
    }
    return [...groups.entries()].map(([d, items]) => `<section class="day"><h2 class="day-title">${esc(d)}</h2><ol class="river">${items.map((a) => `<li>${riverItem(a)}</li>`).join('')}</ol></section>`).join('');
  }
  function listingPage(list) {
    if (!list.length) return emptyState();
    const top = list.slice(0, 1);
    const next = list.slice(1, 5);
    const rest = list.slice(5, 90);
    return `<div class="listing-top">${top.map((a) => card(a, { variant: 'lead' })).join('')}<div class="listing-side">${next.map((a) => card(a, { variant: 'row', summary: false })).join('')}</div></div>
${rest.length ? `<div class="band">${dayGroups(rest)}</div>` : ''}
${list.length > 90 ? `<p class="more"><a class="btn" href="/search/">Search all ${list.length} stories</a></p>` : ''}`;
  }
  function regionChips(list, cat) {
    const counts = Object.keys(REGIONS).map((r) => [r, list.filter((a) => a.region === r).length]).filter(([, n]) => n);
    return counts.length ? chips(counts.map(([r, n]) => ({ href: `/search/?category=${cat}&region=${r}`, label: regionName(r), count: n }))) : '';
  }
}

function relatedTo(a, all, cache) {
  const mine = cache.get(a.id);
  const cluster = new Set((a.alsoReportedBy || []).map((o) => o.canonical));
  return all
    .filter((o) => o.id !== a.id && !cluster.has(o.canonical) && Math.abs(new Date(o.date) - new Date(a.date)) < 30 * 864e5)
    .map((o) => {
      const t = cache.get(o.id);
      let shared = 0;
      for (const w of mine) if (t.has(w)) shared++;
      const score = shared * 2 + (o.country === a.country && a.region !== 'global' ? 3 : 0) + ((o.categories || []).includes(a.category) ? 2 : 0) + (o.region === a.region ? 1 : 0);
      return { o, score };
    })
    .filter((x) => x.score >= 5)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.o);
}

function onThisDay(history, now, limit = 5) {
  const d = new Date(now);
  const key = `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  const day = history[key];
  if (!day?.events?.length) return '<p class="muted">Historical notes for today will appear after the next update.</p>';
  return `<p class="otd-date">On ${esc(d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }))}</p>
<ol class="otd">${day.events.slice(0, limit).map((e) => `<li><span class="otd-year">${esc(e.year)}</span><p>${esc(e.text)}${e.url ? ` <a href="${esc(e.url)}" rel="noopener" target="_blank" class="otd-link">Wikipedia</a>` : ''}</p></li>`).join('')}</ol>
<p class="fine">From Wikipedia’s “On this day”, CC BY-SA 4.0.</p>`;
}

function aboutPage(site, sources, count) {
  return `${pageHead({ eyebrow: 'About', title: 'About Kingdom Chronicle', blurb: esc(site.tagline) })}
<div class="wrap prose">
<p class="lede">Kingdom Chronicle is a free, global Christian news publication. It brings together reporting about Christianity and Christian communities in every country, continent and tradition — Catholic, Orthodox, Protestant, Pentecostal, Anglican, independent and more — so that anyone, anywhere can follow the stories that matter to the worldwide Church.</p>
<p>There is no registration, no login, no subscription and no paywall. Every page is free to read.</p>

<h2>How the news is gathered</h2>
<p>Every two hours an automated newsroom process, running on GitHub Actions, checks:</p>
<ul>
<li><strong>${sources.feeds.length} public RSS feeds</strong> from Christian newsrooms, official church and denominational news services, and religious-freedom monitors;</li>
<li><strong>Bing News</strong> searches covering every region, from Nigeria and Kenya to India, Brazil and the Pacific;</li>
<li>the <strong>GDELT Project</strong>, an open index of English-language news from around the world.</li>
</ul>
<p>Each story is then checked for relevance to Christianity, sorted into a category, assigned the country it concerns, compared against other reports so the same event is shown once with every outlet that covered it, and published to this site. The archive currently holds ${count} stories, kept for sixty days.</p>

<h2>Editorial standards</h2>
<ul>
<li><strong>We do not invent news.</strong> Every story links to a report by a named, original publisher. Kingdom Chronicle does not write, rewrite or embellish stories.</li>
<li><strong>Summaries are extracts.</strong> Each summary is the opening of the publisher’s own description. Where a publisher provides no description, we say so rather than write one.</li>
<li><strong>Attribution, always.</strong> The original publisher, publication date and a link to the full article appear on every story. Where several outlets report the same event, all of them are listed.</li>
<li><strong>Reports, not verdicts.</strong> A headline here means a publisher has reported it. It is not an independent confirmation by Kingdom Chronicle. Readers should consult the original reporting and, for developing stories, more than one source.</li>
<li><strong>Neutral across traditions.</strong> Sources span Catholic, Orthodox, Protestant, Evangelical, Anglican, Pentecostal and ecumenical outlets, as well as general news organisations. Opinion pieces are labelled and reflect the views of their authors.</li>
<li><strong>Automatic classification can be wrong.</strong> Categories and locations are assigned by transparent keyword rules. If you spot a mistake, please <a href="${esc(site.repo)}/issues/new?title=Correction%3A%20">report a correction</a>.</li>
</ul>

<h2>Copyright</h2>
<p>Kingdom Chronicle publishes only headlines, short extracts and links, never full articles. Images are those that publishers make available in their feeds or sharing metadata, and are credited to them. Publishers who would like their content handled differently can <a href="${esc(site.repo)}/issues/new?title=Publisher%20request%3A%20">contact us through GitHub</a> and will be accommodated promptly.</p>

<h2>Rankings</h2>
<p><strong>Most important</strong> and <strong>Trending</strong> are calculated from real signals only: how many independent outlets are reporting a story, how recent it is, and the editorial weight of its subject (for example, violence against Christians). Kingdom Chronicle does not track readers, so it has no “most read” lists.</p>

<h2>Open and free</h2>
<p>Kingdom Chronicle runs entirely on free infrastructure: its code and content live on <a href="${esc(site.repo)}">GitHub</a>, it updates through GitHub Actions and it is served by Vercel. It has no advertising, no accounts and no cookies. See the <a href="/sources/">full list of sources</a>.</p>
</div>`;
}

function sourcesPage(sources, meta, all) {
  const counts = new Map();
  for (const a of all) {
    counts.set(a.publisher, (counts.get(a.publisher) || 0) + 1);
    for (const o of a.alsoReportedBy || []) counts.set(o.publisher, (counts.get(o.publisher) || 0) + 1);
  }
  const status = new Map((meta.feeds || []).map((f) => [f.id, f]));
  const kinds = { christian: 'Christian newsrooms', official: 'Churches & Christian organisations', advocacy: 'Persecution & religious-freedom monitors' };
  const groups = Object.entries(kinds).map(([k, label]) => {
    const feeds = sources.feeds.filter((f) => f.kind === k);
    const seen = new Set();
    const rows = feeds.filter((f) => !seen.has(f.name) && seen.add(f.name)).map((f) => {
      const st = status.get(f.id);
      return `<li><a href="${esc(f.homepage)}" rel="noopener" target="_blank">${esc(f.name)}</a> <span class="muted">${counts.get(f.name) || 0} stories${st && !st.ok ? ' · feed temporarily unavailable' : ''}</span></li>`;
    }).join('');
    return `<section class="band"><h2 class="section-title">${label}</h2><ul class="source-list">${rows}</ul></section>`;
  }).join('');
  const feedNames = new Set(sources.feeds.map((f) => f.name));
  const discovered = [...counts.entries()].filter(([p]) => !feedNames.has(p)).sort((a, b) => b[1] - a[1]);
  return `${pageHead({ eyebrow: 'Transparency', title: 'Our sources', blurb: `Kingdom Chronicle discovers news from the publishers below, plus news searches that reach outlets worldwide.${meta.updated ? ` Last checked ${time(meta.updated)}.` : ''}` })}
<div class="wrap prose wide">${groups}
<section class="band"><h2 class="section-title">Other publishers found through news search</h2>${discovered.length ? `<ul class="source-list cols">${discovered.slice(0, 200).map(([p, n]) => `<li>${esc(p)} <span class="muted">${n}</span></li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}
<p class="fine">Searches run through Bing News and the GDELT Project. Historical notes come from Wikipedia under CC BY-SA 4.0.</p></section>
</div>`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
