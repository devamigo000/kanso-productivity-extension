/** Settings for blocked sites, scheduled blocking, the pause page and the weekly report. */
import { useEffect, useState } from 'react';
import { Button, inputClass, Section, Toggle } from '@/components/ui';
import { normalizeDomain, originsFor } from '@/lib/domains';
import { clearHistory } from '@/lib/history';
import { newId } from '@/lib/id';
import { PASS_MINUTES } from '@/lib/pause';
import { StrictChallenge, useLockedUntil } from '@/components/StrictChallenge';
import { releaseAccess } from '@/lib/access';
import { activeWindow, isSkipped, scheduleSites, skippableWindow, skipSchedule } from '@/lib/schedule';
import { useKanso } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import { formatWhen } from '@/lib/when';
import type { FocusConfig, Schedule } from '@/lib/types';

const narrowInput = `${inputClass.replace('w-full', '')} w-auto`;

function useConfig() {
  const { focusConfig, update } = useKanso();
  const change = (fn: (c: FocusConfig) => Partial<FocusConfig>) =>
    update((d) => ({ ...d, focusConfig: { ...d.focusConfig, ...fn(d.focusConfig) } }));
  return { focusConfig, change };
}

export function BlocklistSettings() {
  const { focusConfig, update } = useKanso();
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [granted, setGranted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    Promise.all(
      focusConfig.blocklist.map(async (d) => [d, await browser.permissions.contains({ origins: originsFor(d) })] as const),
    ).then((pairs) => setGranted(Object.fromEntries(pairs)));
  }, [focusConfig.blocklist]);

  const add = async () => {
    const domain = normalizeDomain(input);
    if (!domain) return setError('Enter a site like youtube.com');
    setError('');
    setInput('');
    // Asked first but not waited for: the site is blocked even if the browser closes the popup to ask.
    const access = requestAccess(domain);
    if (!focusConfig.blocklist.includes(domain)) {
      await update((d) => ({ ...d, focusConfig: { ...d.focusConfig, blocklist: [...d.focusConfig.blocklist, domain] } }));
    }
    await access;
  };

  const requestAccess = async (domain: string) => {
    const ok = await browser.permissions.request({ origins: originsFor(domain) }).catch(() => false);
    setGranted((g) => ({ ...g, [domain]: ok }));
    // Rebuild rules so this site switches from "blocked" to the friendlier redirect.
    if (ok) await update((d) => ({ ...d }));
  };

  const remove = async (domain: string) => {
    await update((d) => ({
      ...d,
      focusConfig: { ...d.focusConfig, blocklist: d.focusConfig.blocklist.filter((x) => x !== domain) },
    }));
    await releaseAccess(domain);
  };

  return (
    <Section
      id="blocking"
      title="Blocked sites"
      description="These sites are blocked while a focus session or a schedule is running. Subdomains are included."
    >
      <div className="flex gap-2">
        <input
          className={inputClass}
          placeholder="youtube.com"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          aria-label="Site to block"
        />
        <Button variant="primary" onClick={add}>
          Add
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
      <ul className="mt-3 divide-y divide-border">
        {focusConfig.blocklist.length === 0 && <li className="py-2 text-sm text-muted">No sites yet.</li>}
        {focusConfig.blocklist.map((d) => (
          <li key={d} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">{d}</span>
            {granted[d] === false && (
              <button
                type="button"
                className="text-xs text-accent hover:underline"
                onClick={() => requestAccess(d)}
                title="Without access, Chrome shows its own error page instead of Kanso's focus page"
              >
                Allow focus page
              </button>
            )}
            <Button size="sm" variant="ghost" onClick={() => remove(d)} aria-label={`Remove ${d}`}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Monday first. The number is the day as Date.getDay() gives it. */
const DAYS: [number, string, string][] = [
  [1, 'Mon', 'Monday'],
  [2, 'Tue', 'Tuesday'],
  [3, 'Wed', 'Wednesday'],
  [4, 'Thu', 'Thursday'],
  [5, 'Fri', 'Friday'],
  [6, 'Sat', 'Saturday'],
  [0, 'Sun', 'Sunday'],
];

export function ScheduleSettings() {
  const { focusConfig, change } = useConfig();
  const update = useKanso((s) => s.update);
  const now = useNow(10_000);
  /** While blocking runs, the whole tab already asks for the sentence. */
  const locked = useLockedUntil() !== null;
  const [asking, setAsking] = useState('');
  const setSkip = (id: string, day: string | undefined) => {
    setAsking('');
    void update((d) => skipSchedule(d, id, day));
  };
  const edit = (id: string, patch: Partial<Schedule>) =>
    change((c) => ({ schedules: c.schedules.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const add = () =>
    change((c) => ({ schedules: [...c.schedules, { id: newId(), enabled: true, days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' }] }));

  return (
    <Section
      id="schedule"
      title="Scheduled blocking"
      description="Block your sites at set times, with no timer to start. If the end is earlier than the start, blocking runs into the next day."
    >
      <ul className="flex flex-col divide-y divide-border">
        {focusConfig.schedules.map((s, i) => {
          const running = activeWindow(s, now);
          const skippable = skippableWindow(s, now);
          const skipped = isSkipped(s, now);
          const label = s.name?.trim() || `Schedule ${i + 1}`;
          return (
            <li key={s.id} className="flex flex-col gap-3 py-4 first:pt-0">
              <input
                className={inputClass}
                placeholder="Name, such as Work or Study"
                defaultValue={s.name ?? ''}
                onBlur={(e) => e.target.value.trim() !== (s.name ?? '') && edit(s.id, { name: e.target.value.trim() || undefined })}
                maxLength={40}
                aria-label={`Schedule ${i + 1} name`}
              />
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <input type="time" required className={narrowInput} value={s.start} onChange={(e) => e.target.value && edit(s.id, { start: e.target.value })} aria-label={`Schedule ${i + 1} start`} />
                to
                <input type="time" required className={narrowInput} value={s.end} onChange={(e) => e.target.value && edit(s.id, { end: e.target.value })} aria-label={`Schedule ${i + 1} end`} />
                <span className="flex-1 text-xs text-muted">{skipped ? 'Skipped today' : running && scheduleSites(s, focusConfig.blocklist).length > 0 && `Blocking until ${formatWhen(running.end)}`}</span>
                <Toggle checked={s.enabled} onChange={(enabled) => edit(s.id, { enabled })} label={`Schedule ${i + 1}`} />
                <Button size="sm" variant="ghost" onClick={() => change((c) => ({ schedules: c.schedules.filter((x) => x.id !== s.id) }))} aria-label={`Remove schedule ${i + 1}`}>
                  Remove
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Schedule ${i + 1} days`}>
                {DAYS.map(([day, short, long]) => {
                  const on = s.days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      aria-label={long}
                      onClick={() => edit(s.id, { days: on ? s.days.filter((d) => d !== day) : [...s.days, day] })}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${on ? 'border-accent bg-accent text-accent-fg' : 'border-border text-muted hover:bg-surface-2'}`}
                    >
                      {short}
                    </button>
                  );
                })}
              </div>
              <SchedulePicker schedule={s} label={label} blocklist={focusConfig.blocklist} onChange={(sites) => edit(s.id, { sites })} />
              {skippable && (
                <div>
                  <Button
                    size="sm"
                    onClick={() =>
                      skipped ? setSkip(s.id, undefined) : focusConfig.strictMode && !locked ? setAsking(s.id) : setSkip(s.id, skippable.day)
                    }
                    aria-label={skipped ? `Turn ${label} back on for today` : `Skip ${label} today`}
                  >
                    {skipped ? "Don't skip today" : 'Skip today'}
                  </Button>
                  {asking === s.id && (
                    <div className="mt-2">
                      <StrictChallenge action="skip this schedule today" onPass={() => setSkip(s.id, skippable.day)} onCancel={() => setAsking('')} />
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Button onClick={add}>Add a schedule</Button>
      {focusConfig.schedules.length > 0 && focusConfig.blocklist.length === 0 && (
        <p className="mt-2 text-xs text-muted">Add sites under Sites, or a schedule has nothing to block.</p>
      )}
    </Section>
  );
}

/** Which of the blocked sites a schedule applies to. */
function SchedulePicker({
  schedule,
  label,
  blocklist,
  onChange,
}: {
  schedule: Schedule;
  label: string;
  blocklist: string[];
  onChange: (sites: string[] | undefined) => void;
}) {
  if (!blocklist.length) return null;
  const chosen = scheduleSites(schedule, blocklist);
  return (
    <div className="flex flex-col gap-2 text-sm">
      <select className={narrowInput} value={schedule.sites ? 'some' : 'all'} onChange={(e) => onChange(e.target.value === 'all' ? undefined : blocklist)} aria-label={`Sites ${label} blocks`}>
        <option value="all">Block all my blocked sites</option>
        <option value="some">Block only the sites I tick</option>
      </select>
      {schedule.sites && (
        <div className="flex flex-wrap gap-x-4 gap-y-1" role="group" aria-label={`Sites ${label} blocks`}>
          {blocklist.map((d) => (
            <label key={d} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="accent-[var(--k-accent)]"
                checked={chosen.includes(d)}
                onChange={(e) => onChange(e.target.checked ? [...chosen, d] : chosen.filter((x) => x !== d))}
              />
              {d}
            </label>
          ))}
        </div>
      )}
      {!chosen.length && <p className="text-xs text-muted">Tick at least one site, or this schedule has nothing to block.</p>}
    </div>
  );
}

export function PauseSettings() {
  const { focusConfig, change } = useConfig();
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [granted, setGranted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    Promise.all(
      focusConfig.pauseSites.map(async (d) => [d, await browser.permissions.contains({ origins: originsFor(d) })] as const),
    ).then((pairs) => setGranted(Object.fromEntries(pairs)));
  }, [focusConfig.pauseSites]);

  const requestAccess = async (domain: string) => {
    const ok = await browser.permissions.request({ origins: originsFor(domain) }).catch(() => false);
    setGranted((g) => ({ ...g, [domain]: ok }));
    return ok;
  };

  const add = async () => {
    const domain = normalizeDomain(input);
    if (!domain) return setError('Enter a site like instagram.com');
    setError('');
    setInput('');
    // Asked first but not waited for: the site is on the list even if the browser closes the popup to ask.
    const access = requestAccess(domain);
    await change((c) => (c.pauseSites.includes(domain) ? {} : { pauseSites: [...c.pauseSites, domain] }));
    if (!(await access)) setError(`Kanso needs access to ${domain} to show the pause page.`);
  };

  return (
    <Section
      id="pause"
      title="Pause before opening"
      description={`These sites ask if you really want to open them, after a short wait. If you do, Kanso won't ask again for ${PASS_MINUTES} minutes.`}
    >
      <div className="flex gap-2">
        <input
          className={inputClass}
          placeholder="instagram.com"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          aria-label="Site to pause"
        />
        <Button variant="primary" onClick={add}>
          Add
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
      <ul className="mt-3 divide-y divide-border">
        {focusConfig.pauseSites.length === 0 && <li className="py-2 text-sm text-muted">No sites yet.</li>}
        {focusConfig.pauseSites.map((d) => (
          <li key={d} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">{d}</span>
            {granted[d] === false && (
              <button type="button" className="text-xs text-accent hover:underline" onClick={() => requestAccess(d)}>
                Allow access to turn on
              </button>
            )}
            <Button size="sm" variant="ghost" onClick={() => change((c) => ({ pauseSites: c.pauseSites.filter((x) => x !== d) }))} aria-label={`Remove ${d}`}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <label className="mt-3 flex items-center gap-2 text-sm">
        Wait
        <select className={narrowInput} value={focusConfig.pauseSeconds} onChange={(e) => change(() => ({ pauseSeconds: Number(e.target.value) }))}>
          {[5, 10, 20, 30, 60].map((s) => (
            <option key={s} value={s}>
              {s} seconds
            </option>
          ))}
        </select>
      </label>
    </Section>
  );
}

export function ReportSettings() {
  const { settings, update } = useKanso();
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const remove = async () => {
    if (!confirming) return setConfirming(true);
    await clearHistory();
    await update((d) => ({ ...d, timings: [] }));
    setConfirming(false);
    setDeleted(true);
  };

  return (
    <Section id="report" title="What the report records" description="Focus time, finished sessions, what pulled you away and how long planned work took are always counted, on this device only.">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span>Also record time per site</span>
        <Toggle
          checked={settings.trackSites}
          onChange={(trackSites) => update((d) => ({ ...d, settings: { ...d.settings, trackSites } }))}
          label="Record time per site"
        />
      </div>
      <p className="mt-1 text-xs text-muted">
        When this is on, Kanso records the name of each site you visit (like example.com, never the page) and how long you spend on it, to show your most used
        sites. It stays on this device for 14 days and is never sent anywhere. Private windows are not recorded.
      </p>
      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" variant={confirming ? 'danger' : 'secondary'} onClick={remove} onBlur={() => setConfirming(false)}>
          {confirming ? 'Confirm delete' : 'Delete report data'}
        </Button>
        {deleted && <span className="text-xs text-muted">Deleted.</span>}
      </div>
    </Section>
  );
}
