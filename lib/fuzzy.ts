/**
 * Score how well `query` matches `text` as a subsequence. Higher is better; -1 means no match.
 * Rewards consecutive characters and matches at word starts.
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase().replace(/\s+/g, '');
  if (!q) return 0;
  const t = text.toLowerCase();
  let score = 0;
  let ti = 0;
  let streak = 0;
  for (const ch of q) {
    const found = t.indexOf(ch, ti);
    if (found === -1) return -1;
    streak = found === ti ? streak + 1 : 0;
    const wordStart = found === 0 || /[\s\-_/.:]/.test(t[found - 1] ?? '');
    score += 1 + streak * 2 + (wordStart ? 3 : 0) - Math.min(found - ti, 5) * 0.2;
    ti = found + 1;
  }
  // Prefer shorter texts when scores tie.
  return score - t.length * 0.01;
}
