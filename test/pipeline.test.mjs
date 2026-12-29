// Unit tests for the news pipeline. Fixtures below are synthetic test inputs, never published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, canonicalUrl, slugify, stripHtml } from '../scripts/lib/text.mjs';
import { detectPlace } from '../scripts/lib/geo.mjs';
import { relevance, categorize, sectionsFor } from '../scripts/lib/classify.mjs';
import { parseFeed, decodeBingLink, parseGdelt } from '../scripts/lib/feeds.mjs';
import { cluster, sameStory } from '../scripts/lib/dedupe.mjs';
import { extractMeta } from '../scripts/lib/enrich.mjs';

test('summaries are extracted from the publisher description, never invented', () => {
  const d = '<p>LAGOS, Nigeria (Test) — First sentence here. Second sentence follows.</p><p>The post Example appeared first on Example News.</p>';
  assert.equal(summarize(d, 'Headline'), 'First sentence here. Second sentence follows.');
  assert.equal(summarize('', 'Headline'), '');
  assert.equal(summarize('Same as headline', 'Same as headline'), '');
  assert.equal(stripHtml('Faith &amp; works &#8217;s'), 'Faith & works ’s');
});

test('canonical URLs drop tracking parameters', () => {
  assert.equal(canonicalUrl('http://www.example.com/a/b/?utm_source=x&id=3#top'), 'https://example.com/a/b?id=3');
  assert.equal(slugify('Pope Leo’s visit to Türkiye & Lebanon'), 'pope-leos-visit-to-turkiye-lebanon');
});

test('place detection', () => {
  const p = (title, extra = {}) => detectPlace({ title, ...extra });
  assert.equal(p('Gunmen kill worshippers in Plateau State').country, 'Nigeria');
  assert.equal(p('Church leaders in Papua New Guinea call for calm').country, 'Papua New Guinea');
  assert.equal(p('Bishops in South Sudan appeal for peace').country, 'South Sudan');
  assert.equal(p('Churches across Latin America mark Advent').region, 'south-america');
  assert.equal(p('Georgia pastor charged').country, 'United States');
  assert.equal(p('Georgian Orthodox Church elects patriarch').country, 'Georgia');
  assert.equal(p('Christian Pulisic scores twice').country, 'International');
  assert.equal(p('A global day of prayer', { homeCountry: 'Australia' }).country, 'Australia');
  assert.equal(p('Pope meets patriarch at the Vatican').region, 'europe');
});

test('relevance filter', () => {
  assert.equal(relevance({ title: 'Christian Pulisic scores in derby', summary: 'Football match report', kind: 'general' }).keep, false);
  assert.equal(relevance({ title: 'Church in Kenya opens new school for orphans', summary: 'The Anglican diocese said…', kind: 'general' }).keep, true);
  assert.equal(relevance({ title: 'Daily Readings for Monday', summary: '', kind: 'christian' }).keep, false);
  assert.equal(relevance({ title: 'Stock markets fall sharply', summary: 'Shares fell', kind: 'general' }).keep, false);
});

test('categorisation', () => {
  assert.equal(categorize({ title: 'Militants abduct pastor and burn church in Nigeria' }).category, 'persecution');
  assert.equal(categorize({ title: 'Court upholds religious freedom of Christian baker' }).category, 'religious-freedom');
  assert.equal(categorize({ title: 'Bible translation reaches unreached language group' }).category, 'missions');
  assert.equal(categorize({ title: 'Seminary launches theological education programme for students' }).category, 'education');
  assert.equal(categorize({ title: 'Christian charity sends relief to flood victims' }).category, 'humanitarian');
  assert.equal(categorize({ title: 'New parish hall opens in village' }).category, 'church-news');
  assert.ok(sectionsFor({ title: 'Opinion: Why the church must listen', url: 'https://x.org/news' }).includes('opinion'));
  assert.ok(sectionsFor({ title: 'Archaeologists find ancient church dating to fourth century', url: 'https://x.org/a' }).includes('history'));
});

