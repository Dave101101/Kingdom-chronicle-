#!/usr/bin/env node
// Downloads freely redistributable Bible translations from eBible.org (VPL format) and stores
// them as static JSON: bible/<key>/index.json and bible/<key>/<BOOK>.json.
// Run occasionally (manual GitHub Action); the texts do not change.
import { mkdir, writeFile, readFile, rm, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { stripHtml } from './lib/text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'bible');
const UA = 'KingdomChronicle/1.0 (+https://github.com/Dave101101/Kingdom-chronicle-)';
const only = process.argv.slice(2);

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function licence(id) {
  try {
    const html = (await get(`https://ebible.org/find/details.php?id=${id}`)).toString('utf8');
    const text = stripHtml(html).replace(/\s+/g, ' ');
    const m = /(Public Domain|public domain|Creative Commons[^.]{0,120}|CC BY[^.]{0,60}|Copyright[^.]{0,200})/i.exec(text);
    const title = (/<title>([^<]+)<\/title>/i.exec(html) || [])[1] || '';
    return { statement: m ? m[1].trim() : '', title: stripHtml(title).trim() };
  } catch (e) {
    return { statement: '', title: '', error: e.message };
  }
}

const FREE = /public domain|creative commons|cc by|cc-by|domaine public|dominio p[uú]blico|dom[ií]nio p[uú]blico|gemeinfrei/i;
const NON_FREE = /\bnc\b|non-?commercial|\bnd\b|no ?deriv|all rights reserved/i;

function parseVpl(txt) {
  const books = new Map();
  for (const line of txt.split(/\r?\n/)) {
    const m = /^([1-4A-Z][A-Z0-9]{2}) (\d+):(\d+) (.*)$/.exec(line.trim());
    if (!m) continue;
    const [, book, c, v, text] = m;
    const clean = text.replace(/¶\s*/g, '').replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    if (!books.has(book)) books.set(book, []);
    const chapters = books.get(book);
    const ci = Number(c) - 1, vi = Number(v) - 1;
    while (chapters.length <= ci) chapters.push([]);
    const ch = chapters[ci];
    while (ch.length < vi) ch.push('');
    if (ch[vi]) ch[vi] += ' ' + clean; else ch[vi] = clean;
  }
  return books;
}

async function main() {
  const cfg = JSON.parse(await readFile(path.join(ROOT, 'config/bibles.json'), 'utf8'));
  const results = [];
  for (const t of cfg.translations) {
    if (only.length && !only.includes(t.key)) continue;
    let done = false;
    for (const id of t.ids) {
      try {
        const lic = await licence(id);
        console.log(`${t.key} ← ${id}: licence "${lic.statement}" ${lic.title ? `(${lic.title})` : ''}`);
        if (!FREE.test(lic.statement) || NON_FREE.test(lic.statement)) {
          console.log(`  skipped: licence not confirmed as free to redistribute`);
          continue;
        }
        const zip = await get(`https://ebible.org/Scriptures/${id}_vpl.zip`);
        const tmp = path.join(os.tmpdir(), `kc-${id}`);
        await rm(tmp, { recursive: true, force: true });
        await mkdir(tmp, { recursive: true });
        await writeFile(path.join(tmp, 'b.zip'), zip);
        execFileSync('unzip', ['-o', '-q', 'b.zip'], { cwd: tmp });
        const txtFile = (await readdir(tmp)).find((f) => /_vpl\.txt$/i.test(f) || /\.txt$/i.test(f));
        if (!txtFile) throw new Error('no VPL text in archive');
        const books = parseVpl(await readFile(path.join(tmp, txtFile), 'utf8'));
        if (books.size < 27) throw new Error(`only ${books.size} books parsed`);
        const dir = path.join(OUT, t.key);
        await rm(dir, { recursive: true, force: true });
        await mkdir(dir, { recursive: true });
        const index = [];
        let verses = 0;
        for (const [code, chapters] of books) {
          await writeFile(path.join(dir, `${code}.json`), JSON.stringify(chapters));
          index.push({ b: code, v: chapters.map((c) => c.length) });
          verses += chapters.reduce((n, c) => n + c.filter(Boolean).length, 0);
        }
        await writeFile(path.join(dir, 'index.json'), JSON.stringify({
          key: t.key, lang: t.lang, abbr: t.abbr, name: t.name, source: `https://ebible.org/find/details.php?id=${id}`,
          ebibleId: id, licence: lic.statement, fetched: new Date().toISOString().slice(0, 10), books: index,
        }));
        console.log(`  ✓ ${books.size} books, ${verses} verses`);
        results.push({ key: t.key, id, books: books.size, verses });
        done = true;
        break;
      } catch (e) {
        console.log(`  ✗ ${id}: ${e.message}`);
      }
    }
    if (!done) console.log(`  ✗ ${t.key}: no usable source`);
  }
  console.log(JSON.stringify(results));
}

main().catch((e) => { console.error(e); process.exit(1); });
