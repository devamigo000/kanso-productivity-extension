/** What the user wanted when Kanso asked them to sign in. */
export const WAITING = ['json', 'markdown', 'copy'] as const;
export type Waiting = (typeof WAITING)[number];

/** Session storage: kept while Google's window is open, because that closes the popup. */
export const WAITING_KEY = 'signInFor';

export const isWaiting = (value: unknown): value is Waiting => WAITING.includes(value as Waiting);
