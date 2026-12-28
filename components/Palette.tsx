import { useEffect, useMemo, useRef, useState } from 'react';
import { excerpt, fuzzyScore, wordScore } from '@/lib/fuzzy';
import { getPaletteData, runPaletteAction, type PaletteAction, type PaletteData } from '@/lib/messages';
import { hostOf } from '@/lib/domains';
import { fillPlaceholders, needsClipboard } from '@/lib/snippets';
import type { Place } from '@/lib/places';
import type { Theme } from '@/lib/types';
import { WHEN_LABEL, whenOptions } from '@/lib/when';

type Filter = 'all' | 'tabs' | 'sessions' | 'notes' | 'highlights' | 'tasks' | 'snippets';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tabs', label: 'Tabs' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'notes', label: 'Notes' },
  { id: 'highlights', label: 'Highlights' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'snippets', label: 'Snippets' },
];

/** The most results to list, with every kind mixed and with one kind picked. */
const LIMIT = { all: 30, filtered: 100 };

interface Item {
  id: string;
  /** The filter that shows it. Actions and routines only show under All. */
  kind?: Filter;
  /** Heading in the list shown before anything is typed. */
  group: string;
  title: string;
  subtitle?: string;
  icon?: string;
  /** Stands in for the icon of a tab that has none. */
  letter?: string;
  color?: string;
  action: PaletteAction | { kind: 'copy-snippet'; content: string };
  /** How well it fits the query; below 0 is no match. */
  score: (q: string) => number;
}

/** Names are short, so letters may be skipped. */
const nameScore =
  (title: string, subtitle = '') =>
  (q: string) =>
    Math.max(fuzzyScore(q, title), fuzzyScore(q, subtitle) - 2);

/** There can be thousands of these, or they are long: every typed word has to appear. */
const textScore =
  (text: string, extra = '') =>
  (q: string) => {
    const best = wordScore(q, text);
    if (best >= 0) return best;
    // Words may be spread over both, but the main text should win.
    const spread = wordScore(q, `${text} ${extra}`);
    return spread < 0 ? -1 : Math.max(0, spread - 2);
  };

function action(id: string, title: string, run: PaletteAction): Item {
  return { id: `a-${id}`, group: 'Actions', title, action: run, score: nameScore(title) };
}

