import { useEffect, useState, type ReactNode } from 'react';
import { inPopup } from '@/lib/files';
import { completedToday, formatClock, MODE_LABEL } from '@/lib/focus';
import { DOCS_URL } from '@/lib/links';
import type { Tab } from '@/lib/places';
import { lastSchedule } from '@/lib/schedule';
import { useKanso } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { startView, useView } from '@/lib/view';
import { CapturePanel } from './CapturePanel';
import { Credits } from './Credits';
import { DayPlan } from './DayPlan';
import { FocusPanel } from './FocusPanel';
import { Icon } from './Icon';
import { Routines } from './Routines';
import { SearchButton } from './SearchButton';
import { Segmented } from './Segmented';
import { SessionsPanel } from './SessionsPanel';
import { BlocklistSettings, PauseSettings, ReportSettings, ScheduleSettings } from './settings/blocking';
import { FocusSettings } from './settings/focus';
import { DataSettings, HelpSettings } from './settings/general';
import { Lockable } from './settings/Locked';
import { AutoArchiveSettings, BudgetSettings, FeedSettings, SnippetSettings, SyncSettings } from './settings/sections';
import { SoundSettings } from './settings/sounds';
import { WorkspaceSettings } from './settings/workspaces';
import { Sidebar } from './Sidebar';
import { ThemeSwitcher } from './ThemeSwitcher';
import { TodayOverview, TodaySettings } from './Today';
import { UndoBar } from './UndoBar';
import { WeeklyReport } from './WeeklyReport';

interface Page {
  title: string;
  description: string;
  /** The first one shows when the tab opens. Settings for the tab come last. */
  views: { id: string; label: string; count?: number; content: ReactNode }[];
}

/** Everything in Kanso, with each tab's settings inside that tab. */
function usePage(tab: Tab): Page {
  const notes = useKanso((s) => s.notes);
  const { item, opened } = useView();
  const one = (content: ReactNode) => [{ id: '', label: '', content }];
  switch (tab) {
    case 'today':
      return {
        title: 'Today',
        description: new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
        views: [
          { id: '', label: 'Overview', content: <TodayOverview /> },
          { id: 'plan', label: 'Day plan', content: <DayPlan /> },
          { id: 'settings', label: 'Settings', content: <TodaySettings /> },
        ],
      };
    case 'focus':
      return {
        title: 'Focus',
        description: 'Work on one thing until the timer ends.',
        views: [
          { id: '', label: 'Timer', content: <FocusPanel /> },
          { id: 'sounds', label: 'Sounds', content: <SoundSettings /> },
          {
            id: 'settings',
            label: 'Settings',
            content: (
              <Lockable>
                <FocusSettings />
              </Lockable>
            ),
          },
        ],
      };
    case 'blocking': {
      const lockable = (content: ReactNode) => <Lockable>{content}</Lockable>;
      return {
        title: 'Blocking',
        description: 'Keep distracting websites away while you work.',
        views: [
          { id: '', label: 'Sites', content: lockable(<BlocklistSettings />) },
          { id: 'schedule', label: 'Schedule', content: lockable(<ScheduleSettings />) },
          { id: 'limits', label: 'Time limits', content: lockable(<BudgetSettings />) },
          { id: 'pause', label: 'Pause', content: lockable(<PauseSettings />) },
          { id: 'feeds', label: 'Feeds', content: <FeedSettings /> },
        ],
      };
    }
    case 'routines':
      return { title: 'Routines', description: 'Open your websites and start a focus session in one click.', views: one(<Routines />) };
    case 'tasks':
      return { title: 'Tasks', description: 'Everything you need to do, most important first.', views: one(<CapturePanel key={opened} kind="task" focusId={item} />) };
    case 'notes': {
      const sticky = notes.filter((n) => n.pin).length;
      return {
        title: 'Notes',
        description: 'Notes, highlights and saved pages, and sticky notes on websites.',
        views: [
          { id: '', label: 'Notes', count: notes.length - sticky, content: <CapturePanel key={`note-${opened}`} kind="note" focusId={item} /> },
          { id: 'sticky', label: 'Sticky notes', count: sticky, content: <CapturePanel key={`sticky-${opened}`} kind="sticky" focusId={item} /> },
        ],
      };
    }
    case 'tabs':
      return {
        title: 'Saved tabs',
        description: "Put away tabs you don't need now and get them back later.",
        views: [
          { id: '', label: 'Sessions', content: <SessionsPanel /> },
          {
            id: 'settings',
            label: 'Settings',
            content: (
              <>
                <WorkspaceSettings />
                <AutoArchiveSettings />
              </>
            ),
          },
        ],
      };
    case 'snippets':
      return { title: 'Snippets', description: 'Type a few letters and Kanso writes the rest.', views: one(<SnippetSettings />) };
    case 'report':
      return {
        title: 'Report',
        description: 'Your last 7 days, today included.',
        views: [
          { id: '', label: 'Last 7 days', content: <WeeklyReport /> },
          { id: 'settings', label: 'Settings', content: <ReportSettings /> },
        ],
      };
    case 'general':
      return {
        title: 'General',
        description: 'Sync, backups and help.',
        views: one(
          <>
            <SyncSettings />
            <DataSettings />
            <HelpSettings />
          </>,
        ),
      };
  }
}

