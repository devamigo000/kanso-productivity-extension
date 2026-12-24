import type { Snippet } from './types';

/** Replace {{date}}, {{time}} and {{clipboard}} in a snippet. */
export function fillPlaceholders(content: string, clipboard: string, now = new Date()): string {
  return content
    .replace(/\{\{\s*date\s*\}\}/gi, now.toLocaleDateString())
    .replace(/\{\{\s*time\s*\}\}/gi, now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
    .replace(/\{\{\s*clipboard\s*\}\}/gi, () => clipboard);
}

/** The snippet whose trigger the text ends with, if the trigger starts a word. Longest trigger wins. */
export function matchTrigger(textBefore: string, snippets: Snippet[]): Snippet | null {
  let best: Snippet | null = null;
  for (const s of snippets) {
    if (!s.trigger || !textBefore.endsWith(s.trigger)) continue;
    const before = textBefore.charAt(textBefore.length - s.trigger.length - 1);
    if (before && !/\s/.test(before)) continue;
    if (!best || s.trigger.length > best.trigger.length) best = s;
  }
  return best;
}

export function needsClipboard(content: string): boolean {
  return /\{\{\s*clipboard\s*\}\}/i.test(content);
}

export function validTrigger(trigger: string): boolean {
  return /^\S{2,32}$/.test(trigger);
}
