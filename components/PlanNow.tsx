import { boxEnd, formatMinute, minuteOfDay, nowAndNext, startBox, todaysBoxes } from '@/lib/plan';
import { isClosed, isEvening } from '@/lib/shutdown';
import { useKanso } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import { Button, Card } from './ui';

/** What the day plan says to do now and next. */
export function PlanNow() {
  const now = useNow(10_000);
  const data = useKanso();
  const { focusState, update } = data;
  const boxes = todaysBoxes(data, now);
  const { current, next } = nowAndNext(boxes, minuteOfDay(now));
  const open = (part: '#plan' | '#shutdown') => browser.tabs.create({ url: browser.runtime.getURL(`/dashboard.html${part}`) });

  return (
    // A block waiting to be started comes first in the popup.
    <Card className={`flex flex-col gap-2 text-sm ${current && !focusState.isActive ? 'order-first' : ''}`}>
      {current && (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 break-words">
            <span className="block text-xs text-muted">Now, until {formatMinute(boxEnd(current))}</span>
            {current.text}
          </p>
          {!focusState.isActive && (
            <Button size="sm" variant="primary" onClick={() => update((d) => startBox(d, current.id))} aria-label={`Start focus on ${current.text}`}>
              Start
            </Button>
          )}
        </div>
      )}
      {next && (
        <p className="break-words">
          <span className="block text-xs text-muted">Next, at {formatMinute(next.start)}</span>
          {next.text}
        </p>
      )}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">{boxes.length ? `${boxes.filter((b) => b.done).length} of ${boxes.length} blocks done` : 'Give each task a time.'}</span>
        <button type="button" className="font-medium text-accent hover:underline" onClick={() => open('#plan')}>
          {boxes.length ? 'Open day plan' : 'Plan your day'}
        </button>
      </div>
      {isEvening(data, minuteOfDay(now)) && !isClosed(data) && (
        <Button size="sm" onClick={() => open('#shutdown')}>
          Finish your day
        </Button>
      )}
    </Card>
  );
}
