import type { IconName } from '@/lib/icons';
import { HOME_URL } from '@/lib/links';
import type { Tab } from '@/lib/places';
import { useView } from '@/lib/view';
import { Icon } from './Icon';

const NAV: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: 'today', label: 'Today', icon: 'today' },
  { tab: 'focus', label: 'Focus', icon: 'timer' },
  { tab: 'blocking', label: 'Blocking', icon: 'shield' },
  { tab: 'routines', label: 'Routines', icon: 'routine' },
  { tab: 'tasks', label: 'Tasks', icon: 'checklist' },
  { tab: 'notes', label: 'Notes', icon: 'note' },
  { tab: 'tabs', label: 'Saved tabs', icon: 'layers' },
  { tab: 'snippets', label: 'Snippets', icon: 'snippet' },
  { tab: 'report', label: 'Report', icon: 'chart' },
  { tab: 'general', label: 'General', icon: 'settings' },
];

/** Every part of Kanso, always in the same place. In a narrow side panel only the icons fit. */
export function Sidebar() {
  const { tab, go } = useView();
  return (
    <aside className="flex w-46 shrink-0 flex-col border-r border-border bg-surface max-sm:w-14">
      <div className="flex flex-col items-center pb-2 pt-4 max-sm:pt-3">
        <a
          href={HOME_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Kanso website"
          title="Open Kanso's website"
          className="flex flex-col items-center rounded-lg hover:text-accent"
        >
          <img src="/icon/96.png" alt="" className="size-11 max-sm:size-8" />
          <span className="mt-1 text-base font-bold tracking-tight max-sm:hidden">Kanso</span>
        </a>
      </div>
      <nav aria-label="Kanso" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-1 max-sm:px-2">
        {NAV.map((n) => {
          const here = tab === n.tab;
          return (
            <button
              key={n.tab}
              type="button"
              aria-current={here ? 'page' : undefined}
              title={n.label}
              onClick={() => go(n.tab)}
              className={`flex h-9 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors max-sm:justify-center max-sm:px-0 ${
                here ? 'bg-accent text-accent-fg shadow-md shadow-accent/25' : 'text-fg hover:bg-surface-2'
              }`}
            >
              <Icon name={n.icon} className="size-[18px]" />
              <span className="truncate max-sm:sr-only">{n.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
