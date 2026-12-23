/** Checklists inside note text. An item is a line that starts with [ ] or [x], with or without a dash before it. */
const ITEM = /^(\s*(?:[-*]\s+)?)\[([ xX]?)\]\s+(\S.*)$/;

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export function checklistItem(line: string): ChecklistItem | null {
  const match = ITEM.exec(line);
  return match ? { text: match[3]!, done: match[2]!.toLowerCase() === 'x' } : null;
}

/** How far a checklist is, or null if the text has none. */
export function checklistProgress(content: string): { done: number; total: number } | null {
  const items = content.split('\n').map(checklistItem).filter((i) => i !== null);
  return items.length ? { done: items.filter((i) => i.done).length, total: items.length } : null;
}

/** Tick or untick an item. The text has to match too, in case the note changed since it was drawn. */
export function tickItem(content: string, line: number, text: string, done: boolean): string {
  const lines = content.split('\n');
  const current = lines[line];
  if (current === undefined || checklistItem(current)?.text !== text) return content;
  lines[line] = current.replace(ITEM, (_all, indent: string) => `${indent}[${done ? 'x' : ' '}] ${text}`);
  return lines.join('\n');
}

/** Make every line a checklist item, or turn a full checklist back into plain lines. */
export function toggleChecklist(content: string): string {
  const lines = content.split('\n');
  const filled = lines.filter((l) => l.trim());
  if (!filled.length) return '[ ] ';
  if (filled.every(checklistItem)) return lines.map((l) => checklistItem(l)?.text ?? l).join('\n');
  return lines.map((l) => (!l.trim() || checklistItem(l) ? l : `[ ] ${l.trim()}`)).join('\n');
}
