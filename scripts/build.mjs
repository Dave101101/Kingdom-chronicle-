#!/usr/bin/env node
// Builds the static Kingdom Chronicle site into dist/ — every page in every language.
// English is served at the root, other languages under /fr/, /de/, /es/ and /pt/.
import { readFile, writeFile, mkdir, rm, cp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { makeTemplates, paths, esc, ICON } from './lib/templates.mjs';
import { CATEGORIES, SECTIONS } from './lib/classify.mjs';
import { REGIONS } from './lib/geo.mjs';
import { getLocale, LOCALE_CODES } from './lib/i18n.mjs';
import { importance, trending, coverage } from './lib/rank.mjs';
import { tokens, truncate } from './lib/text.mjs';
import { prepareStudy, buildStudyPages } from './lib/study.mjs';
import { applyCaps } from './lib/archive.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const HOUR = 36e5;
const ONLY = process.env.KC_LOCALES ? process.env.KC_LOCALES.split(',') : LOCALE_CODES;

const readJson = async (f, fb) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return fb; } };
let fileCount = 0;
// Pages contain no <pre> or <textarea>, so indentation between tags can be dropped safely.
const compact = (html) => html.replace(/>[ \t]*\n\s*</g, '>\n<');
async function write(rel, content) {
  const file = path.join(DIST, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, rel.endsWith('.html') ? compact(content) : content);
  fileCount++;
}

function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'https://kingdom-chronicle.vercel.app';
}

