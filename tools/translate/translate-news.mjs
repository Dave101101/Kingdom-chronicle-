#!/usr/bin/env node
// Machine-translates news headlines and summaries into French, German, Spanish and Portuguese
// using open-source Opus-MT models (Helsinki-NLP, CC-BY 4.0) via transformers.js. No paid services.
// Output: data/translations.json  { updated, models, items: { [articleId]: { fr: { t, s }, ... } } }
// Translations are always labelled on the site as machine translation; originals stay available.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pipeline, env } from '@huggingface/transformers';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
env.cacheDir = path.join(HERE, '.cache');
env.allowLocalModels = false;

const LIMIT = Number(process.env.KC_MT_LIMIT || 200); // articles per language per run
const MINUTES = Number(process.env.KC_MT_MINUTES || 12); // overall time budget
const deadline = Date.now() + MINUTES * 60e3;

// Candidate models per language, tried in order. `prefix` is a target-language token for multi-target models.
const MODELS = {
  fr: [{ id: 'Xenova/opus-mt-en-fr' }],
  de: [{ id: 'Xenova/opus-mt-en-de' }],
  es: [{ id: 'Xenova/opus-mt-en-es' }],
  pt: [{ id: 'Xenova/opus-mt-en-ROMANCE', prefix: '>>pt<< ' }, { id: 'Xenova/opus-mt-tc-big-en-pt', prefix: '>>por<< ' }, { id: 'Xenova/m2m100_418M', m2m: 'pt' }],
};

const readJson = async (f, fb) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return fb; } };

async function loadModel(lang) {
  for (const m of MODELS[lang]) {
    try {
      const t0 = Date.now();
      const translator = await pipeline('translation', m.id, { dtype: 'q8' });
      console.log(`  ${lang}: loaded ${m.id} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      return { translator, ...m };
    } catch (e) {
      console.log(`  ${lang}: ${m.id} unavailable (${String(e.message || e).slice(0, 120)})`);
    }
  }
  return null;
}

async function translate(model, text) {
  if (!text) return '';
  const input = (model.prefix || '') + text;
  const opts = model.m2m ? { src_lang: 'en', tgt_lang: model.m2m, max_new_tokens: 256 } : { max_new_tokens: 256 };
  const out = await model.translator(input, opts);
  return (Array.isArray(out) ? out[0]?.translation_text : out?.translation_text || '').trim();
}

// Simple sanity checks so broken output is never published.
function plausible(src, out) {
  if (!out) return false;
  if (out.length < src.length * 0.4 || out.length > src.length * 2.6) return false;
  if (/(\b\w+\b)(?:\s+\1\b){3,}/i.test(out)) return false; // repetition loop
  return true;
}

async function main() {
  const { articles = [] } = await readJson(path.join(ROOT, 'data/articles.json'), {});
  const store = await readJson(path.join(ROOT, 'data/translations.json'), { items: {}, models: {} });
  const ids = new Set(articles.map((a) => a.id));
  for (const id of Object.keys(store.items)) if (!ids.has(id)) delete store.items[id];

  // Only English stories are machine-translated; native-language stories are shown in their own edition.
  const ordered = [...articles].filter((a) => !a.lang || a.lang === 'en').sort((a, b) => new Date(b.date) - new Date(a.date));
  let total = 0;
  for (const lang of Object.keys(MODELS)) {
    if (Date.now() > deadline) break;
    const todo = ordered.filter((a) => !store.items[a.id]?.[lang]).slice(0, LIMIT);
    if (!todo.length) { console.log(`  ${lang}: up to date`); continue; }
    const model = await loadModel(lang);
    if (!model) continue;
    store.models[lang] = model.id;
    let done = 0, rejected = 0;
    for (const a of todo) {
      if (Date.now() > deadline) break;
      try {
        const t = await translate(model, a.title);
        const s = a.summary ? await translate(model, a.summary) : '';
        if (!plausible(a.title, t) || (a.summary && !plausible(a.summary, s))) { rejected++; continue; }
        store.items[a.id] = { ...(store.items[a.id] || {}), [lang]: { t, s } };
        done++;
      } catch (e) {
        rejected++;
      }
    }
    total += done;
    console.log(`  ${lang}: translated ${done} stories (${rejected} skipped), ${ordered.filter((a) => !store.items[a.id]?.[lang]).length} remaining`);
    await writeFile(path.join(ROOT, 'data/translations.json'), JSON.stringify({ ...store, updated: new Date().toISOString() }));
  }
  console.log(`Machine translation: ${total} new translations.`);
}

main().catch((e) => { console.error(e); process.exit(0); }); // never block the news update
