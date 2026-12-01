// Duplicate detection: identical canonical URLs, or headlines that describe the same story.
import { tokens, jaccard, overlapCoefficient } from './text.mjs';

const DAY = 864e5;

export function sameStory(a, b) {
  if (a.canonical === b.canonical) return true;
  if (Math.abs(new Date(a.date) - new Date(b.date)) > 4 * DAY) return false;
  const ta = a._tokens || (a._tokens = tokens(a.title));
  const tb = b._tokens || (b._tokens = tokens(b.title));
  if (ta.length < 3 || tb.length < 3) return false;
  const j = jaccard(ta, tb);
  if (j >= 0.6) return true;
  // Near-identical rewrites: most words of the shorter headline appear in the longer one.
  return j >= 0.42 && overlapCoefficient(ta, tb) >= 0.75 && Math.min(ta.length, tb.length) >= 5;
}

/**
 * Merge duplicates into story clusters. The representative is the highest-priority source
 * (lower tier number, then has summary, then has image, then earliest). Other reports are kept
 * as "also reported by" links so readers can compare coverage.
 */
export function cluster(articles) {
  const sorted = [...articles].sort((a, b) => quality(b) - quality(a));
  const reps = [];
  for (const a of sorted) {
    const rep = reps.find((r) => sameStory(r, a) || (r.alsoReportedBy || []).some((o) => o.canonical === a.canonical));
    if (!rep) {
      reps.push({ ...a, alsoReportedBy: [...(a.alsoReportedBy || [])] });
      continue;
    }
    const seen = new Set([rep.canonical, ...rep.alsoReportedBy.map((o) => o.canonical)]);
    for (const o of [{ publisher: a.publisher, url: a.url, canonical: a.canonical, date: a.date }, ...(a.alsoReportedBy || [])]) {
      if (!seen.has(o.canonical) && o.publisher !== rep.publisher) {
        rep.alsoReportedBy.push(o);
        seen.add(o.canonical);
      }
    }
    if (!rep.summary && a.summary) rep.summary = a.summary;
    if (!rep.image && a.image) { rep.image = a.image; rep.imageCredit = a.publisher; }
    if (new Date(a.firstSeen) < new Date(rep.firstSeen)) rep.firstSeen = a.firstSeen;
  }
  for (const r of reps) { delete r._tokens; r.alsoReportedBy = r.alsoReportedBy.slice(0, 12); }
  return reps;
}

function quality(a) {
  // Stories already published keep their identity (stable URLs).
  return (a.stored ? 1000 : 0) + (4 - (a.tier || 3)) * 10 + (a.summary ? 4 : 0) + (a.image ? 2 : 0) + (a.kind === 'general' ? 0 : 3);
}
