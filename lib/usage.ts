import { todayKey } from './focus';

/** Time spent today on sites that have a daily budget. Kept apart from the main data because it changes often. */
export interface Usage {
  date: string;
  seconds: Record<string, number>;
  /** Domains already warned about today. */
  warned: string[];
}

export const USAGE_KEY = 'kanso_usage';
export const WARN_BEFORE_SECONDS = 5 * 60;

export async function loadUsage(): Promise<Usage> {
  const raw = (await browser.storage.local.get(USAGE_KEY))[USAGE_KEY] as Usage | undefined;
  const today = todayKey();
  if (!raw || raw.date !== today) return { date: today, seconds: {}, warned: [] };
  return raw;
}

export async function saveUsage(usage: Usage) {
  await browser.storage.local.set({ [USAGE_KEY]: usage });
}

/** Which budgeted domain (if any) a hostname belongs to. */
export function budgetDomainFor(host: string, budgets: Record<string, number>): string | null {
  const h = host.replace(/^www\./, '');
  for (const d of Object.keys(budgets)) {
    if (h === d || h.endsWith(`.${d}`)) return d;
  }
  return null;
}

export function exhaustedDomains(usage: Usage, budgets: Record<string, number>): string[] {
  return Object.entries(budgets)
    .filter(([d, mins]) => (usage.seconds[d] ?? 0) >= mins * 60)
    .map(([d]) => d);
}

export function formatMinutes(seconds: number): string {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  if (m === 0) return `${total}s`;
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
