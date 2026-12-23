/** Shown before a site on the pause list opens. The address the user was going to is after the # in this page's URL. */
import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { Button } from '@/components/ui';
import { initStore, useKanso } from '@/lib/store';
import { PASS_MINUTES, pausedDomain } from '@/lib/pause';
import { send } from '@/lib/messages';
import { todaysTopThree } from '@/lib/plan';
import { useApplyTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import '@/assets/tailwind.css';

const target = location.hash.slice(1);

async function turnBack() {
  await send({ type: 'pause-back' });
  if (history.length > 1) return history.back();
  // Opened in its own tab: there is nothing to go back to.
  const tab = await browser.tabs.getCurrent();
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id);
}

function Pause() {
  useApplyTheme();
  const now = useNow(250);
  const [openedAt] = useState(Date.now);
  const [error, setError] = useState('');
  const { ready, focusConfig, topThree, nextTopThree, focusState } = useKanso();
  if (!ready) return null;

  const domain = pausedDomain(target, focusConfig.pauseSites);
  const wait = Math.max(0, Math.ceil((openedAt + focusConfig.pauseSeconds * 1000 - now) / 1000));
  const priority = focusState.goal?.text || todaysTopThree({ topThree, nextTopThree }).find((i) => i.text && !i.done)?.text;

  const open = async () => {
    const result = await send({ type: 'pause-open', url: target });
    if (result.ok) location.replace(target);
    else setError(result.error);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="text-sm font-semibold uppercase tracking-[0.2em] text-muted">Kanso</div>
      {domain ? (
        <>
          <h1 className="text-4xl font-semibold tracking-tight">Do you want to open {domain}?</h1>
          <p className="max-w-md text-muted">
            {priority ? (
              <>
                You planned to work on <strong className="text-fg">{priority}</strong>.
              </>
            ) : (
              'Take a breath and decide if you need it right now.'
            )}
          </p>
          <div className="flex flex-col items-center gap-3">
            <Button variant="primary" className="px-6 py-2.5 text-base" onClick={turnBack} autoFocus>
              Don't open it
            </Button>
            <Button variant="ghost" onClick={open} disabled={wait > 0}>
              {wait > 0 ? `You can open it in ${wait}s` : `Open ${domain}`}
            </Button>
          </div>
          <p className="text-xs text-muted">If you open it, Kanso won't ask again for {PASS_MINUTES} minutes.</p>
        </>
      ) : (
        <h1 className="text-2xl font-semibold tracking-tight">This site is no longer on your pause list.</h1>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </main>
  );
}

initStore();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Pause />
  </React.StrictMode>,
);
