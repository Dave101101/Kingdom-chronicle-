# Kingdom Chronicle

**Reporting the Stories That Matter to Christianity.**

Kingdom Chronicle is a free, global, denominationally neutral Christian news publication. It automatically discovers Christian news from around the world, classifies it by category and country, removes duplicates and publishes it as a fast static website. It also includes a complete Bible reader, a Biblical Prophecy & End Times study section and a Biblical Events & Teachings section, all in **five languages** (English, French, German, Spanish and Portuguese). There are no accounts, subscriptions, paywalls or paid services.

Live site: **https://kingdom-chronicle.vercel.app** (installable as an app, works offline)

## How it works

```
GitHub Actions (every 2 hours)
  └─ scripts/fetch-news.mjs
       ├─ 40+ RSS feeds (Christian newsrooms, church bodies, religious-freedom monitors)
       ├─ Bing News RSS searches covering every region
       ├─ GDELT DOC API (worldwide English-language news)
       ├─ relevance filter → categories → country/region → extractive summary
       ├─ publisher metadata (og:description / og:image) for items missing them
       └─ duplicate detection → data/articles.json, data/meta.json, data/history.json
  └─ commits data/ to the repository
Vercel (on every commit)
  └─ scripts/build.mjs → dist/ (static HTML, RSS feed, sitemap, search index)
```

- **No fabricated news.** Every story links to a named original publisher. Summaries are the opening sentences of the publisher's own description. If none exists, the site says so.
- **Copyright.** The site stores only headlines, short extracts, links and publisher-supplied images, which are credited to the publisher. It never stores full article text.
- **Rankings** ("Most important", "Trending") use real signals only: how many outlets cover a story, how recent it is and its subject.

## Site sections

| Path | Content |
| --- | --- |
| `/` | Lead story, most important, latest, trending, persecution and religious freedom, regions, categories, opinion, global church, Christian history |
| `/world/{africa,europe,north-america,south-america,asia,oceania}/` | Regional news with country filters |
| `/country/{name}/` | Every country that has stories |
| `/category/{slug}/` | Church News, Persecution, Religious Freedom, Leaders, Missions, Events, Education, Humanitarian, Government, Global Developments |
| `/section/{opinion,history,global-church,special-reports}/` | Additional sections |
| `/latest/`, `/trending/`, `/search/` | Live desk, most-reported stories, full-archive search with country, region, category and date filters |
| `/article/{slug}/` | Summary, publisher, date, location, category, image, link to the original, "also reported by" and related stories |
| `/feed.xml`, `/sitemap.xml` | RSS and sitemap |

## Languages (i18n)

- Interface dictionaries: `i18n/{en,fr,de,es,pt}.json` (tests enforce identical keys and placeholders). English is served at `/`, other languages under `/fr/`, `/de/`, `/es/`, `/pt/`.
- A flag language menu sits in the main navigation; the choice is remembered (`localStorage`). First-time visitors are offered their browser language.
- Country names are localized with the standard `Intl.DisplayNames` API.
- **Native-language news**: feeds marked with `lang` in `config/sources.json` (Vatican News, La Croix, EWTN Noticias, CNBB, DOMRADIO.DE and others) appear in their own language edition only, in the original language, with their own archive quota (`KC_MAX_NATIVE`, default 500 per language).
- **News** keeps its original language. Headlines and summaries are machine-translated with open-source Opus-MT models (`tools/translate/`, run in GitHub Actions) and are always labelled as machine translation, with the original one click away.
- **Bible texts** are never machine-translated. Each language uses published public-domain translations.

## The Holy Bible

`/bible/`: a client-side reader over static JSON (`bible/<translation>/<BOOK>.json`).

| Language | Translations |
| --- | --- |
| English | World English Bible (with deuterocanon), King James Version |
| French | Louis Segond 1910 |
| German | Lutherbibel 1912, Elberfelder (Darby) |
| Spanish | Reina-Valera 1909 |
| Portuguese | Bíblia Portuguesa Mundial (with deuterocanon) |

The texts are downloaded from eBible.org by `scripts/fetch-bibles.mjs` (**Actions → Update Bible texts**). The script only accepts texts whose eBible licence page states public domain or an open licence. Features include Protestant, Catholic and Orthodox canons; book and chapter navigation; previous/next; reference search in any of the five languages (“Jn 3:16”, “Johannes 3,16”); full-text search; verse of the day; random verse; copy and share; reading mode; font size; and paper/sepia/night themes.

## Study sections

