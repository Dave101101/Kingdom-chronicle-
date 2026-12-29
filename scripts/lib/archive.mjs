// Archive limits, shared by the collector (fetch-news) and the site build, so a story removed
// from the archive never gets a page, a sitemap entry or an internal link.
export const MAX_ARTICLES = Number(process.env.KC_MAX_ARTICLES || 800); // English-language stories
export const MAX_NATIVE = Number(process.env.KC_MAX_NATIVE || 200); // stories per other language (fr, de, es, pt)

/** Keeps the newest stories within each language's quota. Returns { kept, counts }. */
export function applyCaps(articles, { maxEn = MAX_ARTICLES, maxNative = MAX_NATIVE } = {}) {
  const sorted = [...articles].sort((a, b) => new Date(b.date) - new Date(a.date));
  const counts = {};
  const kept = sorted.filter((a) => {
    const l = a.lang || 'en';
    counts[l] = (counts[l] || 0) + 1;
    return counts[l] <= (l === 'en' ? maxEn : maxNative);
  });
  const final = {};
  for (const a of kept) final[a.lang || 'en'] = (final[a.lang || 'en'] || 0) + 1;
  return { kept, counts: final };
}
