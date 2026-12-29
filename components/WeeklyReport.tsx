import { useEffect, useState } from 'react';
import { HISTORY_KEY, lastDays, loadHistory, sumDays, type History } from '@/lib/history';
import { useKanso } from '@/lib/store';
import { DISTRACTION_LABEL } from '@/lib/thoughts';
import type { Distraction } from '@/lib/types';
import { formatMinutes } from '@/lib/usage';
import { useView } from '@/lib/view';
import { Card } from './ui';

export function useHistory(): History | null {
  const [history, setHistory] = useState<History | null>(null);
  useEffect(() => {
    const read = () => void loadHistory().then(setHistory);
    const listener = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && HISTORY_KEY in changes) read();
    };
    read();
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, []);
  return history;
}

const dayDate = (key: string) => new Date(`${key}T12:00`);

/** Focus and site time over the last seven days, today included. */
export function WeeklyReport() {
  const go = useView((s) => s.go);
  const history = useHistory();
  const trackSites = useKanso((s) => s.settings.trackSites);
  const timings = useKanso((s) => s.timings);
  const pausesSites = useKanso((s) => s.focusConfig.pauseSites.length > 0);
  if (!history) return null;

  const days = lastDays(7);
  const week = sumDays(history, days);
  const before = sumDays(history, lastDays(7, 7));
  const pauses = week.turnedBack + week.opened;
  const siteSeconds = Object.values(week.sites).reduce((sum, s) => sum + s, 0);
  const from = new Date(`${days[0]}T00:00`).getTime();
  const timed = timings.filter((t) => t.planned && t.finishedAt >= from);
  const total = (key: 'planned' | 'actual') => formatMinutes(timed.reduce((sum, t) => sum + t[key]! * 60, 0));
  const distractions = (Object.entries(week.distractions ?? {}) as [Distraction, number][]).sort((a, b) => b[1] - a[1]);
  const sites = Object.entries(week.sites)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 items-start gap-4 @md:grid-cols-2">
      <Card className="@md:col-span-2">
        <dl className="mb-4 grid grid-cols-2 gap-3 @sm:grid-cols-3">
          <Stat label="Focus time" value={formatMinutes(week.focusSeconds)} detail={`${formatMinutes(before.focusSeconds)} the week before`} />
          <Stat label="Sessions finished" value={String(week.sessions)} detail={`${before.sessions} the week before`} />
          {(pausesSites || pauses > 0) && <Stat label="Turned back" value={String(week.turnedBack)} detail={`of ${pauses} ${pauses === 1 ? 'pause' : 'pauses'}`} />}
        </dl>
        <FocusBars history={history} days={days} />
      </Card>
      <Card>
        <h2 className="mb-3 text-sm font-semibold">Most time on</h2>
        {sites.length > 0 ? (
          <>
            <ol className="flex flex-col gap-3">
              {sites.map(([site, seconds]) => (
                <li key={site} className="text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="truncate">{site}</span>
                    <span className="shrink-0 tabular-nums text-muted">{formatMinutes(seconds)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-surface-2" aria-hidden="true">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(seconds / sites[0]![1]) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-muted">
              {formatMinutes(siteSeconds)} on all sites in the last 7 days.{' '}
              {trackSites ? 'Counts only the tab in front, while you are using the browser.' : 'Time per site is off now, so nothing new is added.'}
            </p>
          </>
        ) : trackSites ? (
          <p className="text-sm text-muted">Nothing recorded yet. Time shows up here as you browse.</p>
        ) : (
          <p className="text-sm text-muted">
            Time per site is off.{' '}
            <button
              type="button"
              className="text-accent underline underline-offset-2"
              onClick={() => go('report/settings')}
            >
              See what it records
            </button>{' '}
            before you turn it on.
          </p>
        )}
      </Card>
      {timed.length > 0 && (
        <Card>
          <h2 className="mb-1 text-sm font-semibold">Planned and actual time</h2>
          <p className="mb-3 text-xs text-muted">
            Planned {total('planned')}, took {total('actual')} of focus.
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {timed.slice(0, 5).map((t) => (
              <li key={t.id}>
                <span className="block break-words">{t.text}</span>
                <span className="block text-xs tabular-nums text-muted">
                  planned {t.planned} min, took {t.actual}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {distractions.length > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">What pulled you away</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {distractions.map(([d, n]) => (
              <li key={d} className="flex justify-between gap-3">
                <span>{DISTRACTION_LABEL[d]}</span>
                <span className="tabular-nums text-muted">
                  {n} {n === 1 ? 'time' : 'times'}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd>
        <span className="block text-2xl font-semibold">{value}</span>
        <span className="text-xs text-muted">{detail}</span>
      </dd>
    </div>
  );
}

/** One bar per day. The longest day and today carry their value; the others show it on hover. */
function FocusBars({ history, days }: { history: History; days: string[] }) {
  const seconds = days.map((d) => history[d]?.focusSeconds ?? 0);
  const max = Math.max(...seconds);
  const peak = seconds.indexOf(max);
  return (
    <>
      <div className="flex h-32 gap-0.5 border-b border-border" aria-hidden="true">
        {days.map((d, i) => (
          <div key={d} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span
              className={`whitespace-nowrap text-xs tabular-nums text-muted ${
                seconds[i]! > 0 && (i === peak || i === days.length - 1) ? '' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              {formatMinutes(seconds[i]!)}
            </span>
            {seconds[i]! > 0 && (
              <div className="w-full max-w-6 rounded-t bg-accent group-hover:opacity-80" style={{ height: `${Math.max(3, (seconds[i]! / max) * 100)}px` }} />
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 text-center text-xs text-muted" aria-hidden="true">
        {days.map((d, i) => (
          <span key={d} className={`flex-1 ${i === days.length - 1 ? 'font-semibold text-fg' : ''}`}>
            {dayDate(d).toLocaleDateString(undefined, { weekday: 'short' })}
          </span>
        ))}
      </div>
      {/* Hidden by a box around it: Firefox still draws the caption of a hidden table */}
      <div className="sr-only left-0">
        <table>
          <caption>Focus time per day</caption>
          <tbody>
            {days.map((d, i) => (
              <tr key={d}>
                <th scope="row">{dayDate(d).toLocaleDateString(undefined, { weekday: 'long' })}</th>
                <td>{formatMinutes(seconds[i]!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
