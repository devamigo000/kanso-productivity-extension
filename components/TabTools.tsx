import { useEffect, useState } from 'react';
import { send } from '@/lib/messages';
import { useKanso } from '@/lib/store';
import { duplicateTabs } from '@/lib/tabs';
import { formatWhen } from '@/lib/when';
import { Button, Card, SectionTitle } from './ui';
import { WhenPicker } from './WhenPicker';

/** Snooze the current tab and close duplicates. */
export function TabTools() {
  const [duplicates, setDuplicates] = useState(0);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const count = () => void browser.tabs.query({}).then((tabs) => setDuplicates(duplicateTabs(tabs).length));
    count();
    browser.tabs.onUpdated.addListener(count);
    browser.tabs.onRemoved.addListener(count);
    return () => {
      browser.tabs.onUpdated.removeListener(count);
      browser.tabs.onRemoved.removeListener(count);
    };
  }, []);

  const snooze = async (wakeAt: number) => {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return;
    const result = await send({ type: 'snooze-tab', tabId: tab.id, wakeAt });
    setMessage(result.ok ? `Snoozed until ${formatWhen(wakeAt)}.` : result.error);
  };

  const closeDuplicates = async () => {
    const result = await send({ type: 'close-duplicates' });
    setMessage(result.ok ? `Closed ${result.count} duplicate ${result.count === 1 ? 'tab' : 'tabs'}.` : result.error);
  };

  return (
    <Card className="mt-2 flex flex-col gap-2">
      <WhenPicker label="Snooze this tab until…" onPick={snooze} />
      {duplicates > 0 && (
        <Button onClick={closeDuplicates}>
          Close {duplicates} duplicate {duplicates === 1 ? 'tab' : 'tabs'}
        </Button>
      )}
      {message && (
        <p role="status" className="text-xs text-muted">
          {message}
        </p>
      )}
    </Card>
  );
}

export function SnoozedTabs() {
  const snoozed = useKanso((s) => s.snoozedTabs);
  const update = useKanso((s) => s.update);
  if (!snoozed.length) return null;
  return (
    <>
      <SectionTitle>Snoozed ({snoozed.length})</SectionTitle>
      <Card className="p-1">
        <ul>
          {snoozed.map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded px-2 py-1 hover:bg-surface-2">
              <button
                type="button"
                onClick={() => send({ type: 'wake-tab', id: t.id })}
                className="min-w-0 flex-1 truncate text-left text-xs"
                title={`Open now: ${t.url}`}
              >
                {t.title}
              </button>
              <span className="shrink-0 text-[10px] text-muted">{formatWhen(t.wakeAt)}</span>
              <button
                type="button"
                onClick={() => update((d) => ({ ...d, snoozedTabs: d.snoozedTabs.filter((x) => x.id !== t.id) }))}
                className="shrink-0 rounded px-1 text-xs text-muted hover:text-red-600"
                aria-label={`Delete ${t.title}`}
                title="Delete"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