async function main() {
  const t0 = Date.now();
  const { articles = [], updated } = await readJson(path.join(ROOT, 'data/articles.json'), {});
  const translations = await readJson(path.join(ROOT, 'data/translations.json'), { items: {} });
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
    url: siteUrl(),
    repo: 'https://github.com/Dave101101/Kingdom-chronicle-',
    buildTime: new Date(now).toISOString(),
    dataUpdated: updated || new Date(now).toISOString(),
    assetVersion: assetHash.digest('hex').slice(0, 8),
  };

  // ---- derived data -----------------------------------------------------------------
  // English-language stories appear in every edition (machine-translated where available);
  // stories from French, German, Spanish and Portuguese outlets appear only in their own edition.
  // The same per-language limits as the collector: only the newest stories get pages,
  // so nothing outside the archive is ever linked or listed in the sitemap.
  const everything = applyCaps(articles).kept;
  for (const a of everything) {
    a._imp = importance(a, now);
    a._trend = trending(a, now);
    a.tr = translations.items?.[a.id] || null;
  }
  // Related stories are computed once over every story, then filtered per edition.
  const tokenCache = new Map(everything.map((a) => [a.id, new Set(tokens(`${a.title} ${a.summary}`))]));
  const relatedAll = new Map(everything.map((a) => [a.id, relatedTo(a, everything, tokenCache).slice(0, 10)]));
  const deriveFor = (code) => {
    const all = everything.filter((a) => !a.lang || a.lang === 'en' || a.lang === code);
    const within = (h) => all.filter((a) => !a.undated && now - new Date(a.date) <= h * HOUR);
    const byImportance = (list) => [...list].sort((a, b) => b._imp - a._imp);
    const recent48 = within(48).length >= 8 ? within(48) : all.slice(0, 60);
    const ticker = (within(12).length >= 5 ? within(12) : all.filter((a) => !a.undated)).slice(0, 12);
    const trendingList = all.filter((a) => a._trend > 0).sort((a, b) => b._trend - a._trend).slice(0, 20);
    const inCat = (slug) => all.filter((a) => (a.categories || [a.category]).includes(slug));
    const inSection = (slug) => all.filter((a) => (a.sections || []).includes(slug));
    const inRegion = (r) => all.filter((a) => a.region === r);
    const reportsList = (() => {
      const explicit = inSection('special-reports');
      const wide = within(24 * 7).filter((a) => coverage(a) >= 3).sort((a, b) => coverage(b) - coverage(a));
      const seen = new Set();
      return [...explicit, ...wide].filter((a) => !seen.has(a.id) && seen.add(a.id));
    })();
    const countryCounts = new Map();
    for (const a of all) if (a.region !== 'global' && !Object.values(REGIONS).includes(a.country)) countryCounts.set(a.country, (countryCounts.get(a.country) || 0) + 1);
    const visible = new Set(all.map((a) => a.id));
    const relatedMap = new Map(all.map((a) => [a.id, (relatedAll.get(a.id) || []).filter((o) => visible.has(o.id)).slice(0, 4)]));

    // Home-page selection for this edition.
    const homeSel = (() => {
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
      const lead = take(byImportance(recent48), 1, { requireImage: true });
      if (!lead.length) lead.push(...take(byImportance(recent48), 1));
      const secondary = take(byImportance(recent48), 4, { requireImage: true });
      const topList = take(byImportance(recent48), 6);
      const latest = all.filter((a) => !used.has(a.id)).slice(0, 10);
      latest.forEach((a) => used.add(a.id));
      return {
        lead, secondary, topList, latest,
        persecution: take(inCat('persecution'), 4), freedom: take(inCat('religious-freedom'), 4),
        trend: trendingList.slice(0, 6),
        regions: Object.keys(REGIONS).map((r) => ({ r, items: take(inRegion(r), 3) })),
        reports: take(reportsList, 3),
        catBlocks: ['church-news', 'leaders', 'missions', 'humanitarian', 'government', 'events', 'education', 'global'].map((slug) => ({ slug, items: take(inCat(slug), 4) })).filter((b) => b.items.length),
        opinion: take(inSection('opinion'), 4), globalChurch: take(inSection('global-church'), 5), historyNews: take(inSection('history'), 3),
      };
    })();
    return { all, within, byImportance, recent48, ticker, trendingList, inCat, inSection, inRegion, reportsList, countryCounts, relatedMap, homeSel };
  };

  // Which editions have a page for each country (stories from native-language outlets appear in one edition only).
  const countryEditions = new Map();
  for (const code of LOCALE_CODES) {
    for (const a of everything) {
      if (a.lang && a.lang !== 'en' && a.lang !== code) continue;
      if (a.region === 'global' || Object.values(REGIONS).includes(a.country)) continue;
      if (!countryEditions.has(a.country)) countryEditions.set(a.country, new Set());
      countryEditions.get(a.country).add(code);
    }
  }

  const study = await prepareStudy(ROOT);
  await write('data/bible-books.json', JSON.stringify(study.booksPublic));
  await study.copyBibleData(DIST);
  const sitemap = [];

  // ---- per-language pages ----------------------------------------------------------
  for (const code of ONLY) {
    const L = getLocale(code);
    const T = makeTemplates(L, site);
    const { u, t } = { u: L.url, t: L.t };
    const { all, within, recent48, ticker, trendingList, inCat, inSection, inRegion, reportsList, countryCounts, relatedMap, homeSel } = deriveFor(code);
    const page = async (p, html) => { sitemap.push(u(p)); await write(u(p).replace(/^\//, '') + (p.endsWith('/') ? 'index.html' : ''), html); };
    const RAIL = 5;
    const rails = {};
    for (const r of [...Object.keys(REGIONS), 'global']) rails[r] = inRegion(r).slice(0, RAIL + 5).map((o) => [o.id, T.listItem(o)]);
    const chrome = T.chromeScript(ticker, rails);
    const chromeFile = `assets/chrome-${code}-${createHash('sha1').update(chrome).digest('hex').slice(0, 10)}.js`;
    await write(chromeFile, chrome);
    T.setChrome(`/${chromeFile}`);
    const common = { ticker };
    const cname = (c) => L.country(c);

    // HOME
    {
      const s = homeSel;
      const body = all.length === 0 ? `<div class="wrap">${T.pageHead({ title: t('ui.gathering_title'), blurb: esc(t('ui.gathering_blurb')) })}</div>${learnBand(L, T)}` : `
<section class="wrap lead-package" aria-label="${esc(t('ui.most_important'))}">
  <div class="lp-main">${s.lead.map((a) => T.card(a, { variant: 'lead', eager: true })).join('')}</div>
  <div class="lp-side">${s.secondary.slice(0, 2).map((a) => T.card(a, { variant: 'compact', summary: false })).join('')}</div>
  <aside class="lp-rail" aria-labelledby="h-important">
    <h2 class="rail-title" id="h-important">${esc(t('ui.most_important'))}</h2>
    <ol class="ranked">${s.topList.map((a, i) => T.listItem(a, { n: i + 1 })).join('')}</ol>
  </aside>
</section>
${s.secondary.length > 2 ? `<section class="wrap band"><div class="grid grid-2 grid-feature">${s.secondary.slice(2).map((a) => T.card(a, { variant: 'feature' })).join('')}</div></section>` : ''}
<section class="wrap band split">
  <div class="split-main">
    ${T.sectionHead(t('ui.latest_stories'), u('/latest/'))}
    <ol class="river">${s.latest.map((a) => `<li>${riverItem(T, a)}</li>`).join('')}</ol>
  </div>
  <aside class="split-rail" aria-labelledby="h-trending">
    <h2 class="rail-title" id="h-trending"><a href="${u('/trending/')}">${esc(t('ui.trending'))}</a></h2>
    ${s.trend.length ? `<ol class="ranked">${s.trend.map((a, i) => T.listItem(a, { n: i + 1 })).join('')}</ol>` : `<p class="muted">${esc(t('ui.trending_empty'))}</p>`}
  </aside>
</section>
${s.persecution.length || s.freedom.length ? `<section class="band band-dark"><div class="wrap"><div class="grid grid-2 duo">
  <div>${T.sectionHead(t('ui.persecution'), T.categoryUrl('persecution'))}${s.persecution.map((a, i) => (i === 0 ? T.card(a, { variant: 'feature' }) : T.card(a, { variant: 'row', summary: false }))).join('')}</div>
  <div>${T.sectionHead(t('ui.religious_freedom'), T.categoryUrl('religious-freedom'))}${s.freedom.map((a, i) => (i === 0 ? T.card(a, { variant: 'feature' }) : T.card(a, { variant: 'row', summary: false }))).join('')}</div>
</div></div></section>` : ''}
<section class="wrap band">
  ${T.sectionHead(t('ui.around_world'), u('/world/'))}
  <div class="grid grid-3 regions">
    ${s.regions.map(({ r, items }) => `<div class="region-col"><h3 class="region-name"><a href="${u(`/world/${r}/`)}">${esc(L.region(r))}</a></h3>${items.length ? `<ul class="plain">${items.map((a, i) => (i === 0 ? `<li>${T.card(a, { variant: 'compact', summary: false })}</li>` : T.listItem(a))).join('')}</ul>` : `<p class="muted">${esc(t('ui.no_recent'))}</p>`}</div>`).join('')}
  </div>
</section>
${learnBand(L, T, study)}
${s.reports.length ? `<section class="band band-tint"><div class="wrap">${T.sectionHead(t('ui.special_reports'), T.sectionUrl('special-reports'))}<div class="grid grid-3">${s.reports.map((a) => T.card(a, { variant: 'feature' })).join('')}</div></div></section>` : ''}
${s.catBlocks.map(({ slug, items }) => `<section class="wrap band cat-block">${T.sectionHead(L.cat(slug), T.categoryUrl(slug))}<div class="grid grid-4">${items.map((a) => T.card(a, { summary: false })).join('')}</div></section>`).join('')}
<section class="wrap band split">
  <div class="split-main">
    ${s.opinion.length ? `${T.sectionHead(t('ui.opinion_editorials'), T.sectionUrl('opinion'), { note: esc(t('ui.opinion_note')) })}<div class="grid grid-2">${s.opinion.map((a) => T.card(a, { variant: 'opinion', image: false })).join('')}</div>` : ''}
    ${s.globalChurch.length ? `${T.sectionHead(t('ui.global_church_updates'), T.sectionUrl('global-church'))}<ul class="plain stack">${s.globalChurch.map((a) => T.listItem(a, { showImage: true })).join('')}</ul>` : ''}
  </div>
  <aside class="split-rail" aria-labelledby="h-history">
    <h2 class="rail-title" id="h-history"><a href="${T.sectionUrl('history')}">${esc(t('ui.christian_history'))}</a></h2>
    ${onThisDay(L, history, now)}
    ${s.historyNews.length ? `<ul class="plain">${s.historyNews.map((a) => T.listItem(a)).join('')}</ul>` : ''}
  </aside>
</section>`;
      await page('/', T.layout({ ...common, path: '/', body, bodyClass: 'home',
        jsonLd: { '@context': 'https://schema.org', '@type': 'NewsMediaOrganization', name: site.name, url: site.url + u('/'), slogan: t('site.tagline'), inLanguage: code, logo: `${site.url}/assets/favicon.svg`, publishingPrinciples: `${site.url}${u('/about/')}` } }));
    }

    // LATEST & TRENDING
    await page('/latest/', T.layout({ ...common, path: '/latest/', title: t('nav.latest'), description: t('ui.latest_blurb', { n: sources.feeds.length, time: '' }),
      body: `${T.pageHead({ eyebrow: esc(t('ui.live_desk')), title: t('nav.latest'), blurb: t('ui.latest_blurb', { n: sources.feeds.length, time: T.time(site.dataUpdated) }) })}<div class="wrap">${dayGroups(L, T, all.slice(0, 150))}<p class="more"><a class="btn" href="${u('/search/')}">${esc(t('ui.search_archive'))}</a></p></div>` }));
    await page('/trending/', T.layout({ ...common, path: '/trending/', title: t('nav.trending'), description: t('ui.trending_blurb'),
      body: `${T.pageHead({ eyebrow: esc(t('ui.most_reported')), title: t('nav.trending'), blurb: esc(t('ui.trending_blurb')) })}<div class="wrap">${trendingList.length ? `<ol class="ranked big">${trendingList.map((a, i) => T.listItem(a, { n: i + 1, showImage: true })).join('')}</ol>` : T.emptyState()}</div>` }));

    // WORLD, REGIONS, COUNTRIES
    {
      const countriesIn = (r) => [...countryCounts.entries()].filter(([c]) => all.find((a) => a.country === c)?.region === r).sort((a, b) => b[1] - a[1]);
      const body = `${T.pageHead({ eyebrow: esc(t('nav.world')), title: t('ui.world_title'), blurb: esc(t('ui.world_blurb')) })}
<div class="wrap">
  ${Object.keys(REGIONS).map((r) => {
    const items = inRegion(r).slice(0, 4);
    const cs = countriesIn(r).slice(0, 10);
    return `<section class="band world-region">${T.sectionHead(L.region(r), u(`/world/${r}/`))}${cs.length ? T.chips(cs.map(([c, n]) => ({ href: T.countryUrl(c), label: cname(c), count: n }))) : ''}${items.length ? `<div class="grid grid-4">${items.map((a) => T.card(a, { summary: false })).join('')}</div>` : `<p class="muted">${esc(t('ui.no_recent'))}</p>`}</section>`;
  }).join('')}
  <section class="band" id="international">${T.sectionHead(t('ui.international'), null)}<p class="muted">${esc(t('ui.international_note'))}</p>${T.grid(all.filter((a) => a.region === 'global').slice(0, 9), { summary: false, cols: 3 })}</section>
</div>`;
      await page('/world/', T.layout({ ...common, path: '/world/', title: t('nav.world'), description: t('ui.world_blurb'), body }));
      for (const r of Object.keys(REGIONS)) {
        const list = inRegion(r);
        const cs = countriesIn(r);
        await page(`/world/${r}/`, T.layout({ ...common, path: `/world/${r}/`, title: L.region(r), description: t('ui.region_desc', { region: L.region(r) }),
          body: `${T.pageHead({ eyebrow: `<a href="${u('/world/')}">${esc(t('nav.world'))}</a>`, title: L.region(r), blurb: esc(t('ui.region_count', { n: list.length, c: cs.length })), extra: cs.length ? T.chips(cs.map(([c, n]) => ({ href: T.countryUrl(c), label: cname(c), count: n }))) : '' })}<div class="wrap">${listingPage(L, T, list)}</div>` }));
      }
      for (const [country] of countryCounts) {
        const list = all.filter((a) => a.country === country || (a.countries || []).includes(country));
        const r = list[0]?.region;
        await page(paths.country(country), T.layout({ ...common, path: paths.country(country), alternates: [...countryEditions.get(country)], title: cname(country), description: t('ui.country_desc', { country: cname(country) }),
          body: `${T.pageHead({ eyebrow: `<a href="${u('/world/')}">${esc(t('nav.world'))}</a> › <a href="${u(`/world/${r}/`)}">${esc(L.region(r))}</a>`, title: cname(country), blurb: esc(t('ui.country_count', { n: list.length, country: cname(country) })) })}<div class="wrap">${listingPage(L, T, list)}</div>` }));
      }
    }

    // CATEGORIES & SECTIONS
    for (const c of CATEGORIES) {
      const list = inCat(c.slug);
      const counts = Object.keys(REGIONS).map((r) => [r, list.filter((a) => a.region === r).length]).filter(([, n]) => n);
      await page(paths.category(c.slug), T.layout({ ...common, path: paths.category(c.slug), title: L.cat(c.slug), description: L.catBlurb(c.slug),
        body: `${T.pageHead({ eyebrow: esc(t('nav.coverage')), title: L.cat(c.slug), blurb: esc(L.catBlurb(c.slug)), extra: counts.length ? T.chips(counts.map(([r, n]) => ({ href: `${u('/search/')}?category=${c.slug}&region=${r}`, label: L.region(r), count: n }))) : '' })}<div class="wrap">${listingPage(L, T, list)}</div>` }));
    }
    for (const s of SECTIONS) {
      const list = s.slug === 'special-reports' ? reportsList : inSection(s.slug);
      let extra = '';
      if (s.slug === 'history') extra = `<section class="band"><div class="grid grid-2 history-grid"><div>${T.sectionHead(t('ui.on_this_day'), null)}${onThisDay(L, history, now, 12)}</div><div>${T.sectionHead(t('ui.history_in_news'), null)}${list.length ? `<ul class="plain">${list.slice(0, 8).map((a) => T.listItem(a, { showImage: true })).join('')}</ul>` : `<p class="muted">${esc(t('ui.no_history'))}</p>`}</div></div></section>
<section class="band study-links">${T.sectionHead(t('nav.learn'), null)}<div class="grid grid-3 dir">${studyCards(L, study)}</div></section>`;
      await page(paths.section(s.slug), T.layout({ ...common, path: paths.section(s.slug), title: L.sec(s.slug), description: L.secBlurb(s.slug),
        body: `${T.pageHead({ eyebrow: esc(t('ui.section')), title: L.sec(s.slug), blurb: esc(L.secBlurb(s.slug)) })}<div class="wrap">${extra}${s.slug === 'history' ? (list.length > 8 ? listingPage(L, T, list.slice(8)) : '') : listingPage(L, T, list)}</div>` }));
    }
    {
      const dirs = [
        ...CATEGORIES.map((c) => ({ href: T.categoryUrl(c.slug), name: L.cat(c.slug), blurb: L.catBlurb(c.slug), n: t('ui.stories_n', { n: inCat(c.slug).length }) })),
        ...SECTIONS.map((s) => ({ href: T.sectionUrl(s.slug), name: L.sec(s.slug), blurb: L.secBlurb(s.slug), n: t('ui.stories_n', { n: s.slug === 'special-reports' ? reportsList.length : inSection(s.slug).length }) })),
        ...Object.keys(REGIONS).map((r) => ({ href: u(`/world/${r}/`), name: L.region(r), blurb: t('ui.region_chip_desc', { region: L.region(r) }), n: t('ui.stories_n', { n: inRegion(r).length }) })),
      ];
      await page('/sections/', T.layout({ ...common, path: '/sections/', title: t('ui.all_sections'), description: t('ui.all_sections_desc'),
        body: `${T.pageHead({ title: t('ui.all_sections') })}<div class="wrap"><section class="band">${T.sectionHead(t('nav.learn'), null)}<div class="grid grid-3 dir">${studyCards(L, study)}</div></section><section class="band"><div class="grid grid-3 dir">${dirs.map((d) => `<a class="dir-card" href="${d.href}"><h2>${esc(d.name)}</h2><p>${esc(d.blurb)}</p><span class="count">${esc(d.n)}</span></a>`).join('')}</div></section></div>` }));
    }

    // ARTICLES
    for (const a of all) {
      const related = relatedMap.get(a.id) || [];
      const others = a.alsoReportedBy || [];
      const mt = T.tr(a);
      const head = T.title(a);
      const dek = T.summary(a);
      const body = `<article class="story wrap" lang="${mt ? code : a.lang || 'en'}">
  <header class="story-head">
    ${T.kicker(a)}
    <h1 class="story-title">${esc(head)}</h1>
    ${dek ? `<p class="story-dek">${esc(dek)}</p>` : `<p class="story-dek muted">${esc(t('article.no_summary', { pub: a.publisher }))}</p>`}
    ${mt ? `<div class="mt-note" lang="${code}"><p><span class="mt-tag">${esc(t('article.mt_badge'))}</span> ${esc(t('article.mt_note', { lang: L.langName('en') }))}</p><details><summary>${esc(t('article.original', { lang: L.langName('en') }))}</summary><div lang="en"><p class="orig-title">${esc(a.title)}</p>${a.summary ? `<p>${esc(a.summary)}</p>` : ''}</div></details></div>` : ''}
    <dl class="story-meta">
      <div><dt>${esc(t('article.source'))}</dt><dd><a href="${esc(a.publisherHome)}" rel="noopener" target="_blank">${esc(a.publisher)}</a>${a.author ? ` · ${esc(a.author)}` : ''}</dd></div>
      <div><dt>${esc(t('article.published'))}</dt><dd>${a.undated ? esc(t('article.date_not_given', { date: L.fmtDate(a.date) })) : T.time(a.date, 'abs')}</dd></div>
      <div><dt>${esc(t('article.location'))}</dt><dd>${a.region === 'global' ? esc(t('ui.international')) : `<a href="${T.countryUrl(a.country)}">${esc(cname(a.country))}</a>${a.region ? `, <a href="${u(`/world/${a.region}/`)}">${esc(L.region(a.region))}</a>` : ''}`}</dd></div>
      <div><dt>${esc(t('article.category'))}</dt><dd>${(a.categories || [a.category]).map((c) => `<a href="${T.categoryUrl(c)}">${esc(L.cat(c))}</a>`).join(', ')}${(a.sections || []).length ? ` · ${a.sections.map((s) => `<a href="${T.sectionUrl(s)}">${esc(L.sec(s))}</a>`).join(', ')}` : ''}</dd></div>
    </dl>
  </header>
  <div class="story-grid">
    <div class="story-main">
      ${a.image ? `<figure class="story-figure">${T.media(a, { size: 'xl', eager: true })}<figcaption>${esc(t('article.image_credit', { pub: a.imageCredit || a.publisher }))}</figcaption></figure>` : ''}
      <div class="read-original">
        <a class="btn btn-primary" href="${esc(a.url)}" rel="noopener" target="_blank">${esc(t('article.read_full', { pub: a.publisher }))} ${ICON.ext}</a>
        <p class="fine">${esc(t('article.summary_note', { pub: a.publisher }))}${code !== 'en' && !a.lang ? ` ${esc(t('article.original_lang', { lang: L.langName('en') }))}.` : ''}</p>
      </div>
      ${T.shareBar(paths.article(a), head)}
      ${others.length ? `<section class="coverage" aria-labelledby="h-cov"><h2 id="h-cov" class="rail-title">${esc(t('article.also_reported'))}</h2><ul>${others.map((o) => `<li><a href="${esc(o.url)}" rel="noopener" target="_blank">${esc(o.publisher)} ${ICON.ext}</a>${o.date ? ` <span class="muted">${T.time(o.date)}</span>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${related.length ? `<section class="related">${T.sectionHead(t('article.related'), null)}<div class="grid grid-2">${related.map((r) => T.card(r, { summary: false })).join('')}</div></section>` : ''}
    </div>
    <aside class="story-rail" aria-labelledby="h-more">
      <h2 class="rail-title" id="h-more"><a href="${a.region === 'global' ? u('/world/#international') : u(`/world/${a.region}/`)}">${esc(a.region === 'global' ? t('article.more_world') : t('article.more_from_region', { region: L.region(a.region) }))}</a></h2>
      <ul class="plain" data-kc="r" data-region="${esc(a.region)}" data-skip="${esc([a.id, ...related.map((o) => o.id)].join(' '))}"></ul>
      <p><a class="btn" href="${u('/search/')}?country=${encodeURIComponent(a.country)}">${esc(t('article.more_country', { country: a.region === 'global' ? t('ui.international') : cname(a.country) }))}</a></p>
    </aside>
  </div>
</article>`;
      await page(paths.article(a), T.layout({ ...common, path: paths.article(a), alternates: a.lang && a.lang !== 'en' ? 'none' : true, title: head, description: dek || `${head} — ${t('article.reported_by_label', { pub: a.publisher })}`, image: a.image, type: 'article', body, bodyClass: 'article',
        jsonLd: { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: truncate(head, 110), description: dek || undefined, inLanguage: mt ? code : a.lang || 'en', datePublished: a.undated ? undefined : a.date, image: a.image ? [a.image] : undefined,
          isBasedOn: a.url, publisher: { '@type': 'Organization', name: a.publisher }, mainEntityOfPage: `${site.url}${T.articleUrl(a)}`, contentLocation: a.region === 'global' ? undefined : { '@type': 'Place', name: a.country } } }));
    }

    // SEARCH
    const index = all.map((a) => ({ i: a.id, t: T.title(a), s: truncate(T.summary(a), 220), o: T.tr(a) ? a.title : undefined, d: a.date, c: a.category, cs: a.categories, se: a.sections, co: a.country, cl: a.region === 'global' ? t('ui.international') : cname(a.country), r: a.region, p: a.publisher, u: T.articleUrl(a), m: a.image || '', n: coverage(a), mt: T.tr(a) ? 1 : undefined }));
    await write(`data/search-${code}.json`, JSON.stringify(index));
    const clientStrings = { match: L.raw('search.match'), all: L.raw('search.all'), none: t('search.none'), error: t('search.error'), sources: L.raw('ui.sources_more'), mt: t('article.mt_badge'), intl: L.meta.intl, just_now: t('search.just_now'), index: `/data/search-${code}.json` };
    await page('/search/', T.layout({ ...common, path: '/search/', title: t('search.title'), description: t('search.blurb'),
      body: `${T.pageHead({ eyebrow: esc(t('search.eyebrow')), title: t('search.title'), blurb: esc(t('search.blurb')) })}
<div class="wrap search-wrap">
  <form class="search-form" role="search" id="search-form" action="${u('/search/')}" method="get">
    <label class="sr-only" for="q">${esc(t('search.terms'))}</label>
    <div class="search-box">${ICON.search}<input id="q" name="q" type="search" placeholder="${esc(t('search.placeholder'))}" autocomplete="off"></div>
    <div class="filters">
      <label>${esc(t('search.region'))}<select name="region" id="f-region"><option value="">${esc(t('search.all_regions'))}</option>${Object.keys(REGIONS).map((k) => `<option value="${k}">${esc(L.region(k))}</option>`).join('')}<option value="global">${esc(t('ui.international'))}</option></select></label>
      <label>${esc(t('search.country'))}<select name="country" id="f-country"><option value="">${esc(t('search.all_countries'))}</option>${[...countryCounts.keys()].map((c) => [c, cname(c)]).sort((x, y) => x[1].localeCompare(y[1], L.meta.intl)).map(([c, n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join('')}</select></label>
      <label>${esc(t('search.category'))}<select name="category" id="f-category"><option value="">${esc(t('search.all_categories'))}</option>${CATEGORIES.map((c) => `<option value="${c.slug}">${esc(L.cat(c.slug))}</option>`).join('')}${SECTIONS.map((s) => `<option value="s:${s.slug}">${esc(L.sec(s.slug))}</option>`).join('')}</select></label>
      <label>${esc(t('search.date'))}<select name="when" id="f-when"><option value="">${esc(t('search.any_time'))}</option><option value="1">${esc(t('search.past_day'))}</option><option value="7">${esc(t('search.past_week'))}</option><option value="30">${esc(t('search.past_month'))}</option><option value="custom">${esc(t('search.custom'))}</option></select></label>
      <label class="custom-date" hidden>${esc(t('search.from'))}<input type="date" name="from" id="f-from"></label>
      <label class="custom-date" hidden>${esc(t('search.to'))}<input type="date" name="to" id="f-to"></label>
      <label>${esc(t('search.sort'))}<select name="sort" id="f-sort"><option value="">${esc(t('search.best'))}</option><option value="new">${esc(t('search.newest'))}</option><option value="covered">${esc(t('search.covered'))}</option></select></label>
    </div>
  </form>
  <p class="search-status" id="search-status" role="status" aria-live="polite">${esc(t('search.loading'))}</p>
  <div id="search-results" class="results"></div>
  <p class="more"><button class="btn" id="search-more" type="button" hidden>${esc(t('search.more'))}</button></p>
  <noscript><p>${esc(t('search.noscript'))}</p></noscript>
</div>
<script id="kc-search-i18n" type="application/json">${JSON.stringify(clientStrings).replace(/</g, '\\u003c')}</script>
<script src="/assets/search.js?v=${site.assetVersion}" defer></script>` }));

    // ABOUT, SOURCES, 404
    await page('/about/', T.layout({ ...common, path: '/about/', title: t('about.title'), description: t('about.desc'), body: aboutPage(L, T, site, sources, all.length, all.length ? all[all.length - 1].date : null) }));
    await page('/sources/', T.layout({ ...common, path: '/sources/', title: t('sources.title'), description: t('sources.desc'), body: sourcesPage(L, T, sources, meta, all, study) }));
    await write(`${code === 'en' ? '' : code + '/'}404.html`, T.layout({ ...common, path: '/404.html', title: t('ui.not_found'), noindex: true, alternates: false,
      body: `${T.pageHead({ title: t('ui.not_found'), blurb: esc(t('ui.not_found_blurb')) })}<div class="wrap"><p><a class="btn btn-primary" href="${u('/')}">${esc(t('ui.front_page'))}</a> <a class="btn" href="${u('/search/')}">${esc(t('ui.search_news'))}</a></p>${T.sectionHead(t('nav.latest'), u('/latest/'))}${T.grid(all.slice(0, 6), { summary: false })}</div>` }));

    // BIBLE, PROPHECY, BIBLICAL EVENTS
    await buildStudyPages({ L, T, site, study, page, common });

    // RSS (per language)
    const x = (s) => esc(s);
    await write(u('/feed.xml').replace(/^\//, ''), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Kingdom Chronicle${code === 'en' ? '' : ` (${x(L.meta.name)})`}</title><link>${site.url}${u('/')}</link><description>${x(t('site.tagline'))}</description><language>${code}</language>
<atom:link href="${site.url}${u('/feed.xml')}" rel="self" type="application/rss+xml"/><lastBuildDate>${new Date(site.dataUpdated).toUTCString()}</lastBuildDate>
${all.slice(0, 60).map((a) => `<item><title>${x(T.title(a))}</title><link>${site.url}${T.articleUrl(a)}</link><guid isPermaLink="false">kc-${a.id}-${code}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate><category>${x(L.cat(a.category))}</category><description>${x(`${T.summary(a) ? T.summary(a) + ' ' : ''}(${a.publisher}, ${T.placeName(a)})${T.tr(a) ? ` [${t('article.mt_badge')}]` : ''}`)}</description><source url="${x(a.url)}">${x(a.publisher)}</source></item>`).join('\n')}
</channel></rss>`);
    console.log(`  ${code}: done (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }

  await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((p) => `<url><loc>${site.url}${p}</loc></url>`).join('\n')}\n</urlset>`);
  // PWA: service worker at the root (versioned per build), manifest per language, offline page.
  await write('sw.js', (await readFile(path.join(ROOT, 'site/sw.js'), 'utf8')).replace(/__VERSION__/g, site.assetVersion));
  await write('offline.html', await readFile(path.join(ROOT, 'site/offline.html'), 'utf8'));
  for (const code of LOCALE_CODES) {
    const L = getLocale(code);
    const shortcuts = [['nav.bible', '/bible/'], ['nav.prophecy', '/prophecy/'], ['nav.events', '/bible-events/'], ['nav.latest', '/latest/']]
      .map(([k, p]) => ({ name: L.t(k), url: L.url(p), icons: [{ src: '/assets/icon-192.png', sizes: '192x192', type: 'image/png' }] }));
    await write(code === 'en' ? 'manifest.webmanifest' : `${code}/manifest.webmanifest`, JSON.stringify({
      name: 'Kingdom Chronicle', short_name: 'Kingdom Chronicle', description: L.t('site.description'), lang: code, dir: 'ltr',
      id: '/', start_url: L.url('/') + '?source=pwa', scope: '/', display: 'standalone', display_override: ['standalone', 'minimal-ui'],
      orientation: 'any', background_color: '#15140f', theme_color: '#15140f', categories: ['news', 'books', 'education'],
      icons: [
        { src: '/assets/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/assets/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/assets/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      shortcuts,
    }, null, 1));
  }
  await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
  console.log(`Built ${everything.length} stories (${everything.filter((a) => a.lang).length} native-language) × ${ONLY.length} languages, ${fileCount} files in ${((Date.now() - t0) / 1000).toFixed(1)}s → dist/ (${site.url})`);
}

// ---------------------------------------------------------------- page helpers
function riverItem(T, a) {
  const s = T.summary(a);
  return `<article class="river-item"${T.tr(a) ? '' : ` lang="${a.lang || 'en'}"`}><div class="river-time">${a.undated ? '' : T.time(a.date)}</div><div class="river-body">${T.kicker(a)}<h3 class="headline sm"><a href="${T.articleUrl(a)}">${esc(T.title(a))}</a></h3>${s ? `<p class="dek">${esc(truncate(s, 200))}</p>` : ''}${T.byline(a)}</div>${a.image ? `<a class="river-thumb" href="${T.articleUrl(a)}" tabindex="-1" aria-hidden="true">${T.media(a, { size: 'sm' })}</a>` : ''}</article>`;
}
function dayGroups(L, T, list) {
  if (!list.length) return T.emptyState();
  const groups = new Map();
  for (const a of list) {
    const k = L.fmtDate(a.date);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(a);
  }
  return [...groups.entries()].map(([d, items]) => `<section class="day"><h2 class="day-title">${esc(d)}</h2><ol class="river">${items.map((a) => `<li>${riverItem(T, a)}</li>`).join('')}</ol></section>`).join('');
}
function listingPage(L, T, list) {
  if (!list.length) return T.emptyState();
  const rest = list.slice(5, 90);
  return `<div class="listing-top">${list.slice(0, 1).map((a) => T.card(a, { variant: 'lead' })).join('')}<div class="listing-side">${list.slice(1, 5).map((a) => T.card(a, { variant: 'row', summary: false })).join('')}</div></div>
${rest.length ? `<div class="band">${dayGroups(L, T, rest)}</div>` : ''}
${list.length > 90 ? `<p class="more"><a class="btn" href="${L.url('/search/')}">${esc(L.t('ui.search_all', { n: list.length }))}</a></p>` : ''}`;
}
function studyCards(L, study) {
  const u = L.url;
  return [
    { href: u('/bible/'), name: L.t('home_learn.bible'), blurb: L.t('home_learn.bible_d'), n: L.t('bible.books_n', { n: 66 }) },
    { href: u('/prophecy/'), name: L.t('home_learn.prophecy'), blurb: L.t('home_learn.prophecy_d'), n: L.t('prophecy.topics_h') + ` · ${study.prophecyCount}` },
    { href: u('/bible-events/'), name: L.t('home_learn.events'), blurb: L.t('home_learn.events_d'), n: L.t('nav.events') + ` · ${study.eventsCount}` },
  ].map((d) => `<a class="dir-card study-card" href="${d.href}"><h2>${esc(d.name)}</h2><p>${esc(d.blurb)}</p><span class="count">${esc(d.n)}</span></a>`).join('');
}
function learnBand(L, T, study) {
  if (!study) return '';
  return `<section class="band band-study"><div class="wrap">${T.sectionHead(L.t('home_learn.title'), null)}<div class="grid grid-3 dir">${studyCards(L, study)}</div><div class="votd-home" data-votd data-translation="${esc(study.defaultTranslation(L.code))}" data-bible-url="${L.url('/bible/')}" data-label="${esc(L.t('bible.verse_of_day'))}" hidden></div></div></section>`;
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
      return { o, score: shared * 2 + (o.country === a.country && a.region !== 'global' ? 3 : 0) + ((o.categories || []).includes(a.category) ? 2 : 0) + (o.region === a.region ? 1 : 0) };
    })
    .filter((x) => x.score >= 5)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.o);
}
function onThisDay(L, history, now, limit = 5) {
  const d = new Date(now);
  const key = `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  const day = history[key];
  if (!day?.events?.length) return `<p class="muted">${esc(L.t('ui.history_pending'))}</p>`;
  return `<p class="otd-date">${esc(L.t('ui.on_date', { date: L.fmtDayMonth(d.toISOString()) }))}</p>
<ol class="otd" lang="en">${day.events.slice(0, limit).map((e) => `<li><span class="otd-year">${esc(e.year)}</span><p>${esc(e.text)}${e.url ? ` <a href="${esc(e.url)}" rel="noopener" target="_blank" class="otd-link">Wikipedia</a>` : ''}</p></li>`).join('')}</ol>
<p class="fine">${esc(L.t('ui.wiki_note'))}</p>`;
}
function aboutPage(L, T, site, sources, count, since) {
  const t = L.t;
  const vars = { correction: `${site.repo}/issues/new?title=Correction%3A%20`, contact: `${site.repo}/issues/new?title=Publisher%20request%3A%20`, repo: site.repo, sources: L.url('/sources/') };
  const f = (s) => L.fill(s, vars);
  return `${T.pageHead({ eyebrow: esc(t('about.eyebrow')), title: t('about.title'), blurb: esc(t('site.tagline')) })}
<div class="wrap prose">
<p class="lede">${esc(t('about.lede'))}</p>
<p>${esc(t('about.free'))}</p>
<h2>${esc(t('about.how_h'))}</h2>
<p>${esc(t('about.how_intro'))}</p>
<ul><li>${t('about.how_feeds', { n: sources.feeds.length })}</li><li>${t('about.how_bing')}</li><li>${t('about.how_gdelt')}</li></ul>
<p>${esc(t('about.how_after', { n: count.toLocaleString(L.meta.intl), since: since ? L.fmtDayMonth(since) : '—' }))}</p>
<h2>${esc(t('about.std_h'))}</h2>
<ul>${L.raw('about.std').map((s) => `<li>${f(s)}</li>`).join('')}</ul>
<h2>${esc(t('about.lang_h'))}</h2>
${L.raw('about.lang').map((s) => `<p>${esc(s)}</p>`).join('')}
<h2>${esc(t('about.copy_h'))}</h2>
<p>${f(L.raw('about.copy'))}</p>
<h2>${esc(t('about.rank_h'))}</h2>
<p>${t('about.rank')}</p>
<h2>${esc(t('about.open_h'))}</h2>
<p>${f(L.raw('about.open'))}</p>
</div>`;
}
function sourcesPage(L, T, sources, meta, all, study) {
  const t = L.t;
  const counts = new Map();
  for (const a of all) {
    counts.set(a.publisher, (counts.get(a.publisher) || 0) + 1);
    for (const o of a.alsoReportedBy || []) counts.set(o.publisher, (counts.get(o.publisher) || 0) + 1);
  }
  const status = new Map((meta.feeds || []).map((f) => [f.id, f]));
  const groups = ['christian', 'official', 'advocacy'].map((k) => {
    const seen = new Set();
    const rows = sources.feeds.filter((f) => f.kind === k && !seen.has(f.name) && seen.add(f.name)).map((f) => {
      const st = status.get(f.id);
      return `<li><a href="${esc(f.homepage)}" rel="noopener" target="_blank">${esc(f.name)}</a>${f.lang ? ` <span class="lang-chip">${esc(f.lang.toUpperCase())}</span>` : ''} <span class="muted">${esc(t('ui.stories_n', { n: counts.get(f.name) || 0 }))}${st && !st.ok ? ` · ${esc(t('sources.unavailable'))}` : ''}</span></li>`;
    }).join('');
    return `<section class="band"><h2 class="section-title">${esc(t(`sources.${k}`))}</h2><ul class="source-list">${rows}</ul></section>`;
  }).join('');
  const feedNames = new Set(sources.feeds.map((f) => f.name));
  const discovered = [...counts.entries()].filter(([p]) => !feedNames.has(p)).sort((a, b) => b[1] - a[1]);
  const bibles = study.translations.map((tr) => `<li><span>${esc(tr.name)} <span class="muted">(${esc(tr.lang.toUpperCase())})</span></span> <a class="muted" href="${esc(tr.source)}" rel="noopener" target="_blank">${esc(tr.licence || t('bible.public_domain'))}</a></li>`).join('');
  return `${T.pageHead({ eyebrow: esc(t('sources.eyebrow')), title: t('sources.title'), blurb: `${esc(t('sources.blurb'))}${meta.updated ? ` ${t('sources.checked', { time: T.time(meta.updated) })}` : ''}` })}
<div class="wrap prose wide">${groups}
<section class="band"><h2 class="section-title">${esc(t('sources.bibles'))}</h2><ul class="source-list">${bibles}</ul></section>
<section class="band"><h2 class="section-title">${esc(t('sources.other'))}</h2>${discovered.length ? `<ul class="source-list cols">${discovered.slice(0, 200).map(([p, n]) => `<li>${esc(p)} <span class="muted">${n}</span></li>`).join('')}</ul>` : `<p class="muted">${esc(t('sources.none'))}</p>`}
<p class="fine">${esc(t('sources.note'))}</p></section>
</div>`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
