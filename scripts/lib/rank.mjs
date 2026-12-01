// Editorial ranking signals computed from real data only: recency, breadth of coverage, source tier.
const HOUR = 36e5;
const WEIGHT = { persecution: 2, 'religious-freedom': 1.5, humanitarian: 1, government: 1, leaders: 0.5, global: 1 };

export function ageHours(a, now = Date.now()) {
  const h = Math.max(0, (now - new Date(a.date).getTime()) / HOUR);
  return a.undated ? Math.max(h, 96) : h; // undated items never count as fresh
}

export function coverage(a) {
  return 1 + new Set((a.alsoReportedBy || []).map((o) => o.publisher)).size;
}

/** Importance: how widely a story is reported, the category, the source, and freshness. */
export function importance(a, now = Date.now()) {
  const h = ageHours(a, now);
  return coverage(a) * 3 + (WEIGHT[a.category] || 0) + (4 - (a.tier || 3)) + (a.image ? 1 : 0) + (a.summary ? 1 : 0) + 8 * Math.exp(-h / 36);
}

/** Trending: breadth of coverage within the last two days, decaying with age. */
export function trending(a, now = Date.now()) {
  const h = ageHours(a, now);
  if (h > 72) return 0;
  return (coverage(a) - 1) * 4 + (WEIGHT[a.category] || 0) + 6 * Math.exp(-h / 18);
}