function PageView({ tab }: { tab: Tab }) {
  const { sub, go } = useView();
  const { title, description, views } = usePage(tab);
  // "finish" is the overview with the end-of-day routine open.
  const view = views.find((v) => v.id === sub) ?? views[0]!;
  const tabbed = views.length > 1;
  return (
    <>
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        <p className="text-sm text-muted">{description}</p>
      </div>
      {tabbed && (
        <Segmented
          label={title}
          panel="view"
          className="flex-wrap"
          options={views.map(({ id, label, count }) => ({ id, label, count }))}
          value={view.id}
          onChange={(id) => go(id ? `${tab}/${id}` : tab)}
        />
      )}
      <div
        key={`${tab}/${view.id}`}
        id="view"
        role={tabbed ? 'tabpanel' : undefined}
        aria-labelledby={tabbed ? `view-${view.id}` : undefined}
        className="flex min-w-0 flex-col gap-4"
      >
        {view.content}
      </div>
    </>
  );
}

/** What the timer or a schedule is doing, in view on every tab. */
function StatusChip() {
  const now = useNow();
  const { focusState, focusConfig } = useKanso();
  const go = useView((s) => s.go);
  const running = focusState.isActive && focusState.endTime !== null;
  const schedule = lastSchedule(focusConfig, now);
  const done = completedToday(focusState);
  return (
    <button
      type="button"
      onClick={() => go('focus')}
      title="Open Focus"
      className="flex h-8 shrink-0 items-center gap-2 rounded-lg bg-surface-2 px-3 text-xs font-medium text-fg hover:text-accent"
    >
      <span aria-hidden="true" className={`size-2 rounded-full ${running || schedule ? 'bg-accent' : 'bg-field'}`} />
      {running ? (
        <span className="tabular-nums">
          {MODE_LABEL[focusState.mode]} {formatClock(focusState.endTime! - now)}
        </span>
      ) : schedule ? (
        'Blocking sites'
      ) : done ? (
        `${done} ${done === 1 ? 'session' : 'sessions'} today`
      ) : (
        'Ready to focus'
      )}
    </button>
  );
}

async function openSidePanel() {
  const b = browser as unknown as {
    sidePanel?: { open: (o: { windowId: number }) => Promise<void> };
    sidebarAction?: { open: () => Promise<void> };
  };
  if (b.sidePanel) {
    const win = await browser.windows.getCurrent();
    await b.sidePanel.open({ windowId: win.id! });
  } else {
    await b.sidebarAction?.open();
  }
  window.close();
}

function IconButton({ icon, label, onClick }: { icon: 'panel' | 'help'; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
      aria-label={label}
      title={label}
    >
      <Icon name={icon} />
    </button>
  );
}

/** The popup's size: 780 by 600, or what is left of that when the browser makes the popup smaller to fit the screen. */
function usePopupSize() {
  const [size, setSize] = useState({ width: 780, height: 600 });
  useEffect(() => {
    if (!inPopup()) return;
    // The browser sizes the popup to its content first, so measure once that is done.
    const timer = setTimeout(() => setSize({ width: Math.min(780, innerWidth), height: Math.min(600, innerHeight) }), 300);
    return () => clearTimeout(timer);
  }, []);
  return size;
}

/** All of Kanso. `panel`: in the side panel or a window of its own, where it fills the space there is. */
export default function App({ panel = false }: { panel?: boolean }) {
  useApplyTheme();
  const ready = useKanso((s) => s.ready);
  const tab = useView((s) => s.tab);
  const size = usePopupSize();

  useEffect(() => {
    if (ready) void startView(!panel);
  }, [ready]);

  return (
    <div className={`flex bg-bg ${panel ? 'h-screen w-full' : ''}`} style={panel ? undefined : size}>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-2 px-5 pt-4 max-sm:px-3">
          <StatusChip />
          <SearchButton className="h-8 min-w-28 flex-1 truncate" />
          <ThemeSwitcher />
          {!panel && <IconButton icon="panel" label="Open in side panel" onClick={openSidePanel} />}
          <IconButton icon="help" label="How to use Kanso" onClick={() => browser.tabs.create({ url: DOCS_URL })} />
        </header>
        <main key={tab} className="@container relative min-h-0 flex-1 overflow-y-auto">
          <div className="flex min-h-full flex-col gap-4 px-5 pb-4 pt-4 max-sm:px-3">
            {tab ? <PageView tab={tab} /> : <p className="text-sm text-muted">Loading…</p>}
            <Credits />
          </div>
        </main>
        <UndoBar />
      </div>
    </div>
  );
}