function buildItems(data: PaletteData, query: string, filter: Filter): Item[] {
  const q = query.trim();
  const actions: Item[] = [
    ...data.routines.map((r) => ({ ...action(`routine-${r.id}`, `Start routine: ${r.name}`, { kind: 'run-routine', id: r.id }), group: 'Routines' })),
    data.focusActive
      ? action('stop', data.locked ? 'Stop focus session (strict mode)' : 'Stop focus session', { kind: 'focus-stop' })
      : action('start', 'Start focus session', { kind: 'focus-start' }),
    action('collapse', 'Save & close tabs in this window', { kind: 'collapse' }),
    ...(data.duplicates
      ? [action('duplicates', `Close ${data.duplicates} duplicate ${data.duplicates === 1 ? 'tab' : 'tabs'}`, { kind: 'close-duplicates' })]
      : []),
    action('sticky', 'Add sticky note to this page', { kind: 'sticky-note', text: '' }),
    ...(data.stickyNotes === 'none'
      ? []
      : [
          data.stickyNotes === 'hidden'
            ? action('show-notes', 'Show sticky notes', { kind: 'hide-notes', hidden: false })
            : action('hide-notes', 'Hide all sticky notes', { kind: 'hide-notes', hidden: true }),
        ]),
    action('thought', 'Write down a distraction', { kind: 'add-thought', text: '' }),
    action('plan', 'Plan my day', { kind: 'open', place: 'today/plan' }),
    action('shutdown', 'Finish my day', { kind: 'open', place: 'today/finish' }),
    action('blocking', 'Change blocked sites', { kind: 'open', place: 'blocking' }),
    action('report', 'Open weekly report', { kind: 'open', place: 'report' }),
    action('settings', 'Open Kanso settings', { kind: 'open', place: 'general' }),
  ];
  const tabs: Item[] = data.tabs.map((t) => ({
    id: `t-${t.id}`,
    kind: 'tabs',
    group: 'Open tabs',
    title: t.title || t.url,
    subtitle: hostOf(t.url) || t.url,
    icon: t.favIconUrl,
    letter: (hostOf(t.url) || t.title)[0],
    action: { kind: 'switch-tab', tabId: t.id, windowId: t.windowId },
    score: nameScore(t.title || t.url, hostOf(t.url)),
  }));
  const sessions: Item[] = data.sessions.map((s) => ({
    id: `s-${s.id}`,
    kind: 'sessions',
    group: 'Saved sessions',
    title: s.title,
    subtitle: `${s.count} ${s.count === 1 ? 'tab' : 'tabs'} · ${s.workspace}`,
    color: s.color,
    action: { kind: 'restore-session', sessionId: s.id },
    score: nameScore(s.title, s.workspace),
  }));
  const savedTabs: Item[] = data.savedTabs.map((t, i) => ({
    id: `v-${i}`,
    kind: 'tabs',
    group: 'Saved tabs',
    title: t.title || t.url,
    subtitle: [hostOf(t.url), t.from].filter(Boolean).join(' · '),
    action: t.action,
    score: textScore(t.title, t.url),
  }));
  const tasks: Item[] = data.tasks.map((t) => ({
    id: `i-${t.id}`,
    kind: 'tasks',
    group: 'Tasks',
    title: excerpt(q, t.text),
    subtitle: [t.completed ? 'Done task' : 'Task', hostOf(t.sourceUrl)].filter(Boolean).join(' · '),
    action: { kind: 'open', place: `item/${t.id}` },
    score: textScore(t.text, t.sourceUrl),
  }));
  const notes: Item[] = data.notes.map((n) => ({
    id: `i-${n.id}`,
    kind: n.highlight ? 'highlights' : 'notes',
    group: n.highlight ? 'Highlights' : 'Notes',
    title: excerpt(q, n.text),
    subtitle: [n.highlight ? 'Highlight' : 'Note', hostOf(n.sourceUrl)].filter(Boolean).join(' · '),
    action: { kind: 'open', place: `item/${n.id}` },
    score: textScore(n.text, n.sourceUrl),
  }));
  const snippets: Item[] = data.snippets.map((s) => ({
    id: `n-${s.id}`,
    kind: 'snippets',
    group: 'Snippets',
    title: `${s.trigger}  ${excerpt(q, s.content, 60)}`,
    subtitle: 'Copy snippet',
    action: { kind: 'copy-snippet', content: s.content },
    score: textScore(`${s.trigger} ${s.content}`),
  }));
  const all = [...actions, ...tabs, ...sessions, ...savedTabs, ...tasks, ...notes, ...snippets];

  if (filter !== 'all') {
    const picked = all.filter((item) => item.kind === filter);
    return (q ? rank(picked, q) : picked).slice(0, LIMIT.filtered);
  }
  if (!q) return [...actions, ...tabs.slice(0, 8), ...sessions.slice(0, 5)];

  // Only offered once something is typed, to keep the opening list short.
  const what = data.selected > 1 ? `${data.selected} selected tabs` : 'this tab';
  const snooze = whenOptions().map((when) => action(`snooze-${when}`, `Snooze ${what}: ${WHEN_LABEL[when]}`, { kind: 'snooze', when }));
  return [
    ...rank([...all, ...snooze], q).slice(0, LIMIT.all),
    // Typing anything also offers to capture it.
    ...(data.focusActive ? [action('keep', `Keep for my break: ${q}`, { kind: 'add-thought', text: q })] : []),
    action('task', `Add task: ${q}`, { kind: 'add-task', text: q }),
    action('note', `Save note: ${q}`, { kind: 'add-note', text: q }),
    action('stick', `Add sticky note to this page: ${q}`, { kind: 'sticky-note', text: q }),
  ];
}

function rank(items: Item[], q: string): Item[] {
  return items
    .map((item) => ({ item, score: item.score(q) }))
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
}

/** Copy a snippet with its {{date}}, {{time}} and {{clipboard}} filled in. */
async function copySnippet(content: string): Promise<boolean> {
  const clipboard = needsClipboard(content) ? await browser.runtime.sendMessage({ type: 'read-clipboard' }).catch(() => '') : '';
  const text = fillPlaceholders(content, typeof clipboard === 'string' ? clipboard : '');
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Pages without https have no clipboard API.
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position: fixed; opacity: 0;';
    document.documentElement.append(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  }
}

