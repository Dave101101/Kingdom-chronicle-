// Fetching and parsing of RSS 2.0, RSS 1.0 (RDF), Atom, Bing News RSS and the GDELT DOC API.
import { XMLParser } from 'fast-xml-parser';
import { cleanTitle, decodeEntities, isHttpUrl, hostOf } from './text.mjs';

export const USER_AGENT = 'KingdomChronicleBot/1.0 (+https://github.com/Dave101101/Kingdom-chronicle-; free non-commercial news index; respects publisher copyright)';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  textNodeName: '#text',
  removeNSPrefix: false,
  processEntities: false,
  htmlEntities: false,
  trimValues: true,
  parseTagValue: false,
  isArray: (name) => ['item', 'entry', 'link', 'media:content', 'media:thumbnail', 'enclosure', 'category'].includes(name),
});

export async function fetchText(url, { timeout = 20000, accept = 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Accept: accept, 'Accept-Language': 'en' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 8 * 1024 * 1024) throw new Error('response too large');
    return { text: new TextDecoder('utf-8').decode(buf), finalUrl: res.url, contentType: res.headers.get('content-type') || '' };
  } finally {
    clearTimeout(timer);
  }
}

const txt = (v) => {
  if (v == null) return '';
  if (Array.isArray(v)) return txt(v[0]);
  if (typeof v === 'object') return txt(v['#text'] ?? v['@href'] ?? '');
  return String(v).replace(/^<!\[CDATA\[|\]\]>$/g, '');
};

function firstImageInHtml(html = '') {
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(decodeEntities(html));
  return m ? m[1] : '';
}

const BAD_IMAGE = /(feedburner|gravatar|pixel|tracking|1x1|spacer|blank\.gif|emoji|wp-includes|avatar|logo|doubleclick|share[-_]?button|icon)/i;

export function pickImage(item) {
  const candidates = [];
  for (const key of ['media:content', 'media:thumbnail']) {
    for (const m of [].concat(item[key] || [])) {
      const url = m?.['@url'];
      const medium = m?.['@medium'] || m?.['@type'] || 'image';
      if (url && /image|jpg|jpeg|png|webp/i.test(medium + url)) candidates.push(url);
      for (const t of [].concat(m?.['media:thumbnail'] || [])) if (t?.['@url']) candidates.push(t['@url']);
    }
  }
  const group = item['media:group'];
  if (group) for (const m of [].concat(group['media:content'] || [])) if (m?.['@url']) candidates.push(m['@url']);
  for (const e of [].concat(item.enclosure || [])) if (e?.['@url'] && /image/i.test(e['@type'] || 'image/jpeg')) candidates.push(e['@url']);
  if (item.image) candidates.push(txt(item.image.url || item.image));
  candidates.push(firstImageInHtml(txt(item['content:encoded'])));
  candidates.push(firstImageInHtml(txt(item.description)));
  candidates.push(firstImageInHtml(txt(item.content)));
  candidates.push(firstImageInHtml(txt(item.summary)));
  for (const c of candidates) {
    const u = decodeEntities(c || '').trim().replace(/^\/\//, 'https://');
    if (isHttpUrl(u) && !BAD_IMAGE.test(u)) return u.replace(/^http:/, 'https:');
  }
  return '';
}

// Some feeds (e.g. Drupal sites) omit <pubDate> but embed <time datetime="…"> in the item body.
function embeddedDate(it) {
  const m = /datetime=["'](\d{4}-\d{2}-\d{2}T[^"']+)["']/i.exec(decodeEntities(`${txt(it.description)} ${txt(it['content:encoded'])}`));
  return m ? m[1] : '';
}

function atomLink(links) {
  const arr = [].concat(links || []);
  const alt = arr.find((l) => (l?.['@rel'] || 'alternate') === 'alternate' && l?.['@href']) || arr.find((l) => l?.['@href']);
  return alt ? alt['@href'] : txt(arr[0]);
}

/** Parse an RSS/Atom/RDF document into raw items. */
export function parseFeed(xml) {
  const doc = parser.parse(xml);
  const channel = doc?.rss?.channel || doc?.['rdf:RDF']?.channel;
  let items = [];
  if (doc?.rss?.channel) items = [].concat(doc.rss.channel.item || []);
  else if (doc?.['rdf:RDF']) items = [].concat(doc['rdf:RDF'].item || []);
  else if (doc?.feed) items = [].concat(doc.feed.entry || []);
  else throw new Error('not an RSS or Atom document');
  const feedTitle = cleanTitle(txt(channel?.title || doc?.feed?.title));
  return {
    feedTitle,
    items: items.map((it) => ({
      title: cleanTitle(txt(it.title)),
      url: decodeEntities((doc?.feed ? atomLink(it.link) : txt(it.link) || txt(it.guid)) || '').trim(),
      description: txt(it.description) || txt(it.summary) || txt(it['content:encoded']) || txt(it.content),
      date: txt(it.pubDate) || txt(it['dc:date']) || txt(it.published) || txt(it.updated) || embeddedDate(it),
      image: pickImage(it),
      author: cleanTitle(txt(it['dc:creator']) || txt(it.author?.name || it.author)),
      sourceName: cleanTitle(txt(it.source) || txt(it['News:Source'])),
      raw: it,
    })),
  };
}

/** Bing wraps result links in an apiclick redirect; recover the publisher's URL. */
export function decodeBingLink(link) {
  try {
    const u = new URL(link);
    if (/bing\.com$/i.test(u.hostname) && u.searchParams.get('url')) return u.searchParams.get('url');
  } catch { /* ignore */ }
  return link;
}

export function parseBing(xml) {
  const { items } = parseFeed(xml);
  // Bing's own thumbnails are not used; images come from the publisher's page metadata instead.
  return items.map((it) => ({
    ...it,
    url: decodeBingLink(it.url),
    sourceName: cleanTitle(txt(it.raw['News:Source'])) || it.sourceName,
    image: '',
  }));
}

/** Parse GDELT DOC 2.0 artlist JSON. */
export function parseGdelt(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  return (data.articles || []).map((a) => {
    const d = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(a.seendate || '');
    return {
      title: cleanTitle(a.title),
      url: a.url,
      description: '',
      date: d ? `${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}:${d[6]}Z` : '',
      image: isHttpUrl(a.socialimage) ? a.socialimage : '',
      sourceName: '',
      domain: a.domain || hostOf(a.url),
      language: a.language,
    };
  });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Run async tasks with a concurrency limit. */
export async function pool(items, limit, fn) {
  const results = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      try { results[idx] = await fn(items[idx], idx); } catch (e) { results[idx] = { error: e }; }
    }
  });
  await Promise.all(workers);
  return results;
}
