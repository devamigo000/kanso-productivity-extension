/** Daily totals for the weekly report. Kept on this device under its own key, and never exported or synced. */
import { todayKey } from './focus';
import type { Distraction } from './types';

export interface DayStats {
  sessions: number;
  focusSeconds: number;
  /** Pauses where the user chose not to open the site, and where they opened it. */
  turnedBack: number;
  opened: number;
  /** Site -> seconds. Only filled in while site tracking is on. */
  sites: Record<string, number>;
  /** How often each thing pulled the user away. Missing on days from before Kanso kept it. */
  distractions?: Partial<Record<Distraction, number>>;
}

export type History = Record<string, DayStats>;

export const HISTORY_KEY = 'kanso_history';
const KEEP_DAYS = 14;
const MAX_SITES_PER_DAY = 200;

const emptyDay = (): DayStats => ({ sessions: 0, focusSeconds: 0, turnedBack: 0, opened: 0, sites: {}, distractions: {} });

/** Date keys for the last `count` days, oldest first, ending `endOffset` days ago. */
export function lastDays(count: number, endOffset = 0, now = new Date()): string[] {
  return Array.from({ length: count }, (_, i) =>
    todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - endOffset - (count - 1 - i))),
  );
}

export async function loadHistory(): Promise<History> {
  return ((await browser.storage.local.get(HISTORY_KEY))[HISTORY_KEY] as History | undefined) ?? {};
}

let queue: Promise<void> = Promise.resolve();

/** Change today's totals and drop days older than two weeks. Only the background calls this, so writes never overlap. */
export function recordToday(change: (day: DayStats) => void): Promise<void> {
  queue = queue
    .then(async () => {
      const history = await loadHistory();
      const kept: History = {};
      for (const key of lastDays(KEEP_DAYS)) if (history[key]) kept[key] = history[key];
      const day = (kept[todayKey()] ??= emptyDay());
      change(day);
      const sites = Object.entries(day.sites);
      if (sites.length > MAX_SITES_PER_DAY) {
        day.sites = Object.fromEntries(sites.sort((a, b) => b[1] - a[1]).slice(0, MAX_SITES_PER_DAY));
      }
      await browser.storage.local.set({ [HISTORY_KEY]: kept });
    })
    .catch((e) => console.error('Kanso report update failed', e));
  return queue;
}

export async function clearHistory(): Promise<void> {
  await browser.storage.local.remove(HISTORY_KEY);
}

export function sumDays(history: History, keys: string[]): DayStats {
  const total = emptyDay();
  for (const key of keys) {
    const day = history[key];
    if (!day) continue;
    total.sessions += day.sessions;
    total.focusSeconds += day.focusSeconds;
    total.turnedBack += day.turnedBack;
    total.opened += day.opened;
    for (const [site, s] of Object.entries(day.sites)) total.sites[site] = (total.sites[site] ?? 0) + s;
    for (const [d, n] of Object.entries(day.distractions ?? {}) as [Distraction, number][]) total.distractions![d] = (total.distractions![d] ?? 0) + n;
  }
  return total;
}
