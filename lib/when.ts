/** Times offered for snoozing a tab or setting a reminder. */
export type WhenKey = 'hour' | 'evening' | 'tomorrow' | 'week';

export const WHEN_KEYS: WhenKey[] = ['hour', 'evening', 'tomorrow', 'week'];

export const WHEN_LABEL: Record<WhenKey, string> = {
  hour: 'In 1 hour',
  evening: 'This evening, 6 PM',
  tomorrow: 'Tomorrow, 9 AM',
  week: 'Next Monday, 9 AM',
};

export function whenTime(key: WhenKey, now = new Date()): number {
  const at = (days: number, hour: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour).getTime();
  switch (key) {
    case 'hour':
      return now.getTime() + 3_600_000;
    case 'evening':
      // Already past 6 PM: use tomorrow evening rather than a time that has gone.
      return at(now.getHours() < 18 ? 0 : 1, 18);
    case 'tomorrow':
      return at(1, 9);
    case 'week':
      return at((8 - now.getDay()) % 7 || 7, 9);
  }
}

/** Choices that make sense now: "This evening" goes away after 6 PM. */
export function whenOptions(now = new Date()): WhenKey[] {
  return WHEN_KEYS.filter((k) => k !== 'evening' || now.getHours() < 18);
}

export function formatWhen(time: number): string {
  const d = new Date(time);
  const sameDay = d.toDateString() === new Date().toDateString();
  const clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return sameDay ? clock : `${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}, ${clock}`;
}
