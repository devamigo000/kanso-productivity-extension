import { isBlocking, todayKey } from './focus';
import type { FocusConfig, KansoData, Schedule } from './types';

type Schedules = Pick<FocusConfig, 'schedules' | 'blocklist'>;

/** One run of a schedule. `day` is the local date it starts on. */
interface Window {
  start: number;
  end: number;
  day: string;
}

function atTime(day: Date, time: string): Date {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

function validTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

/** The run of this schedule that starts on `day`, whether or not the user skipped it. */
function windowOn(s: Schedule, day: Date): Window | null {
  if (!s.enabled || !validTime(s.start) || !validTime(s.end) || !s.days.includes(day.getDay())) return null;
  const start = atTime(day, s.start);
  let end = atTime(day, s.end);
  if (end <= start) end = atTime(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1), s.end);
  return { start: start.getTime(), end: end.getTime(), day: todayKey(day) };
}

/** Today's run and yesterday's, which may have gone past midnight. */
function recentWindows(s: Schedule, now: number): Window[] {
  const today = new Date(now);
  return [0, 1]
    .map((back) => windowOn(s, new Date(today.getFullYear(), today.getMonth(), today.getDate() - back)))
    .filter((w) => w !== null);
}

/** The window of this schedule that covers `now`, if there is one. */
export function activeWindow(s: Schedule, now = Date.now()): Window | null {
  return recentWindows(s, now).find((w) => w.day !== s.skip && now >= w.start && now < w.end) ?? null;
}

/** The run that "Skip today" is about: the one in progress, or else one still to come today. */
export function skippableWindow(s: Schedule, now = Date.now()): Window | null {
  const windows = recentWindows(s, now).filter((w) => now < w.end);
  return windows.find((w) => now >= w.start) ?? windows[0] ?? null;
}

export function isSkipped(s: Schedule, now = Date.now()): boolean {
  return !!s.skip && skippableWindow(s, now)?.day === s.skip;
}

export function scheduleName(s: Schedule): string {
  return s.name?.trim() || 'Scheduled blocking';
}

/** The sites a schedule blocks. Only sites still on the block list count. */
export function scheduleSites(s: Schedule, blocklist: string[]): string[] {
  return s.sites ? blocklist.filter((d) => s.sites!.includes(d)) : blocklist;
}

/** The schedules blocking something right now. */
export function runningSchedules({ schedules, blocklist }: Schedules, now = Date.now()) {
  return schedules.flatMap((schedule) => {
    const window = activeWindow(schedule, now);
    const sites = scheduleSites(schedule, blocklist);
    return window && sites.length ? [{ schedule, sites, ...window }] : [];
  });
}

/** The running schedule that ends last, for one site or for any. */
export function lastSchedule(config: Schedules, now = Date.now(), site?: string | null) {
  const running = runningSchedules(config, now).filter((r) => !site || r.sites.includes(site));
  return running.sort((a, b) => b.end - a.end)[0] ?? null;
}

/** When strict mode protects blocking right now: the time it ends, or null when nothing is locked. */
export function lockedUntil({ focusConfig, focusState }: Pick<KansoData, 'focusConfig' | 'focusState'>, now = Date.now()): number | null {
  if (!focusConfig.strictMode) return null;
  const ends = [isBlocking(focusState, now) ? focusState.endTime : null, lastSchedule(focusConfig, now)?.end];
  const latest = Math.max(...ends.map((e) => e ?? 0));
  return latest || null;
}

export function skipSchedule(data: KansoData, id: string, skip: string | undefined): KansoData {
  const schedules = data.focusConfig.schedules.map((s) => (s.id === id ? { ...s, skip } : s));
  return { ...data, focusConfig: { ...data.focusConfig, schedules } };
}
