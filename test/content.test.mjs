// Validates study content: references exist in the Bible data; every language mirrors English.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseRef } from '../scripts/lib/study.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const kjv = existsSync(new URL('../bible/web/index.json', import.meta.url)) ? read('bible/web/index.json') : null;
const verses = kjv ? Object.fromEntries(kjv.books.map((b) => [b.b, b.v])) : null;

for (const kind of ['prophecy', 'events']) {
  if (!existsSync(new URL(`../content/${kind}.en.json`, import.meta.url))) continue;
  const en = read(`content/${kind}.en.json`).topics;
  test(`${kind}: every reference is valid`, () => {
    for (const t of en) {
      for (const p of t.passages) {
        const r = parseRef(p.ref);
        assert.ok(r, `${t.slug}: bad ref format ${p.ref}`);
        if (!verses) continue;
        const v = verses[r.book];
        assert.ok(v, `${t.slug}: unknown book ${r.book}`);
        assert.ok(r.c <= v.length && (!r.c2 || r.c2 <= v.length), `${t.slug}: chapter out of range ${p.ref}`);
        if (r.v1) assert.ok(r.v1 <= v[r.c - 1] && r.v2 <= v[r.c - 1] && r.v1 <= r.v2, `${t.slug}: verse out of range ${p.ref} (chapter has ${v[r.c - 1]})`);
      }
      for (const rel of t.related || []) assert.ok(en.some((x) => x.slug === rel), `${t.slug}: unknown related ${rel}`);
    }
  });
  for (const lang of ['fr', 'de', 'es', 'pt']) {
    const f = `content/${kind}.${lang}.json`;
    if (!existsSync(new URL(`../${f}`, import.meta.url))) continue;
    test(`${kind}.${lang} mirrors English structure`, () => {
      const other = read(f).topics;
      assert.deepEqual(other.map((t) => t.slug), en.map((t) => t.slug));
      en.forEach((t, i) => {
        const o = other[i];
        assert.deepEqual(o.passages.map((p) => p.ref), t.passages.map((p) => p.ref), `${lang}/${t.slug} refs`);
        assert.deepEqual(o.related || [], t.related || [], `${lang}/${t.slug} related`);
        for (const k of ['explanation', 'context', 'background', 'significance', 'history', 'interpretations', 'people', 'events']) {
          assert.equal((o[k] || []).length, (t[k] || []).length, `${lang}/${t.slug}.${k} length`);
        }
        assert.ok(o.title && o.summary, `${lang}/${t.slug} title/summary`);
        if (t.testament) assert.equal(o.testament, t.testament);
      });
    });
  }
}
