/**
 * Optional sync of lightweight data (theme, timer settings, blocklist, budgets, feed toggles, snippets)
 * through browser.storage.sync. Last write wins, by timestamp.
 */
import { loadData, updateData } from './storage';
import type { FocusConfig, KansoData, Snippet, Theme } from './types';

interface SyncPayload {
  ts: number;
  theme: Theme;
  focusConfig: FocusConfig;
  snippets: Snippet[];
}

const META_KEY = 'kanso_sync_meta';
const SETTINGS_KEY = 'kanso_sync_settings';
const SNIPPET_PREFIX = 'kanso_sync_snip_';
const CHUNK = 7000; // storage.sync allows ~8 KB per item
const LAST_KEY = 'kanso_sync_last'; // in storage.local: JSON we last pushed or pulled

function payloadOf(d: KansoData): Omit<SyncPayload, 'ts'> {
  return { theme: d.settings.theme, focusConfig: d.focusConfig, snippets: d.snippets };
}

async function lastSynced(): Promise<string> {
  return ((await browser.storage.local.get(LAST_KEY))[LAST_KEY] as string) ?? '';
}

/** Push local changes to sync storage if they differ from what was last synced. */
export async function pushSync(d: KansoData): Promise<string | null> {
  if (!d.settings.syncEnabled) return null;
  const body = JSON.stringify(payloadOf(d));
  if (body === (await lastSynced())) return null;
  const snippetsJson = JSON.stringify(d.snippets);
  const chunks: string[] = [];
  for (let i = 0; i < snippetsJson.length; i += CHUNK) chunks.push(snippetsJson.slice(i, i + CHUNK));
  const items: Record<string, unknown> = {
    [SETTINGS_KEY]: { theme: d.settings.theme, focusConfig: d.focusConfig },
    [META_KEY]: { ts: Date.now(), chunks: chunks.length },
  };
  chunks.forEach((c, i) => (items[`${SNIPPET_PREFIX}${i}`] = c));
  try {
    const old = await browser.storage.sync.get(null);
    const stale = Object.keys(old).filter((k) => k.startsWith(SNIPPET_PREFIX) && !(k in items));
    await browser.storage.sync.set(items);
    if (stale.length) await browser.storage.sync.remove(stale);
    await browser.storage.local.set({ [LAST_KEY]: body });
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Pull from sync storage and apply it locally if it's newer than what we last saw. */
export async function pullSync(): Promise<boolean> {
  const local = await loadData();
  if (!local.settings.syncEnabled) return false;
  const all = await browser.storage.sync.get(null);
  const meta = all[META_KEY] as { ts: number; chunks: number } | undefined;
  const settings = all[SETTINGS_KEY] as Pick<SyncPayload, 'theme' | 'focusConfig'> | undefined;
  if (!meta || !settings) return false;
  let snippets: Snippet[] = local.snippets;
  try {
    let json = '';
    for (let i = 0; i < meta.chunks; i++) json += (all[`${SNIPPET_PREFIX}${i}`] as string) ?? '';
    if (json) snippets = JSON.parse(json);
  } catch {
    return false;
  }
  const incoming = { theme: settings.theme, focusConfig: settings.focusConfig, snippets };
  const body = JSON.stringify(incoming);
  if (body === (await lastSynced()) || body === JSON.stringify(payloadOf(local))) {
    await browser.storage.local.set({ [LAST_KEY]: body });
    return false;
  }
  await browser.storage.local.set({ [LAST_KEY]: body });
  await updateData((d) => ({
    ...d,
    settings: { ...d.settings, theme: incoming.theme },
    focusConfig: { ...d.focusConfig, ...incoming.focusConfig },
    snippets: incoming.snippets,
  }));
  return true;
}

export const SYNC_KEYS = [META_KEY, SETTINGS_KEY];
