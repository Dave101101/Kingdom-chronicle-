// Reads the publisher's own share metadata (Open Graph / meta description) for stories whose
// feed entry lacks a summary or image. Only the first part of the page is read; article bodies are never stored.
import { USER_AGENT } from './feeds.mjs';
import { decodeEntities, isHttpUrl } from './text.mjs';

function metaContent(html, keys) {
  for (const key of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*content=["']([^"']*)["']`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${key}["']`, 'i');
    const m = re1.exec(html) || re2.exec(html);
    if (m && m[1].trim()) return decodeEntities(decodeEntities(m[1].trim()));
  }
  return '';
}

export function extractMeta(html, baseUrl) {
  const head = html.slice(0, 400000);
  let image = metaContent(head, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']);
  if (image && !/^https?:/i.test(image)) {
    try { image = new URL(image, baseUrl).href; } catch { image = ''; }
  }
  const canonical = (/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(head) || [])[1] || '';
  return {
    description: metaContent(head, ['og:description', 'description', 'twitter:description']),
    image: isHttpUrl(image) ? image.replace(/^http:/, 'https:') : '',
    siteName: metaContent(head, ['og:site_name', 'application-name']),
    published: metaContent(head, ['article:published_time', 'datePublished', 'pubdate', 'date']),
    canonical: isHttpUrl(canonical) ? canonical : '',
  };
}

export async function fetchMeta(url, timeout = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' } });
    if (!res.ok || !/html/i.test(res.headers.get('content-type') || '')) return null;
    // Read only the beginning of the page (metadata lives in <head>).
    const reader = res.body.getReader();
    let html = '';
    const dec = new TextDecoder();
    while (html.length < 400000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += dec.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    try { await reader.cancel(); } catch { /* ignore */ }
    return { ...extractMeta(html, res.url), finalUrl: res.url };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
