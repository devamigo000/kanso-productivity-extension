import React from 'react';
import ReactDOM from 'react-dom/client';
import { initStore, useKanso } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { completedToday, formatClock, MODE_LABEL, modeMinutes, todayKey } from '@/lib/focus';
import { send } from '@/lib/messages';
import { FocusControls } from '@/components/FocusControls';
import { RoutineButtons } from '@/components/Routines';
import { ScheduleStatus } from '@/components/ScheduleStatus';
import { SearchButton } from '@/components/SearchButton';
import { SignInGate } from '@/components/SignInGate';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { WeeklyReport } from '@/components/WeeklyReport';
import { Button, Card } from '@/components/ui';
import type { KansoData } from '@/lib/types';
import '@/assets/tailwind.css';

function greeting(h: number) {
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Today's three priorities; yesterday's unfinished ones are carried over. */
function todaysItems(data: KansoData) {
  const { topThree } = data;
  const base = topThree.date === todayKey() ? topThree.items : topThree.items.filter((i) => !i.done && i.text);
  return [0, 1, 2].map((i) => base[i] ?? { text: '', done: false });
}

function TopThree() {
  const data = useKanso();
  const items = todaysItems(data);
  const save = (index: number, patch: Partial<{ text: string; done: boolean }>) =>
    data.update((d) => {
      const next = todaysItems(d).map((it, i) => (i === index ? { ...it, ...patch } : it));
      return { ...d, topThree: { date: todayKey(), items: next } };
    });

  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Today's top 3</h2>
      <ol className="flex flex-col gap-2">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={it.done}
              disabled={!it.text}
              onChange={(e) => save(i, { done: e.target.checked })}
              className="h-4 w-4 accent-[var(--k-accent)]"
              aria-label={`Mark priority ${i + 1} done`}
            />
            <input
              key={`${i}-${it.text}`}
              defaultValue={it.text}
              placeholder={['Most important thing today', 'Second priority', 'Third priority'][i]}
              onBlur={(e) => e.target.value !== it.text && save(i, { text: e.target.value.trim(), done: false })}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              className={`flex-1 border-b border-transparent bg-transparent py-1 text-lg outline-none placeholder:text-muted/60 focus:border-border ${
                it.done ? 'text-muted line-through' : ''
              }`}
              aria-label={`Priority ${i + 1}`}
            />
          </li>
        ))}
      </ol>
    </Card>
  );
}

function FocusCard() {
  const now = useNow();
  const { focusState, focusConfig } = useKanso();
  const running = focusState.isActive && focusState.endTime !== null;
  const remaining = running ? focusState.endTime! - now : modeMinutes(focusConfig, focusState.mode) * 60_000;
  return (
    <Card className="flex flex-col items-center gap-3 p-5 text-center">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{MODE_LABEL[focusState.mode]}</h2>
      <div className="font-mono text-5xl font-light tabular-nums">{formatClock(remaining)}</div>
      <ScheduleStatus />
      <FocusControls />
      <p className="text-xs text-muted">{completedToday(focusState)} focus {completedToday(focusState) === 1 ? 'session' : 'sessions'} today</p>
    </Card>
  );
}

function PinnedWorkspaces() {
  const workspaces = useKanso((s) => s.workspaces).filter((w) => w.pinned);
  if (!workspaces.length) {
    return (
      <p className="text-sm text-muted">
        Pin workspaces in{' '}
        <button type="button" className="text-accent hover:underline" onClick={() => browser.runtime.openOptionsPage()}>
          settings
        </button>{' '}
        to see them here.
      </p>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {workspaces.map((w) => (
        <Card key={w.id} className="p-4">
          <h3 className="mb-2 flex items-center gap-2 font-medium">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: w.color }} />
            {w.name}
          </h3>
          {w.sessions.length === 0 && <p className="text-xs text-muted">No sessions yet.</p>}
          <ul className="flex flex-col gap-1">
            {w.sessions.slice(0, 5).map((s) => (
              <li key={s.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{s.title}</span>
                <span className="text-xs text-muted">{s.tabs.length} tabs</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const win = await browser.windows.getCurrent();
                    await send({ type: 'restore-session', sessionId: s.id, target: 'current', windowId: win.id });
                  }}
                >
                  Open
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function Dashboard() {
  useApplyTheme();
  const ready = useKanso((s) => s.ready);
  const now = useNow(10_000);
  const d = new Date(now);
  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col gap-8 px-6 py-10">
      <header className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted">{d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 className="text-3xl font-semibold tracking-tight">
            {greeting(d.getHours())}
            <span className="ml-3 font-light text-muted">{d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <SearchButton className="w-48" />
          <ThemeSwitcher />
        </div>
      </header>
      {ready && (
        <>
          <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
            <TopThree />
            <FocusCard />
          </div>
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Work routines</h2>
            <RoutineButtons />
          </section>
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Pinned workspaces</h2>
            <PinnedWorkspaces />
          </section>
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Last 7 days</h2>
            <WeeklyReport />
          </section>
        </>
      )}
    </div>
  );
}

initStore();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SignInGate>
      <Dashboard />
    </SignInGate>
  </React.StrictMode>,
);
