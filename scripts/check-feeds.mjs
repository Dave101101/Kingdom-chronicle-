#!/usr/bin/env node
// Checks that feeds respond and parse. Usage:
//   npm run check-feeds                      # every feed in config/sources.json
//   npm run check-feeds -- URL [URL ...]     # specific candidate URLs
import { readFile } from 'node:fs/promises';
import { fetchText, parseFeed, pool } from './lib/feeds.mjs';

const args = process.argv.slice(2).flatMap((a) => a.split(/[\s,]+/)).filter(Boolean);
const urls = args.length ? args : JSON.parse(await readFile(new URL('../config/sources.json', import.meta.url), 'utf8')).feeds.map((f) => f.url);

const rows = await pool(urls, 6, async (url) => {
  try {
    const { text, finalUrl } = await fetchText(url, { timeout: 25000 });
    const { items, feedTitle } = parseFeed(text);
    const newest = items.map((i) => new Date(i.date)).filter((d) => !Number.isNaN(d.getTime())).sort((a, b) => b - a)[0];
    return `OK    ${url}  items=${items.length} images=${items.filter((i) => i.image).length} newest=${newest ? newest.toISOString().slice(0, 10) : '?'} title="${feedTitle}"${finalUrl !== url ? ` → ${finalUrl}` : ''}`;
  } catch (e) {
    return `FAIL  ${url}  ${e.message}`;
  }
});
console.log(rows.join('\n'));
