#!/usr/bin/env node
// Verifies the built site: every internal link and every sitemap entry points to a file in dist/.
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const exists = async (p) => { try { await stat(p); return true; } catch { return false; } };
async function target(urlPath) {
  const clean = decodeURIComponent(urlPath.split('#')[0].split('?')[0]);
  if (!clean) return true;
  const p = path.join(DIST, clean);
  if (clean.endsWith('/')) return exists(path.join(p, 'index.html'));
  return (await exists(p)) || exists(path.join(p, 'index.html'));
}
async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}
const broken = new Map();
let pages = 0, links = 0;
const seen = new Map();
for await (const file of walk(DIST)) {
  if (!/\.(html|json)$/.test(file)) continue;
  if (file.includes(`${path.sep}bible-data${path.sep}`)) continue;
  const text = await readFile(file, 'utf8');
  pages++;
  const re = file.endsWith('.html') ? /\bhref="(\/[^"]*)"/g : /"(?:u|href)":"(\/[^"]*)"/g;
  for (const m of text.matchAll(re)) {
    const href = m[1].replace(/&amp;/g, '&');
    if (href.startsWith('//')) continue;
    links++;
    if (!seen.has(href)) seen.set(href, await target(href));
    if (!seen.get(href)) broken.set(href, path.relative(DIST, file));
  }
}
const sitemap = await readFile(path.join(DIST, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
const badLocs = [];
for (const l of locs) if (!(await target(l))) badLocs.push(l);
console.log(`Checked ${links} internal links in ${pages} files and ${locs.length} sitemap entries.`);
console.log(`Broken links: ${broken.size}${broken.size ? '\n' + [...broken].slice(0, 15).map(([h, f]) => `  ${h}  (in ${f})`).join('\n') : ''}`);
console.log(`Broken sitemap entries: ${badLocs.length}${badLocs.length ? '\n  ' + badLocs.slice(0, 15).join('\n  ') : ''}`);
process.exit(broken.size || badLocs.length ? 1 : 0);
