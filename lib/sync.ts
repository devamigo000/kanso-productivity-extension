/**
 * Optional sync of lightweight data (theme, timer settings, blocklist, budgets, feed toggles, snippets)
 * through browser.storage.sync. Last write wins, by timestamp.
 */
import { loadData, updateData } from './storage';
import { cleanFocusConfig, cleanSnippets, cleanTheme } from './sanitize';
import type { FocusConfig, KansoData, Snippet, Theme } from './types';

const META_KEY = 'kanso_sync_meta';
const SETTINGS_KEY = 'kanso_sync_settings';
const SNIPPET_PREFIX = 'kanso_sync_snip_';
const CHUNK = 7000; // storage.sync allows ~8 KB per item
const LAST_KEY = 'kanso_sync_last'; // in storage.local: JSON we last pushed or pulled

/** What gets synced, as text to compare. Keys are sorted, because browsers don't keep their order. */
function bodyOf(d: Pick<KansoData, 'settings' | 'focusConfig' | 'snippets'>): string {
  return inOrder({ theme: d.settings.theme, focusConfig: d.focusConfig, snippets: d.snippets });
}

function inOrder(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
}

async function lastSynced(): Promise<string> {
  const last = (await browser.storage.local.get(LAST_KEY))[LAST_KEY] as string | undefined;
  return last ? inOrder(JSON.parse(last)) : '';
}

/** Push local changes to sync storage if they differ from what was last synced. */
export async function pushSync(d: KansoData): Promise<string | null> {
  if (!d.settings.syncEnabled) return null;
  const body = bodyOf(d);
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
  const settings = all[SETTINGS_KEY] as { theme: Theme; focusConfig: FocusConfig } | undefined;
  if (!meta || !settings) return false;
  let snippets: Snippet[] = local.snippets;
  try {
    let json = '';
    for (let i = 0; i < meta.chunks; i++) json += (all[`${SNIPPET_PREFIX}${i}`] as string) ?? '';
    if (json) snippets = JSON.parse(json);
  } catch {
    return false;
  }
  // Another browser wrote this, maybe with another version of Kanso, so it is checked like an imported file.
  const apply = (d: KansoData): KansoData => ({
    ...d,
    settings: { ...d.settings, theme: cleanTheme(settings.theme) },
    focusConfig: cleanFocusConfig({ ...d.focusConfig, ...settings.focusConfig }),
    snippets: cleanSnippets(snippets),
  });
  const body = bodyOf(apply(local));
  if (body === (await lastSynced()) || body === bodyOf(local)) {
    await browser.storage.local.set({ [LAST_KEY]: body });
    return false;
  }
  await browser.storage.local.set({ [LAST_KEY]: body });
  await updateData(apply);
  return true;
}

export const SYNC_KEYS = [META_KEY, SETTINGS_KEY];
