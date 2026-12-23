/** Links that open a page at the text saved from it, using the browser's own text links (#:~:text=). */

/** Texts longer than this are looked up by their first and last words, because they often run over several paragraphs. */
const MAX_EXACT = 120;
const EDGE_WORDS = 4;

/** A dash has a meaning in these links, and encodeURIComponent leaves it alone. */
const encode = (text: string) => encodeURIComponent(text).replace(/-/g, '%2D');

function directive(text: string): string {
  const words = text.split(/\s+/);
  if (text.length <= MAX_EXACT || words.length < EDGE_WORDS * 2) return `text=${encode(words.join(' '))}`;
  return `text=${encode(words.slice(0, EDGE_WORDS).join(' '))},${encode(words.slice(-EDGE_WORDS).join(' '))}`;
}

/**
 * The page's address with a request to go to `text`. The browser opens the page as usual if the text isn't on it,
 * and it never sends this part of the address to the website.
 */
export function linkToText(url: string, text: string | undefined): string {
  const whole = text?.trim();
  if (!whole || !/^(https?|file):/.test(url)) return url;
  const words = whole.split(/\s+/);
  const lines = whole.split('\n').map((l) => l.trim()).filter(Boolean);
  const tries = [whole];
  // The user may have added lines of their own below the saved text.
  if (lines.length > 1) tries.push(lines[0]!);
  // Only whole words can be found, and a selection may start or end in the middle of one.
  if (words.length > 4) tries.push(words.slice(1, -1).join(' '));
  const [page, hash = ''] = url.split(/#(.*)/s);
  return `${page}#${hash.split(':~:')[0]}:~:${[...new Set(tries.map(directive))].join('&')}`;
}
