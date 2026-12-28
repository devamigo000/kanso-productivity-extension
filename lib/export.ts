import { cleanData } from './sanitize';
import { boxEnd, formatMinute } from './plan';
import type { KansoData } from './types';

function exportJson(data: KansoData): string {
  return JSON.stringify({ app: 'kanso', exportedAt: new Date().toISOString(), data }, null, 2);
}

const fmt = (t: number) => new Date(t).toLocaleString();
const mdLink = (title: string, url: string) => `[${title.replace(/[[\]]/g, '') || url}](${url})`;

function exportMarkdown(data: KansoData): string {
  const out: string[] = ['# Kanso export', '', `_Exported ${fmt(Date.now())}_`, ''];

  out.push('## Tasks', '');
  if (!data.tasks.length) out.push('_None_');
  for (const t of data.tasks) {
    const marks = [t.important && 'important', t.urgent && 'urgent'].filter(Boolean).join(', ');
    out.push(`- [${t.completed ? 'x' : ' '}] ${t.text}${marks ? ` [${marks}]` : ''}${t.sourceUrl ? ` (${t.sourceUrl})` : ''}`);
    if (t.why) out.push(`  - Why: ${t.why}`);
    if (t.firstStep) out.push(`  - First step: ${t.firstStep}`);
  }

  if (data.thoughts.length) out.push('', '## Kept for your break', '', ...data.thoughts.map((t) => `- ${t.text}`));

  for (const plan of [data.dayPlan, data.nextPlan].filter((p) => p.boxes.length)) {
    out.push('', `## Day plan for ${plan.date}`, '');
    for (const b of plan.boxes) out.push(`- [${b.done ? 'x' : ' '}] ${formatMinute(b.start)} to ${formatMinute(boxEnd(b))}: ${b.text}`);
  }

  out.push('', '## Notes and highlights', '');
  if (!data.notes.length) out.push('_None_');
  for (const n of data.notes) {
    out.push(`### ${fmt(n.createdAt)}`, '');
    if (n.highlightText) out.push(...n.highlightText.split('\n').map((l) => `> ${l}`), '');
    if (n.content) out.push(n.content, '');
    if (n.sourceUrl) out.push(`Source: ${n.sourceUrl}`, '');
  }

  if (data.routines.length) out.push('', '## Work routines', '');
  for (const r of data.routines) {
    out.push(`### ${r.name}`, '', ...r.urls.map((u) => `- ${u}`));
    if (r.focus) out.push(`- Focus for ${r.focus.minutes} minutes${r.focus.goal ? `: ${r.focus.goal}` : ''}`);
    out.push('');
  }

  out.push('', '## Workspaces', '');
  for (const ws of data.workspaces) {
    out.push(`### ${ws.name}`, '');
    if (!ws.sessions.length) out.push('_No sessions_', '');
    for (const s of ws.sessions) {
      out.push(`#### ${s.title} (${s.tabs.length} tabs, ${fmt(s.createdAt)})`, '');
      for (const tab of s.tabs) out.push(`- ${mdLink(tab.title, tab.url)}`);
      out.push('');
    }
  }
  return out.join('\n');
}

/** Parse an exported JSON file. Throws an Error with a readable message if it isn't one. */
export function parseImport(text: string): KansoData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const obj = parsed as { app?: string; data?: Partial<KansoData> };
  const raw = obj?.app === 'kanso' ? obj.data : (parsed as Partial<KansoData>);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.workspaces) || !Array.isArray(raw.notes) || !Array.isArray(raw.tasks)) {
    throw new Error("That file doesn't look like a Kanso export.");
  }
  // The file may come from anywhere, so nothing in it is used unchecked.
  return cleanData(raw);
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download everything as a file. Callers check for an account first (`lib/signIn.ts`). */
export function exportData(data: KansoData, format: 'json' | 'markdown') {
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'json') download(`kanso-backup-${stamp}.json`, exportJson(data), 'application/json');
  else download(`kanso-${stamp}.md`, exportMarkdown(data), 'text/markdown');
}
