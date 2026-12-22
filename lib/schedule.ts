import { isBlocking } from './focus';
import type { KansoData, Schedule } from './types';

function atTime(day: Date, time: string): Date {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

function validTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

/** The window of this schedule that covers `now`, if there is one. */
export function activeWindow(s: Schedule, now = Date.now()): { start: number; end: number } | null {
  if (!s.enabled || !validTime(s.start) || !validTime(s.end)) return null;
  const today = new Date(now);
  // A window that runs past midnight may have started yesterday.
  for (const back of [0, 1]) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    if (!s.days.includes(day.getDay())) continue;
    const start = atTime(day, s.start);
    let end = atTime(day, s.end);
    if (end <= start) end = atTime(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1), s.end);
    if (now >= start.getTime() && now < end.getTime()) return { start: start.getTime(), end: end.getTime() };
  }
  return null;
}

/** When the schedules blocking right now end, or null if none is running. */
export function scheduledUntil(schedules: Schedule[], now = Date.now()): number | null {
  const ends = schedules.map((s) => activeWindow(s, now)?.end).filter((e) => e !== undefined);
  return ends.length ? Math.max(...ends) : null;
}

/** When strict mode protects blocking right now: the time it ends, or null when nothing is locked. */
export function lockedUntil({ focusConfig, focusState }: Pick<KansoData, 'focusConfig' | 'focusState'>, now = Date.now()): number | null {
  if (!focusConfig.strictMode) return null;
  // A schedule with no sites blocks nothing, so there is nothing to protect.
  const schedules = focusConfig.blocklist.length ? focusConfig.schedules : [];
  const ends = [isBlocking(focusState, now) ? focusState.endTime : null, scheduledUntil(schedules, now)];
  const latest = Math.max(...ends.map((e) => e ?? 0));
  return latest || null;
}
