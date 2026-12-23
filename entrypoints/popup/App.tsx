import { useState } from 'react';
import { useKanso } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import { Account } from '@/components/Account';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { FocusPanel } from '@/components/FocusPanel';
import { SessionsPanel } from '@/components/SessionsPanel';
import { SearchButton } from '@/components/SearchButton';
import { CapturePanel } from '@/components/CapturePanel';
import { DOCS_URL } from '@/lib/links';

type Tab = 'focus' | 'sessions' | 'capture';

const TABS: { id: Tab; label: string }[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'capture', label: 'Capture' },
];

/** Set when Kanso opens to show one task or note: #capture/<id>. */
const focusId = location.hash.match(/^#capture\/(.+)$/)?.[1];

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

export default function App({ sidePanel = false }: { sidePanel?: boolean }) {
  useApplyTheme();
  const ready = useKanso((s) => s.ready);
  const [tab, setTab] = useState<Tab>(focusId ? 'capture' : 'focus');

  return (
    <div className={`flex flex-col bg-bg ${sidePanel ? 'h-screen w-full' : 'h-[600px] w-[520px]'}`}>
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h1 className="text-base font-semibold tracking-tight">Kanso</h1>
        {!sidePanel && <SearchButton className="min-w-0 flex-1 truncate" />}
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <button
            type="button"
            onClick={() => browser.tabs.create({ url: browser.runtime.getURL('/dashboard.html') })}
            className="rounded-md px-1.5 py-0.5 text-sm text-muted hover:bg-surface-2 hover:text-fg"
            aria-label="Open dashboard"
            title="Open dashboard"
          >
            ⌂
          </button>
          {!sidePanel && (
            <button
              type="button"
              onClick={openSidePanel}
              className="rounded-md px-1.5 py-0.5 text-sm text-muted hover:bg-surface-2 hover:text-fg"
              aria-label="Open in side panel"
              title="Open in side panel"
            >
              ◧
            </button>
          )}
          <button
            type="button"
            onClick={() => browser.tabs.create({ url: DOCS_URL })}
            className="rounded-md px-1.5 py-0.5 text-sm text-muted hover:bg-surface-2 hover:text-fg"
            aria-label="How to use Kanso"
            title="How to use Kanso"
          >
            ?
          </button>
          <button
            type="button"
            onClick={() => browser.runtime.openOptionsPage()}
            className="rounded-md px-1.5 py-0.5 text-sm text-muted hover:bg-surface-2 hover:text-fg"
            aria-label="Settings"
            title="Settings"
          >
            ⚙
          </button>
        </div>
      </header>

      {/* The side panel can be too narrow for search in the header. */}
      {sidePanel && (
        <div className="px-4 pt-2">
          <SearchButton className="w-full" />
        </div>
      )}

      <nav className="flex gap-1 border-b border-border px-4 py-1.5" role="tablist" aria-label="Sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === t.id ? 'bg-accent text-accent-fg' : 'text-muted hover:bg-surface-2'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto p-4" role="tabpanel">
        {!ready ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : (
          <>
            {tab === 'focus' && <FocusPanel />}
            {tab === 'sessions' && <SessionsPanel />}
            {tab === 'capture' && <CapturePanel focusId={focusId} />}
          </>
        )}
      </main>

      <footer className="border-t border-border px-4 py-2.5">
        <Account />
      </footer>
    </div>
  );
}
