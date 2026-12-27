#!/usr/bin/env node
// Kingdom Chronicle news discovery.
// Collects Christian news from RSS feeds, Bing News RSS and GDELT; filters, classifies,
// geolocates, summarises (extractively, from the publisher's own text) and de-duplicates.
// Output: data/articles.json, data/meta.json, data/history.json. Nothing is ever invented.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fetchText, parseFeed, parseBing, parseGdelt, pool, sleep } from './lib/feeds.mjs';
import { canonicalUrl, summarize, cleanDescription, shortHash, slugify, hostOf, isHttpUrl } from './lib/text.mjs';
import { relevance, categorize, sectionsFor } from './lib/classify.mjs';
import { detectPlace } from './lib/geo.mjs';
import { cluster } from './lib/dedupe.mjs';
import { fetchMeta } from './lib/enrich.mjs';
import { publisherFromUrl } from './lib/publishers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
const DAY = 864e5;
const MAX_AGE_DAYS = Number(process.env.KC_MAX_AGE_DAYS || 10); // ignore items older than this when first discovered
const KEEP_DAYS = Number(process.env.KC_KEEP_DAYS || 30); // archive window (every story is published in five languages)
const MAX_ARTICLES = Number(process.env.KC_MAX_ARTICLES || 1500); // English-language stories
const MAX_NATIVE = Number(process.env.KC_MAX_NATIVE || 500); // stories per other language (fr, de, es, pt)
const ENRICH_LIMIT = Number(process.env.KC_ENRICH_LIMIT || 260);
const SKIP_GDELT = process.env.KC_SKIP_GDELT === '1';

const log = (...a) => console.log(...a);

async function readJson(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { return fallback; }
}

