// Text utilities: HTML stripping, entity decoding, extractive summaries, slugs, tokens.
import { createHash } from 'node:crypto';

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', middot: '·',
  eacute: 'é', egrave: 'è', ecirc: 'ê', aacute: 'á', agrave: 'à', acirc: 'â', iacute: 'í',
  oacute: 'ó', uacute: 'ú', ntilde: 'ñ', ccedil: 'ç', ouml: 'ö', uuml: 'ü', auml: 'ä',
  szlig: 'ß', copy: '©', reg: '®', trade: '™', laquo: '«', raquo: '»', deg: '°', euro: '€', pound: '£',
};

export function decodeEntities(str = '') {
  return String(str).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      try { return Number.isFinite(n) ? String.fromCodePoint(n) : m; } catch { return m; }
    }
    const v = NAMED_ENTITIES[code.toLowerCase()];
    return v ?? m;
  });
}

export function stripHtml(html = '') {
  let s = String(html);
  // Some feeds HTML-escape their markup (&lt;p&gt;…); unescape it first so the tags can be removed.
  if (/&lt;\/?[a-z][^&]{0,200}&gt;/i.test(s)) s = decodeEntities(s);
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = s.replace(/<(script|style|figure|figcaption|iframe|noscript|time)[\s\S]*?<\/\1>/gi, ' ');
  // Drupal "submitted by" markup: author profile links.
  s = s.replace(/<a[^>]*title=["']View user profile\.?["'][^>]*>[\s\S]*?<\/a>/gi, ' ');
  s = s.replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/h\d>/gi, '\n');
  s = s.replace(/<[^>]+>/g, ' ');
  s = decodeEntities(decodeEntities(s)); // some feeds double-encode
  return s.replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

export function cleanTitle(title = '') {
  return stripHtml(title).replace(/\s+/g, ' ').trim();
}

// Remove feed boilerplate such as "The post X appeared first on Y."
const BOILERPLATE = [
  /The post .{0,300}? appeared first on .{0,120}?\.?$/is,
  /(L[’']article|La entrada|O post|A entrada|Der Beitrag) .{0,300}? (est apparu en premier sur|se public[oó] primero en|apareceu primeiro em|erschien zuerst auf) .{0,120}?\.?$/is,
  /^La noticia [\s\S]{0,320}? (?:se public[oó] primero|fue publicada originalmente|se public[oó]) en (?:[^|]{0,80}\|\s*)?Vida Nueva\s*/i,
  /^La noticia .{0,300}? (fue publicada|se public[oó]) (originalmente |primero )?en .{0,120}?\.\s*/is,
  /^La noticia\s+/i,
  /La noticia .{0,300}? (fue publicada|se public[oó]) (originalmente |primero )?en .{0,160}$/is,
  /\b(Leer m[aá]s|Seguir leyendo|Lire la suite|Weiterlesen|Leia mais|Ler mais|Continuar lendo|Continue a ler)\b.*$/is,
  /\b(Continue reading|Read more|Read all|Read the full (story|article)|Click here|Learn more)\b.*$/is,
  /\[(…|\.\.\.|&hellip;)\]\s*$/,
  /\(\s*(Photo|Image)[^)]{0,120}\)/gi,
  /^(By|From)\s+[A-Z][^\n]{0,60}\n/,
  /Subscribe to .{0,80}$/is,
];

export function cleanDescription(text = '') {
  let s = stripHtml(text);
  for (const re of BOILERPLATE) s = s.replace(re, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Extractive summary: the first sentences of the publisher-provided description,
 * capped by word count. Never invents content; returns '' when nothing usable exists.
 */
export function summarize(description = '', title = '', maxWords = 48) {
  let s = cleanDescription(description);
  if (!s) return '';
  // Drop a leading dateline like "LAGOS, Nigeria (CNA) —"
  s = s.replace(/^[A-Z][A-Z .'’-]{2,30}(,\s*[A-Z][\p{L} .'’-]{2,30}?)?\s*(\([^)]{1,40}\))?\s*[—–]\s*/u, '');
  // Drop a leading repetition of the headline.
  if (title && normalizeForCompare(s).startsWith(normalizeForCompare(title)) && s.length > title.length + 25) {
    s = s.slice(title.length).replace(/^[\s"”’:.,–—-]+/, '');
  }
  // If description merely repeats the title, it is not a summary.
  if (normalizeForCompare(s) === normalizeForCompare(title)) return '';
  if (normalizeForCompare(s).startsWith(normalizeForCompare(title)) && s.length < title.length + 25) return '';
  const sentences = s.match(/[^.!?]+(?:[.!?]+["'”’)]*|$)/g) || [s];
  let out = '';
  let words = 0;
  for (const sentence of sentences) {
    const w = sentence.trim().split(/\s+/).length;
    if (words > 0 && words + w > maxWords) break;
    out += (out ? ' ' : '') + sentence.trim();
    words += w;
    if (words >= maxWords * 0.6) break;
  }
  const tokens = out.split(/\s+/);
  if (tokens.length > maxWords + 8) out = tokens.slice(0, maxWords).join(' ').replace(/[,;:]$/, '') + '…';
  return out.trim();
}

export function normalizeForCompare(s = '') {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function slugify(s = '', max = 70) {
  const slug = s
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug.length <= max) return slug || 'story';
  return slug.slice(0, max).replace(/-[^-]*$/, '') || 'story';
}

export function shortHash(s, len = 10) {
  return createHash('sha1').update(String(s)).digest('hex').slice(0, len);
}

const STOP = new Set(('a an the and or but of to in on at for from by with as is are was were be been being has have had ' +
  'it its this that these those after before over under into about amid against new says said say will would can could ' +
  'not no more most than up out how why what who when where which as he she they we you his her their our your').split(' '));

/** Content-word tokens used for duplicate detection and related-story scoring. */
export function tokens(s = '') {
  return normalizeForCompare(s)
    .split(' ')
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(ies)$/, 'y').replace(/(?<=[a-z]{3})(es|s)$/, ''));
}

export function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export function overlapCoefficient(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / Math.min(A.size, B.size);
}

/** Canonical URL for de-duplication: drops tracking params, fragments, AMP and trailing slashes. */
export function canonicalUrl(url = '') {
  try {
    const u = new URL(url);
    u.hash = '';
    u.hostname = u.hostname.replace(/^(www|m|amp)\./, '');
    for (const k of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|mc_|ref|cmpid|ocid|taid|rss|source|feed)/i.test(k)) u.searchParams.delete(k);
    }
    let path = u.pathname.replace(/\/amp\/?$/, '/').replace(/\/+$/, '');
    return `${u.protocol === 'http:' ? 'https:' : u.protocol}//${u.hostname}${path}${u.search}`;
  } catch {
    return url;
  }
}

export function hostOf(url = '') {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

export function isHttpUrl(s) {
  return typeof s === 'string' && /^https?:\/\/[^\s"'<>]+$/i.test(s);
}

export function truncate(s = '', n = 160) {
  if (s.length <= n) return s;
  return s.slice(0, n).replace(/\s+\S*$/, '') + '…';
}
