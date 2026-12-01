import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = (c) => JSON.parse(readFileSync(new URL(`../i18n/${c}.json`, import.meta.url), 'utf8'));
function shape(o, p = '') {
  if (Array.isArray(o)) return [`${p}[${o.length}]`];
  if (o && typeof o === 'object') return Object.keys(o).sort().flatMap((k) => shape(o[k], p ? `${p}.${k}` : k));
  return [p];
}
const en = shape(load('en')).filter((k) => !k.startsWith('meta.'));

for (const code of ['fr', 'de', 'es', 'pt']) {
  test(`${code} dictionary has the same keys as English`, () => {
    const other = shape(load(code)).filter((k) => !k.startsWith('meta.'));
    assert.deepEqual(other.filter((k) => !en.includes(k)), [], 'extra keys');
    assert.deepEqual(en.filter((k) => !other.includes(k)), [], 'missing keys');
  });
  test(`${code} placeholders match English`, () => {
    const e = load('en'), o = load(code);
    const walk = (a, b, p) => {
      if (typeof a === 'string') {
        const ph = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join();
        assert.equal(ph(b), ph(a), `placeholder mismatch at ${p}`);
      } else if (a && typeof a === 'object') for (const k of Object.keys(a)) if (k !== 'meta') walk(a[k], b[k], `${p}.${k}`);
    };
    walk(e, o, code);
  });
}
