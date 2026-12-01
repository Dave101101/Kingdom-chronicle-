// Internationalisation: locale registry, dictionary lookup, pluralisation and localized names.
// Dictionaries live in i18n/<code>.json. English is served at the site root; other languages under /<code>/.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { COUNTRY_ISO, REGIONS } from './geo.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../i18n');
export const LOCALE_CODES = ['en', 'fr', 'de', 'es', 'pt'];
export const DEFAULT_LOCALE = 'en';

const cache = new Map();
function dict(code) {
  if (!cache.has(code)) cache.set(code, JSON.parse(readFileSync(path.join(DIR, `${code}.json`), 'utf8')));
  return cache.get(code);
}

function lookup(obj, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

const fill = (s, vars = {}) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));

export function getLocale(code) {
  const d = dict(code);
  const en = dict(DEFAULT_LOCALE);
  const meta = d.meta;
  const plural = new Intl.PluralRules(meta.intl);
  const regionNames = new Intl.DisplayNames([meta.intl], { type: 'region' });
  const dateFmt = new Intl.DateTimeFormat(meta.intl, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const longDate = new Intl.DateTimeFormat(meta.intl, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const timeFmt = new Intl.DateTimeFormat(meta.intl, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

  /** Raw value (string, array or object), falling back to English. */
  const raw = (key) => {
    const v = lookup(d, key);
    return v === undefined ? lookup(en, key) : v;
  };
  /** Translated string with {placeholders}. Plural objects take vars.n. */
  const t = (key, vars) => {
    let v = raw(key);
    if (v && typeof v === 'object' && !Array.isArray(v)) v = v[plural.select(Number(vars?.n ?? 0))] ?? v.other;
    if (v === undefined) return key;
    return fill(v, vars);
  };

  const L = {
    code,
    meta,
    prefix: code === DEFAULT_LOCALE ? '' : `/${code}`,
    t,
    raw,
    fill,
    /** Locale-prefixed internal URL. */
    url: (p) => (code === DEFAULT_LOCALE ? p : `/${code}${p}`),
    fmtDate: (iso) => dateFmt.format(new Date(iso)),
    fmtDateTime: (iso) => `${dateFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))} UTC`,
    fmtDayMonth: (iso) => longDate.format(new Date(iso)),
    region: (r) => raw(`region.${r}`) || REGIONS[r] || r,
    cat: (slug) => (raw(`cat.${slug}`) || raw('cat.church-news'))[0],
    catBlurb: (slug) => (raw(`cat.${slug}`) || [])[1] || '',
    sec: (slug) => (raw(`sec.${slug}`) || [slug])[0],
    secBlurb: (slug) => (raw(`sec.${slug}`) || [])[1] || '',
    /** Country (or region label used as a place) in this language. */
    country: (name) => {
      if (!name) return '';
      if (name === 'International') return raw('ui.international');
      if (name === 'Holy Land') return raw('region.holy_land');
      const regionKey = Object.entries(REGIONS).find(([, v]) => v === name)?.[0];
      if (regionKey) return raw(`region.${regionKey}`);
      const iso = COUNTRY_ISO[name];
      if (!iso || code === DEFAULT_LOCALE) return name;
      try { return regionNames.of(iso) || name; } catch { return name; }
    },
    langName: (c) => raw(`lang_names.${c}`) || c,
  };
  return L;
}

export const LOCALES = LOCALE_CODES.map((c) => dict(c).meta);
