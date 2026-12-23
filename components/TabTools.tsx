import { useEffect, useState } from 'react';
import { send } from '@/lib/messages';
import { useKanso } from '@/lib/store';
import { duplicateTabs, rescheduleTab } from '@/lib/tabs';
import { formatWhen } from '@/lib/when';
import { Icon } from './Icon';
import { Button, Card, SectionTitle } from './ui';
import { WhenPicker } from './WhenPicker';

/** Snooze the current tab and close duplicates. */
export function TabTools() {
  const [duplicates, setDuplicates] = useState(0);
  const [selected, setSelected] = useState(1);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const count = () => void browser.tabs.query({}).then((tabs) => setDuplicates(duplicateTabs(tabs).length));
    const countSelected = () =>
      void browser.tabs.query({ highlighted: true, currentWindow: true }).then((tabs) => setSelected(Math.max(1, tabs.length)));
    count();
    countSelected();
    browser.tabs.onHighlighted.addListener(countSelected);
    browser.tabs.onUpdated.addListener(count);
    browser.tabs.onRemoved.addListener(count);
    return () => {
      browser.tabs.onHighlighted.removeListener(countSelected);
      browser.tabs.onUpdated.removeListener(count);
      browser.tabs.onRemoved.removeListener(count);
    };
  }, []);

  const snooze = async (wakeAt: number) => {
    // The tab in view is always one of the selected ones.
    const tabs = await browser.tabs.query({ highlighted: true, currentWindow: true });
    const result = await send({ type: 'snooze-tabs', tabIds: tabs.map((t) => t.id!), wakeAt });
    setMessage(result.ok ? `${result.count === 1 ? 'Snoozed' : `Snoozed ${result.count} tabs`} until ${formatWhen(wakeAt)}.` : result.error);
  };

  const closeDuplicates = async () => {
    const result = await send({ type: 'close-duplicates' });
    setMessage(result.ok ? `Closed ${result.count} duplicate ${result.count === 1 ? 'tab' : 'tabs'}.` : result.error);
  };

  return (
    <Card className="mt-2 flex flex-col gap-2">
      <WhenPicker label={selected > 1 ? `Snooze ${selected} selected tabs until…` : 'Snooze this tab until…'} onPick={snooze} />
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
  /** The tab whose time is being changed. */
  const [changing, setChanging] = useState<string | null>(null);
  if (!snoozed.length) return null;
  return (
    <>
      <SectionTitle>Snoozed ({snoozed.length})</SectionTitle>
      <Card className="p-1">
        <ul>
          {snoozed.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 rounded px-2 py-1 hover:bg-surface-2">
              <button
                type="button"
                onClick={() => send({ type: 'wake-tab', id: t.id })}
                className="min-w-0 flex-1 truncate text-left text-xs"
                title={`Open now: ${t.url}`}
              >
                {t.title}
              </button>
              <span className="shrink-0 text-xs text-muted">{formatWhen(t.wakeAt)}</span>
              <button
                type="button"
                onClick={() => setChanging(changing === t.id ? null : t.id)}
                aria-expanded={changing === t.id}
                aria-label={`Change time for ${t.title}`}
                className="shrink-0 rounded px-1 text-xs text-muted hover:text-fg"
              >
                Change time
              </button>
              <button
                type="button"
                onClick={() => update((d) => ({ ...d, snoozedTabs: d.snoozedTabs.filter((x) => x.id !== t.id) }))}
                className="flex shrink-0 items-center justify-center rounded text-muted hover:text-red-600"
                aria-label={`Delete ${t.title}`}
                title="Delete"
              >
                <Icon name="close" />
              </button>
              {changing === t.id && (
                <div className="basis-full">
                  <WhenPicker
                    label="Open it…"
                    onPick={(wakeAt) => {
                      setChanging(null);
                      void update((d) => rescheduleTab(d, t.id, wakeAt));
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
