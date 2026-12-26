/** A small window with one form, opened from the right-click menu, the palette or the popup: #snooze/<tab ids>, #note/<tab id>, #thought, or a file to pick: #import, #sounds. */
import { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { ImportData } from '@/components/settings/general';
import { SoundFiles } from '@/components/settings/sounds';
import { SignInGate } from '@/components/SignInGate';
import { StickyForm } from '@/components/StickyForm';
import { ThoughtForm } from '@/components/Thoughts';
import { WhenPicker } from '@/components/WhenPicker';
import { send } from '@/lib/messages';
import { canPin } from '@/lib/notes';
import { initStore, useKanso } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import '@/assets/tailwind.css';

const [form, ids = ''] = location.hash.slice(1).split('/');
const tabIds = ids.split(',').map(Number).filter(Boolean);

function Snooze({ tabs }: { tabs: Browser.tabs.Tab[] }) {
  const [error, setError] = useState('');
  const snooze = async (wakeAt: number) => {
    const result = await send({ type: 'snooze-tabs', tabIds, wakeAt });
    if (result.ok) window.close();
    else setError(result.error);
  };
  return (
    <>
      <h1 className="text-base font-semibold">{tabs.length > 1 ? `Snooze ${tabs.length} tabs` : 'Snooze tab'}</h1>
      <ul className="max-h-40 overflow-y-auto text-sm text-muted">
        {tabs.map((t) => (
          <li key={t.id} className="truncate">
            {t.title}
          </li>
        ))}
      </ul>
      <WhenPicker label="Snooze until…" onPick={snooze} startCustom />
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </>
  );
}

function Sticky({ tab }: { tab: Browser.tabs.Tab }) {
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => {
    browser.storage.session.get('stickyDraft').then(async ({ stickyDraft }) => {
      setDraft((stickyDraft as string | undefined) ?? '');
      await browser.storage.session.remove('stickyDraft');
    });
  }, []);
  // The browser's own pages and private windows can't have one, but the note can still go on other sites.
  const url = canPin(tab.url) && !tab.incognito ? tab.url : undefined;
  return (
    <>
      <h1 className="text-base font-semibold">New sticky note</h1>
      {url && <p className="truncate text-sm text-muted">{tab.title}</p>}
      {draft !== null && <StickyForm url={url} tabId={url ? tab.id : undefined} draft={draft} onSaved={() => window.close()} />}
    </>
  );
}

function App() {
  useApplyTheme();
  const ready = useKanso((s) => s.ready);
  const [tabs, setTabs] = useState<Browser.tabs.Tab[] | null>(null);
  useEffect(() => {
    Promise.all(tabIds.map((id) => browser.tabs.get(id).catch(() => null))).then((found) => setTabs(found.filter((t) => t !== null)));
  }, []);
  if (!ready || !tabs) return null;
  const [first] = tabs;
  if (form === 'thought') {
    return (
      <main className="flex min-h-screen flex-col gap-3 bg-bg p-4">
        <h1 className="text-base font-semibold">Keep it for your break</h1>
        <ThoughtForm autoFocus onSaved={() => window.close()} />
        <p className="text-xs text-muted">Press Enter to save and go back to work.</p>
      </main>
    );
  }
  if (form === 'import' || form === 'sounds') {
    return (
      <main className="flex min-h-screen flex-col gap-3 bg-bg p-4">
        <h1 className="text-base font-semibold">{form === 'import' ? 'Import a backup' : 'Add focus sounds'}</h1>
        <div className="flex flex-wrap gap-2">{form === 'import' ? <ImportData /> : <SoundFiles />}</div>
      </main>
    );
  }
  return (
    <main className="flex min-h-screen flex-col gap-3 bg-bg p-4">
      {!first ? <h1 className="text-base font-semibold">That tab is already closed</h1> : form === 'note' ? <Sticky tab={first} /> : <Snooze tabs={tabs} />}
    </main>
  );
}

initStore();
window.addEventListener('keydown', (e) => e.key === 'Escape' && window.close());
ReactDOM.createRoot(document.getElementById('root')!).render(
  <SignInGate>
    <App />
  </SignInGate>,
);
