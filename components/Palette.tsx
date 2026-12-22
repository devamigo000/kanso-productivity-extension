import { useEffect, useMemo, useRef, useState } from 'react';
import { excerpt, fuzzyScore, wordScore } from '@/lib/fuzzy';
import { getPaletteData, runPaletteAction, type PaletteAction, type PaletteData } from '@/lib/messages';
import { hostOf } from '@/lib/domains';
import { WHEN_LABEL, whenOptions } from '@/lib/when';

interface Item {
  id: string;
  group: 'Actions' | 'Open tabs' | 'Saved sessions' | 'Tasks and notes';
  title: string;
  subtitle?: string;
  icon?: string;
  color?: string;
  action: PaletteAction;
}

function buildItems(data: PaletteData, query: string): Item[] {
  const q = query.trim();
  const actions: Item[] = [
    data.focusActive
      ? { id: 'a-stop', group: 'Actions', title: data.locked ? 'Stop focus session (strict mode)' : 'Stop focus session', action: { kind: 'focus-stop' } }
      : { id: 'a-start', group: 'Actions', title: 'Start focus session', action: { kind: 'focus-start' } },
    { id: 'a-collapse', group: 'Actions', title: 'Save & close tabs in this window', action: { kind: 'collapse' } },
    ...(data.duplicates
      ? [
          {
            id: 'a-duplicates',
            group: 'Actions' as const,
            title: `Close ${data.duplicates} duplicate ${data.duplicates === 1 ? 'tab' : 'tabs'}`,
            action: { kind: 'close-duplicates' } as const,
          },
        ]
      : []),
    { id: 'a-dashboard', group: 'Actions', title: 'Open Kanso dashboard', action: { kind: 'dashboard' } },
    { id: 'a-settings', group: 'Actions', title: 'Open Kanso settings', action: { kind: 'settings' } },
  ];
  const tabs: Item[] = data.tabs.map((t) => ({
    id: `t-${t.id}`,
    group: 'Open tabs',
    title: t.title || t.url,
    subtitle: hostOf(t.url) || t.url,
    icon: t.favIconUrl,
    action: { kind: 'switch-tab', tabId: t.id, windowId: t.windowId },
  }));
  const sessions: Item[] = data.sessions.map((s) => ({
    id: `s-${s.id}`,
    group: 'Saved sessions',
    title: s.title,
    subtitle: `${s.count} tabs · ${s.workspace}`,
    color: s.color,
    action: { kind: 'restore-session', sessionId: s.id },
  }));

  // Only offered once something is typed, to keep the opening list short.
  const snooze: Item[] = whenOptions().map((when) => ({
    id: `z-${when}`,
    group: 'Actions',
    title: `Snooze this tab: ${WHEN_LABEL[when]}`,
    action: { kind: 'snooze', when },
  }));

  if (!q) return [...actions, ...tabs.slice(0, 8), ...sessions.slice(0, 5)];

  const saved = [
    ...data.tasks.map((t) => ({ ...t, label: t.completed ? 'Done task' : 'Task' })),
    ...data.notes.map((n) => ({ ...n, label: 'Note' })),
  ].map(({ id, text, sourceUrl, label }) => ({
    item: {
      id: `i-${id}`,
      group: 'Tasks and notes',
      title: excerpt(q, text),
      subtitle: [label, hostOf(sourceUrl)].filter(Boolean).join(' · '),
      action: { kind: 'open-item', id },
    } satisfies Item as Item,
    score: wordScore(q, text),
  }));

  const ranked = [...actions, ...snooze, ...tabs, ...sessions]
    .map((item) => ({ item, score: Math.max(fuzzyScore(q, item.title), fuzzyScore(q, item.subtitle ?? '') - 2) }))
    .concat(saved)
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((r) => r.item);

  // Typing anything also offers to capture it.
  ranked.push(
    { id: 'a-task', group: 'Actions', title: `Add task: ${q}`, action: { kind: 'add-task', text: q } },
    { id: 'a-note', group: 'Actions', title: `Save note: ${q}`, action: { kind: 'add-note', text: q } },
  );
  return ranked;
}

export function Palette({ onClose, windowId }: { onClose: () => void; windowId?: number }) {
  const [data, setData] = useState<PaletteData | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    getPaletteData().then(setData);
    inputRef.current?.focus();
  }, []);

  const items = useMemo(() => (data ? buildItems(data, query) : []), [data, query]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = async (item: Item | undefined) => {
    if (!item) return;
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
        placeholder="Search tabs, sessions, tasks, notes and actions…"
        className="w-full border-b border-border bg-transparent px-4 py-3 text-base text-fg outline-none placeholder:text-muted"
        role="combobox"
        aria-expanded="true"
        aria-controls="kanso-palette-list"
        aria-activedescendant={items[active] ? `kanso-item-${active}` : undefined}
        autoFocus
      />
      <ul ref={listRef} id="kanso-palette-list" role="listbox" className="max-h-96 overflow-y-auto py-1">
        {!data && <li className="px-4 py-3 text-sm text-muted">Loading…</li>}
        {data && items.length === 0 && <li className="px-4 py-3 text-sm text-muted">No matches</li>}
        {items.map((item, i) => {
          const header = !query.trim() && item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          return (
            <li key={item.id} role="presentation">
              {header && <div className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{header}</div>}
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
                ) : (
                  <span className="w-4 shrink-0 text-center text-xs opacity-70">›</span>
                )}
                <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
                {item.subtitle && (
                  <span className={`max-w-[40%] shrink-0 truncate text-xs ${i === active ? 'opacity-80' : 'text-muted'}`}>
                    {item.subtitle}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-4 border-t border-border px-4 py-2 text-[11px] text-muted">
        <span>↑↓ to move</span>
        <span>Enter to open</span>
        <span>Esc to close</span>
      </div>
    </div>
  );
}
