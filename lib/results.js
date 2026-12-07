import { STARTUPS, MAX } from './data';

// Turns raw evaluations into ranked results.
// Ranking: average total across judges who scored that startup.
// Tie-breaker: higher Executed part average, then higher Innovation average.
export function computeResults(evaluations) {
  const rows = STARTUPS.map((s) => {
    const ev = evaluations.filter((e) => e.startupId === s.id);
    const n = ev.length;
    const avgByCriterion = MAX.map((_, k) => (n ? ev.reduce((a, e) => a + e.scores[k], 0) / n : 0));
    const avg = n ? ev.reduce((a, e) => a + e.total, 0) / n : 0;
    return { ...s, ev, n, avg, avgByCriterion };
  });
  rows.sort(
    (a, b) =>
      (b.n > 0) - (a.n > 0) ||
      b.avg - a.avg ||
      b.avgByCriterion[4] - a.avgByCriterion[4] ||
      b.avgByCriterion[0] - a.avgByCriterion[0]
  );
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

export const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