test('RSS, Atom and search parsing', () => {
  const rss = `<?xml version="1.0"?><rss xmlns:media="http://search.yahoo.com/mrss/"><channel><title>T</title>
    <item><title>A &amp; B</title><link>https://ex.org/a</link><description><![CDATA[<p>Hello <b>world</b>.</p>]]></description>
    <pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate><media:content url="https://ex.org/i.jpg" medium="image"/></item></channel></rss>`;
  const { items } = parseFeed(rss);
  assert.equal(items[0].title, 'A & B');
  assert.equal(items[0].url, 'https://ex.org/a');
  assert.equal(items[0].image, 'https://ex.org/i.jpg');
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>E</title><link rel="alternate" href="https://ex.org/e"/><updated>2026-11-30T10:00:00Z</updated><summary>S</summary></entry></feed>`;
  assert.equal(parseFeed(atom).items[0].url, 'https://ex.org/e');
  assert.equal(decodeBingLink('http://www.bing.com/news/apiclick.aspx?ref=FexRss&url=https%3a%2f%2fex.org%2fstory&c=1'), 'https://ex.org/story');
  const g = parseGdelt({ articles: [{ url: 'https://ex.org/g', title: 'G', seendate: '20261130T101500Z', domain: 'ex.org' }] });
  assert.equal(g[0].date, '2026-11-30T10:15:00Z');
});

test('duplicates are merged with every publisher kept', () => {
  const base = { date: '2026-11-30T10:00:00Z', firstSeen: '2026-11-30T10:00:00Z', summary: '', image: '' };
  const a = { ...base, id: 'a', title: 'Gunmen kill 12 Christians in attack on village in Plateau State', publisher: 'One', url: 'https://one.org/x', canonical: 'https://one.org/x', tier: 1 };
  const b = { ...base, id: 'b', title: 'Gunmen kill 12 Christians in village attack, Plateau State', publisher: 'Two', url: 'https://two.org/y', canonical: 'https://two.org/y', tier: 3 };
  const c = { ...base, id: 'c', title: 'Pope names new archbishop of Lagos', publisher: 'Three', url: 'https://three.org/z', canonical: 'https://three.org/z', tier: 2 };
  assert.ok(sameStory(a, b));
  const out = cluster([a, b, c]);
  assert.equal(out.length, 2);
  const merged = out.find((x) => x.id === 'a');
  assert.deepEqual(merged.alsoReportedBy.map((o) => o.publisher), ['Two']);
});

test('publisher metadata extraction', () => {
  const html = '<head><meta property="og:description" content="Desc &amp; more"><meta content="/img.jpg" property="og:image"><meta property="og:site_name" content="Ex"></head>';
  const m = extractMeta(html, 'https://ex.org/a');
  assert.equal(m.description, 'Desc & more');
  assert.equal(m.image, 'https://ex.org/img.jpg');
  assert.equal(m.siteName, 'Ex');
});

test('location heuristics for papal news and single-country monitors', () => {
  assert.equal(detectPlace({ title: 'Pope establishes prison ministry network', summary: 'coordinated by the Archbishop of Buenos Aires' }).country, 'Vatican City');
  assert.equal(detectPlace({ title: 'Pope to Italian Navy: build peace' }).country, 'Italy');
  assert.equal(detectPlace({ title: 'Convert’s appeal rejected', summary: 'arrested after the war with Israel', focusCountry: 'Iran' }).country, 'Iran');
  assert.equal(detectPlace({ title: 'Priest in Catalonia accused' }).country, 'Spain');
  assert.equal(summarize('&lt;p&gt;Escaped &lt;b&gt;markup&lt;/b&gt; is removed.&lt;/p&gt;', 'x'), 'Escaped markup is removed.');
});

test('Drupal feed markup and repeated headlines are removed from summaries', () => {
  const d = '&lt;span&gt;Global Prayer for Peace&lt;/span&gt; &lt;span&gt;&lt;a title="View user profile." href="/user/1"&gt;albin&lt;/a&gt;&lt;/span&gt; &lt;time datetime="2026-12-01T10:00:00Z"&gt;Tue&lt;/time&gt; &lt;p&gt;Churches around the world will pray for peace in Ukraine this Sunday.&lt;/p&gt;';
  assert.equal(summarize(d, 'Global Prayer for Peace'), 'Churches around the world will pray for peace in Ukraine this Sunday.');
});

test('stories from French, German, Spanish and Portuguese outlets are placed and categorised', () => {
  assert.equal(detectPlace({ title: 'CNBB divulga nota sobre eleições no Brasil' }).country, 'Brazil');
  assert.equal(detectPlace({ title: 'Les évêques de France réunis à Lourdes' }).country, 'France');
  assert.equal(detectPlace({ title: 'Bischöfe in Deutschland beraten' }).country, 'Germany');
  assert.equal(detectPlace({ title: 'La Iglesia en América Latina ante la migración' }).region, 'south-america');
  assert.equal(detectPlace({ title: 'Georgia pastor arrested' }).country, 'United States');
  assert.equal(categorize({ title: 'El papa nombra nuevo obispo de Córdoba' }).category, 'leaders');
  assert.equal(categorize({ title: 'Cáritas distribuye ayuda humanitaria a refugiados' }).category, 'humanitarian');
  assert.equal(categorize({ title: 'China Sentences Pastor to 6½ Years' }).category, 'persecution');
  assert.equal(relevance({ title: 'Evangelio del día: martes 29', kind: 'christian', lang: 'es' }).keep, false);
  assert.equal(relevance({ title: 'El papa León XIV visita Turquía', kind: 'christian', lang: 'es' }).keep, true);
  assert.equal(summarize('La misa se celebró en Aparecida. La entrada Misa en Aparecida se publicó primero en Vida Nueva.', 'x'), 'La misa se celebró en Aparecida.');
});

test('"the Saviour" in Spanish and Portuguese is not the country El Salvador', () => {
  assert.equal(detectPlace({ title: 'Natal na noite do povo cubano', summary: 'Cuba celebra o nascimento do Salvador.', lang: 'pt' }).country, 'Cuba');
  assert.equal(detectPlace({ title: 'El Salvador ha nacido para todos', lang: 'es' }).country, 'International');
  assert.equal(detectPlace({ title: 'Obispos de El Salvador piden diálogo', lang: 'es' }).country, 'El Salvador');
  assert.equal(detectPlace({ title: 'El Salvador bans gangs, church reacts', lang: 'en' }).country, 'El Salvador');
});

test('Vida Nueva publication notice is removed from summaries', () => {
  const s = 'La noticia Sacerdote español es extraditado a México se publicó primero en Noticias religiosas de última hora | Vida Nueva La oficina de Comunicación informó que uno de sus sacerdotes fue extraditado a México.';
  assert.equal(summarize(s, 'Sacerdote español es extraditado a México'), 'La oficina de Comunicación informó que uno de sus sacerdotes fue extraditado a México.');
});

test('archive keeps the newest stories within each language quota', async () => {
  const { applyCaps } = await import('../scripts/lib/archive.mjs');
  const mk = (n, lang) => Array.from({ length: n }, (_, i) => ({ id: `${lang}${i}`, lang: lang === 'en' ? undefined : lang, date: new Date(Date.UTC(2026, 0, 1) + i * 36e5).toISOString() }));
  const { kept, counts } = applyCaps([...mk(10, 'en'), ...mk(6, 'es'), ...mk(2, 'pt')], { maxEn: 4, maxNative: 3 });
  assert.deepEqual(counts, { en: 4, es: 3, pt: 2 });
  assert.deepEqual(kept.filter((a) => !a.lang).map((a) => a.id), ['en9', 'en8', 'en7', 'en6']);
  assert.deepEqual(kept.filter((a) => a.lang === 'es').map((a) => a.id), ['es5', 'es4', 'es3']);
});