function parseDate(s) {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function collectFeeds(feeds) {
  const status = [];
  const items = [];
  await pool(feeds, 6, async (src) => {
    const t0 = Date.now();
    try {
      const { text } = await fetchText(src.url);
      const { items: raw } = parseFeed(text);
      for (const it of raw) items.push({ ...it, source: src, publisher: src.name });
      status.push({ id: src.id, name: src.name, url: src.url, homepage: src.homepage, kind: src.kind, ok: true, items: raw.length, ms: Date.now() - t0 });
    } catch (e) {
      status.push({ id: src.id, name: src.name, url: src.url, homepage: src.homepage, kind: src.kind, ok: false, error: String(e.message || e).slice(0, 120) });
    }
  });
  return { items, status };
}

async function collectBing(cfg) {
  const status = [];
  const items = [];
  await pool(cfg.queries, 3, async (q) => {
    try {
      await sleep(300 + Math.random() * 700);
      const { text } = await fetchText(cfg.endpoint + encodeURIComponent(q.q));
      const raw = parseBing(text);
      const src = { id: 'bing', name: 'Bing News search', kind: 'general', tier: 3, hintCountry: q.hintCountry, hintRegion: q.hintRegion };
      for (const it of raw) {
        if (!isHttpUrl(it.url) || /bing\.com|msn\.com/i.test(hostOf(it.url))) continue;
        items.push({ ...it, source: src, publisher: it.sourceName || publisherFromUrl(it.url) });
      }
      status.push({ q: q.q, ok: true, items: raw.length });
    } catch (e) {
      status.push({ q: q.q, ok: false, error: String(e.message || e).slice(0, 120) });
    }
  });
  return { items, status };
}

async function collectGdelt(cfg) {
  const status = [];
  const items = [];
  let consecutiveFailures = 0;
  for (const g of cfg.groups) {
    // GDELT often rate-limits shared CI addresses; stop early instead of spending minutes on back-off.
    if (consecutiveFailures >= 2) { status.push({ region: g.region, ok: false, error: 'skipped after repeated rate limiting' }); continue; }
    const query = `${cfg.query} sourcelang:english (${g.countries.map((c) => `sourcecountry:${c}`).join(' OR ')})`;
    const url = `${cfg.endpoint}?query=${encodeURIComponent(query)}&mode=artlist&format=json&maxrecords=75&timespan=3d&sort=datedesc`;
    let ok = false;
    for (let attempt = 0; attempt < 2 && !ok; attempt++) {
      try {
        const { text } = await fetchText(url, { accept: 'application/json', timeout: 30000 });
        const raw = parseGdelt(text);
        const src = { id: 'gdelt', name: 'GDELT', kind: 'general', tier: 3, hintRegion: undefined };
        for (const it of raw) items.push({ ...it, source: src, publisher: publisherFromUrl(it.url) });
        status.push({ region: g.region, ok: true, items: raw.length });
        ok = true;
      } catch (e) {
        if (attempt === 1) status.push({ region: g.region, ok: false, error: String(e.message || e).slice(0, 120) });
        else await sleep(15000 * (attempt + 1)); // GDELT rate-limits shared runner IPs; back off generously
      }
    }
    consecutiveFailures = ok ? 0 : consecutiveFailures + 1;
    await sleep(8000); // GDELT asks for at most one request every five seconds
  }
  return { items, status };
}

const HISTORY_TERMS = /\b(church|christian|christianity|pope|papal|bishop|archbishop|cathedral|basilica|monaster|monk|nun|saint|st\. [A-Z]|reformation|luther|calvin|wesley|bible|gospel|jesuit|franciscan|dominican order|catholic|orthodox|protestant|anglican|baptist|methodist|presbyterian|missionar|crusade|council of|ecumenical|patriarch|evangelical|apostle|martyr|canoniz|beatif|vatican|holy see|christmas|easter|abbey|theolog|hymn|clergy|priest)\w*/i;

async function updateHistory(existing) {
  const out = { ...existing };
  const now = new Date();
  for (let offset = 0; offset < 3; offset++) {
    const d = new Date(now.getTime() + offset * DAY);
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const key = `${mm}-${dd}`;
    if (out[key]?.events?.length && offset > 0) continue;
    try {
      const { text } = await fetchText(`https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/events/${mm}/${dd}`, { accept: 'application/json' });
      const events = (JSON.parse(text).events || [])
        .filter((e) => HISTORY_TERMS.test(e.text))
        .map((e) => {
          const page = (e.pages || []).find((p) => HISTORY_TERMS.test(`${p.title} ${p.extract || ''}`)) || (e.pages || [])[0];
          return { year: e.year, text: e.text, url: page?.content_urls?.desktop?.page || '', page: page?.normalizedtitle || page?.title || '' };
        })
        .sort((a, b) => a.year - b.year)
        .slice(0, 12);
      out[key] = { fetched: now.toISOString(), events };
    } catch (e) {
      log(`  history ${key}: ${e.message}`);
    }
  }
  // Keep only the last ~10 days of keys.
  const keys = Object.keys(out).sort();
  if (keys.length > 14) for (const k of keys.slice(0, keys.length - 14)) delete out[k];
  return out;
}

function buildArticle(it, now, enrichMeta) {
  const src = it.source;
  const description = it.description || enrichMeta?.description || '';
  const title = it.title.replace(/\s+[-–|]\s+[^-–|]{2,40}$/, (m) => (it.publisher && m.includes(it.publisher) ? '' : m)).trim();
  const summary = summarize(description, title);
  const known = parseDate(it.date) || parseDate(enrichMeta?.published);
  let date = known || now;
  if (date > new Date(now.getTime() + 2 * 36e5)) date = now;
  const canonical = canonicalUrl(it.url);
  const place = detectPlace({ title, summary: cleanDescription(description).slice(0, 600), hintCountry: src.hintCountry, hintRegion: src.hintRegion, homeCountry: src.homeCountry || src.focusCountry, focusCountry: src.focusCountry, lang: src.lang || 'en' });
  const { category, categories } = categorize({ title, summary: cleanDescription(description), source: src });
  const sections = sectionsFor({ title, summary, url: it.url, source: src, categories });
  const image = it.image || enrichMeta?.image || '';
  const id = shortHash(canonical);
  return {
    id,
    slug: `${slugify(title)}-${id}`,
    title,
    summary,
    url: it.url,
    canonical,
    publisher: (src.kind === 'general' && enrichMeta?.siteName && enrichMeta.siteName.length < 50 && /^[a-z0-9.-]+$/i.test(it.publisher)) ? enrichMeta.siteName : it.publisher,
    publisherHome: src.homepage || `https://${hostOf(it.url)}`,
    sourceId: src.id,
    kind: src.kind,
    tier: src.tier || 3,
    author: it.author || '',
    date: date.toISOString(),
    firstSeen: now.toISOString(),
    country: place.country,
    countries: place.countries,
    region: place.region,
    category,
    categories,
    sections,
    image,
    imageCredit: image ? it.publisher : '',
    alsoReportedBy: [],
    ...(src.lang && src.lang !== 'en' ? { lang: src.lang } : {}), // original language of a non-English outlet
    ...(known ? {} : { undated: true }), // publisher gave no date: shown as "first seen", never ranked as fresh
  };
}

async function main() {
  const now = new Date();
  await mkdir(DATA, { recursive: true });
  const sources = JSON.parse(await readFile(path.join(ROOT, 'config/sources.json'), 'utf8'));
  const archive = await readJson(path.join(DATA, 'articles.json'), { articles: [] });
  const known = new Set();
  for (const a of archive.articles) {
    known.add(a.canonical);
    for (const o of a.alsoReportedBy || []) known.add(o.canonical);
  }
  log(`Archive: ${archive.articles.length} stories`);

  log('Fetching RSS feeds…');
  const feeds = await collectFeeds(sources.feeds);
  log(`  ${feeds.status.filter((s) => s.ok).length}/${sources.feeds.length} feeds ok, ${feeds.items.length} items`);
  for (const s of feeds.status.filter((x) => !x.ok)) log(`  ✗ ${s.name}: ${s.error}`);

  log('Searching Bing News…');
  const bing = await collectBing(sources.bing);
  log(`  ${bing.status.filter((s) => s.ok).length}/${sources.bing.queries.length} queries ok, ${bing.items.length} items`);

  let gdelt = { items: [], status: [] };
  if (!SKIP_GDELT) {
    log('Querying GDELT…');
    gdelt = await collectGdelt(sources.gdelt);
    log(`  ${gdelt.status.filter((s) => s.ok).length}/${sources.gdelt.groups.length} groups ok, ${gdelt.items.length} items`);
  }

  // ---- filter -------------------------------------------------------------
  const stats = { raw: 0, old: 0, known: 0, offTopic: 0, invalid: 0, kept: 0 };
  const candidates = [];
  const seenNow = new Set();
  for (const it of [...feeds.items, ...bing.items, ...gdelt.items]) {
    stats.raw++;
    if (!it.title || !isHttpUrl(it.url)) { stats.invalid++; continue; }
    const canonical = canonicalUrl(it.url);
    if (known.has(canonical) || seenNow.has(canonical)) { stats.known++; continue; }
    const d = parseDate(it.date);
    if (d && now - d > MAX_AGE_DAYS * DAY) { stats.old++; continue; }
    const rel = relevance({ title: it.title, summary: cleanDescription(it.description).slice(0, 800), kind: it.source.kind, lang: it.source.lang || 'en' });
    if (!rel.keep) { stats.offTopic++; continue; }
    seenNow.add(canonical);
    candidates.push(it);
  }

  // ---- enrich from publisher metadata ---------------------------------------
  const needs = candidates.filter((c) => !c.description || !c.image || !c.date).slice(0, ENRICH_LIMIT);
  log(`Enriching ${needs.length} stories from publisher metadata…`);
  const metaByUrl = new Map();
  await pool(needs, 10, async (c) => {
    const m = await fetchMeta(c.url);
    if (m) metaByUrl.set(c.url, m);
  });

  const fresh = [];
  for (const c of candidates) {
    const meta = metaByUrl.get(c.url);
    // General-search items get a second relevance check now that a description is available.
    if (c.source.kind === 'general' && meta?.description) {
      const rel = relevance({ title: c.title, summary: meta.description, kind: 'general' });
      if (!rel.keep) { stats.offTopic++; continue; }
    }
    // Ignore items whose page could not be confirmed and which only exist in search results without any description.
    if (c.source.kind === 'general' && !c.description && !meta) { stats.invalid++; continue; }
    fresh.push(buildArticle(c, now, meta));
  }
  stats.kept = fresh.length;
  log(`New stories: ${fresh.length}`, stats);

  // ---- merge, de-duplicate, prune ----------------------------------------
  // Re-apply the current rules to stored stories so classification improvements are retroactive.
  const sourceById = new Map(sources.feeds.map((f) => [f.id, f]));
  const stored = archive.articles.map((a) => {
    const src = sourceById.get(a.sourceId) || { kind: a.kind };
    const summary = /<|&lt;|&#|^La noticia |appeared first on|apareceu primeiro|est apparu en premier|erschien zuerst/.test(a.summary) ? summarize(a.summary, a.title) : a.summary;
    const place = detectPlace({ title: a.title, summary, homeCountry: src.homeCountry || src.focusCountry, focusCountry: src.focusCountry, lang: src.lang || 'en' });
    const keepPlace = place.region === 'global' && a.region !== 'global'; // search hints are not stored; keep earlier result
    const { category, categories } = categorize({ title: a.title, summary, source: src });
    const sections = sectionsFor({ title: a.title, summary, url: a.url, source: src, categories });
    return { ...a, summary, ...(keepPlace ? {} : { country: place.country, countries: place.countries, region: place.region }), category, categories, sections, stored: true };
  });
  let merged = cluster([...stored, ...fresh]);
  const cutoff = now.getTime() - KEEP_DAYS * DAY;
  merged = merged
    .filter((a) => new Date(a.date).getTime() >= cutoff)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  // Each language keeps its own quota, so native-language outlets never push English stories out.
  const perLang = {};
  merged = merged
    .filter((a) => { const l = a.lang || 'en'; perLang[l] = (perLang[l] || 0) + 1; return perLang[l] <= (l === 'en' ? MAX_ARTICLES : MAX_NATIVE); })
    .map(({ stored: _s, ...a }) => a);
  log(`Stories per language: ${JSON.stringify(Object.fromEntries(Object.entries(perLang).map(([l, n]) => [l, Math.min(n, l === 'en' ? MAX_ARTICLES : MAX_NATIVE)])))}`);

  const added = merged.filter((a) => !archive.articles.some((o) => o.id === a.id)).length;
  log(`Archive after merge: ${merged.length} stories (${added} new headlines, ${fresh.length - added} merged as additional coverage)`);

  await writeFile(path.join(DATA, 'articles.json'), JSON.stringify({ updated: now.toISOString(), count: merged.length, articles: merged }, null, 1));

  const history = await updateHistory(await readJson(path.join(DATA, 'history.json'), {}));
  await writeFile(path.join(DATA, 'history.json'), JSON.stringify(history, null, 1));

  const meta = {
    updated: now.toISOString(),
    stats: { ...stats, added, total: merged.length },
    feeds: feeds.status.sort((a, b) => a.name.localeCompare(b.name)),
    bing: bing.status,
    gdelt: gdelt.status,
  };
  await writeFile(path.join(DATA, 'meta.json'), JSON.stringify(meta, null, 1));
  log('Done.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