interface PaletteProps {
  onClose: () => void;
  windowId?: number;
  onTheme?: (theme: Theme) => void;
  /** Inside Kanso itself: go there, instead of asking the background worker to open Kanso. */
  onOpen?: (place: Place) => void;
  /** Inside Kanso itself: show the sign-in panel there. */
  onSignIn?: () => void;
}

export function Palette({ onClose, windowId, onTheme, onOpen, onSignIn }: PaletteProps) {
  const [data, setData] = useState<PaletteData | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    getPaletteData(windowId).then((d) => {
      onTheme?.(d.theme);
      setData(d);
    });
    inputRef.current?.focus();
  }, []);

  const items = useMemo(() => (data ? buildItems(data, query, filter) : []), [data, query, filter]);

  useEffect(() => setActive(0), [query, filter]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = async (item: Item | undefined) => {
    if (!item) return;
    if (item.action.kind === 'copy-snippet' && !data?.signedIn) {
      onClose();
      if (onSignIn) onSignIn();
      else await runPaletteAction({ kind: 'sign-in' }, windowId);
      return;
    }
    if (item.action.kind === 'copy-snippet') {
      const copied = await copySnippet(item.action.content);
      setStatus(copied ? 'Copied' : "Couldn't copy the snippet");
      setTimeout(onClose, copied ? 700 : 2500);
      return;
    }
    if (item.action.kind === 'open' && onOpen) {
      onClose();
      return onOpen(item.action.place);
    }
    const done = runPaletteAction(item.action, windowId);
    onClose();
    await done;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const at = FILTERS.findIndex((f) => f.id === filter);
      setFilter(FILTERS[(at + (e.shiftKey ? FILTERS.length - 1 : 1)) % FILTERS.length]!.id);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void run(items[active]);
    }
  };

  let lastGroup = '';
  return (
    <div
      className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface text-fg shadow-2xl"
      role="dialog"
      aria-label="Kanso command palette"
      onKeyDown={onKeyDown}
    >
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search everything in Kanso…"
        className="w-full border-b border-border bg-transparent px-4 py-3 text-base text-fg outline-none placeholder:text-muted"
        role="combobox"
        aria-expanded="true"
        aria-controls="kanso-palette-list"
        aria-activedescendant={items[active] ? `kanso-item-${active}` : undefined}
        autoFocus
      />
      <div className="flex flex-wrap gap-1 border-b border-border px-3 py-1.5" role="group" aria-label="Show only">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            tabIndex={-1}
            aria-pressed={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              inputRef.current?.focus();
            }}
            className={`rounded-md px-2 py-0.5 text-xs ${filter === f.id ? 'bg-surface-2 font-medium text-fg' : 'text-muted hover:text-fg'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <ul ref={listRef} id="kanso-palette-list" role="listbox" className="max-h-96 overflow-y-auto py-1">
        {!data && <li className="px-4 py-3 text-sm text-muted">Loading…</li>}
        {data && items.length === 0 && <li className="px-4 py-3 text-sm text-muted">{query.trim() ? 'No matches' : 'Nothing here yet'}</li>}
        {items.map((item, i) => {
          const header = !query.trim() && item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          return (
            <li key={item.id} role="presentation">
              {header && <div className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted">{header}</div>}
              <div
                id={`kanso-item-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onClick={() => run(item)}
                className={`mx-1 flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 ${i === active ? 'bg-accent text-accent-fg' : ''}`}
              >
                {item.icon ? (
                  <img src={item.icon} alt="" className="h-4 w-4 shrink-0" />
                ) : item.color ? (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
                ) : item.letter ? (
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm text-[10px] font-semibold uppercase leading-none ${i === active ? 'bg-black/20' : 'bg-surface-2'}`}
                  >
                    {item.letter}
                  </span>
                ) : (
                  <span className="w-4 shrink-0 text-center text-xs opacity-70">›</span>
                )}
                <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
                {item.subtitle && (
                  <span className={`max-w-[40%] shrink-0 truncate text-xs ${i === active ? '' : 'text-muted'}`}>
                    {item.subtitle}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-4 border-t border-border px-4 py-2 text-xs text-muted">
        <span>↑↓ to move</span>
        <span>Enter to open</span>
        <span>Tab to filter</span>
        <span>Esc to close</span>
        <span role="status" className="ml-auto font-medium text-fg">
          {status}
        </span>
      </div>
    </div>
  );
}