- `content/prophecy.<lang>.json`: 18 topics on biblical prophecy and the end times, presenting futurist, preterist, historicist and idealist readings and Catholic, Orthodox and Protestant views without favouring one. No predictions and no date-setting.
- `content/events.<lang>.json`: 18 biblical events and teachings from Creation to the early Church, separating the biblical narrative from independently established historical evidence.
- Every Scripture reference is a language-neutral code (`REV.6.1-8`). The tests check each one against the Bible data. Pages quote the passage from that language's public-domain Bible at build time.

## Progressive web app

`manifest.webmanifest` (per language, with shortcuts) and `sw.js` provide installation and offline reading: pages, Bible chapters you have already opened, and an offline fallback page.

## Run locally

Requires Node.js 20 or newer.

```bash
npm ci
npm run fetch   # collect news (needs internet access)
npm test        # unit tests for the pipeline
npm run dev     # build and preview at http://localhost:4173
```

## Deploy on Vercel (free)

1. In Vercel, choose **Add New → Project** and import this GitHub repository.
2. Keep the settings from `vercel.json`: build command `npm run build`, output directory `dist`. No environment variables are required. You can optionally set `SITE_URL` (for example `https://your-domain.org`) for canonical links and the sitemap.
3. Deploy. Every commit, including the automatic news updates, triggers a new deployment.

## Automation (GitHub Actions)

- `.github/workflows/update-news.yml` runs about every two hours. GitHub's scheduler often skips runs on free accounts, so after each update a `schedule-next` job waits about 1 h 50 min and starts the next run itself (no token needed; Actions minutes are free for public repositories). The cron schedule is a backup that restarts the cycle if it stops. It can also be started from the **Actions** tab (**Run workflow**). It collects news, translates it, runs the tests and a trial build, then commits `data/` only if something changed.
- `.github/workflows/ci.yml` tests and builds every code change.
- `.github/workflows/check-feeds.yml` checks that every feed (or candidate URLs you paste in) responds and parses.
- `.github/workflows/update-bibles.yml` refreshes the public-domain Bible texts (rarely needed).
- If the update job cannot push, go to **Settings → Actions → General → Workflow permissions** and allow **Read and write permissions**.
- GitHub pauses scheduled workflows in repositories with no activity for 60 days. The bot's own commits count as activity. If the schedule is ever paused, re-enable it from the Actions tab.

## Maintaining sources

All sources are listed in [`config/sources.json`](config/sources.json):

- **`feeds`**: RSS/Atom feeds. Each has a `kind` (`christian`, `official`, `advocacy`), a `tier` (1 = preferred when duplicates are merged), and an optional `homeCountry` for locally focused outlets.
- **`bing.queries`**: regional news searches. `hintCountry` or `hintRegion` is used only when the story names no place.
- **`gdelt.groups`**: GDELT searches grouped by the publishing outlet's country.

After each run, `data/meta.json` shows the status of every feed. Failing feeds are skipped automatically, and the [Sources page](/sources/) marks them as temporarily unavailable.

Tunable environment variables for `npm run fetch`: `KC_KEEP_DAYS` (archive window, default 30), `KC_MAX_ARTICLES` (default 1500, whichever limit is reached first), `KC_MAX_AGE_DAYS` (ignore older items when first seen, default 10), `KC_ENRICH_LIMIT` (publisher pages checked per run, default 260), `KC_SKIP_GDELT=1`.

## Classification

Classification is rule-based and transparent. You can change it in:

- `scripts/lib/classify.mjs`: relevance terms, category rules and section rules
- `scripts/lib/geo.mjs`: the country gazetteer (aliases, capitals, cities and regions)
- `scripts/lib/dedupe.mjs`: duplicate detection thresholds

Add a test in `test/pipeline.test.mjs` when you adjust a rule.

## Project layout

```
config/sources.json         news sources
scripts/fetch-news.mjs      discovery pipeline (GitHub Actions)
scripts/fetch-bibles.mjs    public-domain Bible downloader (GitHub Actions)
tools/translate/            Opus-MT machine translation of news (GitHub Actions)
i18n/                       interface dictionaries and Bible book names (5 languages)
content/                    prophecy and biblical events (5 languages)
bible/                      Bible texts (static JSON)
scripts/build.mjs           static site generator (Vercel)
scripts/lib/                parsing, text, geography, classification, ranking, templates
site/                       CSS, JavaScript, favicon (copied to /assets)
data/                       generated news data (committed by the bot)
test/                       unit tests
```
