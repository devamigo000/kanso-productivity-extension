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

/** Score for longer text such as notes, where a loose match would fit almost anything: every word has to appear. */
export function wordScore(query: string, text: string): number {
  const t = text.toLowerCase();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length || !words.every((w) => t.includes(w))) return -1;
  const at = t.indexOf(words.join(' '));
  // Rank an exact phrase like a match on a short title.
  return at === -1 ? words.length : fuzzyScore(query, t.slice(at, at + query.length + 30));
}

/** The part of `text` around the first word of `query`, for showing a match inside a long note. */
export function excerpt(query: string, text: string, length = 90): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const at = flat.toLowerCase().indexOf(query.trim().toLowerCase().split(/\s+/)[0] ?? '');
  const from = at > 40 ? at - 20 : 0;
  return `${from ? '…' : ''}${flat.slice(from, from + length)}${from + length < flat.length ? '…' : ''}`;
}
