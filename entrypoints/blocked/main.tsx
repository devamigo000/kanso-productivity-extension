import React, { useEffect, useState } from 'react';
import { exhaustedDomains, loadUsage, type Usage } from '@/lib/usage';
import ReactDOM from 'react-dom/client';
import { initStore, useKanso } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { formatClock, isBlocking } from '@/lib/focus';
import { lastSchedule } from '@/lib/schedule';
import { formatWhen } from '@/lib/when';
import '@/assets/tailwind.css';

/** The blocked site. Missing on tabs left over from before an update. */
const site = new URLSearchParams(location.search).get('site');

function Blocked() {
  useApplyTheme();
  const now = useNow();
  const ready = useKanso((s) => s.ready);
  const focus = useKanso((s) => s.focusState);
  const blocklist = useKanso((s) => s.focusConfig.blocklist);
  const config = useKanso((s) => s.focusConfig);
  // A site can also be here only because its time limit ran out.
  const listed = !site || blocklist.includes(site);
  const active = listed && isBlocking(focus, now);
  const schedule = lastSchedule(config, now, site);
  const budgets = useKanso((s) => s.focusConfig.dailyBudgets);
  const [usage, setUsage] = useState<Usage | null>(null);
  useEffect(() => {
    loadUsage().then(setUsage);
  }, [now]);
  const overBudget = usage ? exhaustedDomains(usage, budgets).filter((d) => !site || d === site) : [];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="text-sm font-semibold uppercase tracking-[0.2em] text-muted">Kanso</div>
      {!ready ? null : !active && !schedule && overBudget.length > 0 ? (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">Daily limit reached</h1>
          <p className="max-w-md text-muted">
            You've used today's time on {overBudget.join(', ')}. It opens again tomorrow. You can change limits in Kanso under Blocking, Time limits.
          </p>
        </>
      ) : active ? (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">Stay focused</h1>
          <p className="max-w-md text-muted">This site is blocked during your focus session. It will open again when the timer ends.</p>
          <div className="font-mono text-6xl font-light tabular-nums" aria-live="polite">
            {formatClock((focus.endTime ?? now) - now)}
          </div>
          {focus.goal && (
            <p className="max-w-md break-words text-muted">
              You're working on <strong className="text-fg">{focus.goal.text}</strong>.
            </p>
          )}
        </>
      ) : schedule ? (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">Stay focused</h1>
          <p className="max-w-md text-muted">{schedule.schedule.name?.trim() || 'Your schedule'} blocks this site until {formatWhen(schedule.end)}.</p>
        </>
      ) : (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">You can open this site now</h1>
          <p className="max-w-md text-muted">Blocking has ended. You can go back to the page you were trying to open.</p>
          <button
            type="button"
            onClick={() => history.back()}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg"
          >
            Go back
          </button>
        </>
      )}
    </main>
  );
}

initStore();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Blocked />
  </React.StrictMode>,
);
