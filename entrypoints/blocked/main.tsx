import React, { useEffect, useState } from 'react';
import { exhaustedDomains, loadUsage, type Usage } from '@/lib/usage';
import ReactDOM from 'react-dom/client';
import { initStore, useKanso } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { formatClock, isBlocking } from '@/lib/focus';
import '@/assets/tailwind.css';

function Blocked() {
  useApplyTheme();
  const now = useNow();
  const ready = useKanso((s) => s.ready);
  const focus = useKanso((s) => s.focusState);
  const active = isBlocking(focus, now);
  const budgets = useKanso((s) => s.focusConfig.dailyBudgets);
  const [usage, setUsage] = useState<Usage | null>(null);
  useEffect(() => {
    loadUsage().then(setUsage);
  }, [now]);
  const overBudget = usage ? exhaustedDomains(usage, budgets) : [];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="text-sm font-semibold uppercase tracking-[0.2em] text-muted">Kanso</div>
      {!ready ? null : !active && overBudget.length > 0 ? (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">Daily limit reached</h1>
          <p className="max-w-md text-muted">
            You've used today's time on {overBudget.join(', ')}. It opens again tomorrow. You can change limits in Kanso's settings.
          </p>
        </>
      ) : active ? (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">Stay focused</h1>
          <p className="max-w-md text-muted">This site is blocked during your focus session. It will open again when the timer ends.</p>
          <div className="font-mono text-6xl font-light tabular-nums" aria-live="polite">
            {formatClock((focus.endTime ?? now) - now)}
          </div>
        </>
      ) : (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">Focus session over</h1>
          <p className="max-w-md text-muted">Nice work. You can go back to the page you were trying to open.</p>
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
