/** Kanso's tabs, and how other parts of it open one of them. */
export const TABS = ['today', 'focus', 'blocking', 'routines', 'tasks', 'notes', 'tabs', 'snippets', 'report', 'general'] as const;
export type Tab = (typeof TABS)[number];

/** A tab, with the view inside it if it has several, or one task or note. */
export type Place = Tab | `${Tab}/${string}` | `item/${string}`;

/** Session storage: where the popup should open next, set by the background worker. */
export const OPEN_KEY = 'openPlace';
/** Session storage: where the user was, because the popup closes with every click beside it. */
export const LAST_KEY = 'lastPlace';

export function isPlace(value: unknown): value is Place {
  if (typeof value !== 'string' || !/^[a-z]+(\/[^\s/#?]+)?$/.test(value)) return false;
  const [tab] = value.split('/');
  return tab === 'item' ? value.length > 5 : (TABS as readonly string[]).includes(tab!);
}
