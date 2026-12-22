import { newId } from './id';
import { loadData, updateData } from './storage';
import type { SnoozedTab } from './types';

const SAVABLE = /^(https?|file|ftp):/;

/**
 * Extra copies of pages that are already open, in any window. The copy to keep is the one in view,
 * then a pinned one, then the one used last. Copies that are in view, pinned or playing sound stay open.
 */
export function duplicateTabs(tabs: Browser.tabs.Tab[]): Browser.tabs.Tab[] {
  const groups = new Map<string, Browser.tabs.Tab[]>();
  for (const t of tabs) {
    if (t.id === undefined || !t.url || !SAVABLE.test(t.url)) continue;
    const key = `${t.incognito} ${t.url}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const rank = (t: Browser.tabs.Tab) => (t.active ? 2 : 0) + (t.pinned ? 1 : 0);
  return [...groups.values()].flatMap((group) =>
    group
      .sort((a, b) => rank(b) - rank(a) || (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
      .slice(1)
      .filter((t) => !t.active && !t.pinned && !t.audible),
  );
}

export async function closeDuplicates(): Promise<number> {
  const extra = duplicateTabs(await browser.tabs.query({}));
  await browser.tabs.remove(extra.map((t) => t.id!));
  return extra.length;
}

/** Close a tab and open it again at `wakeAt`. */
export async function snoozeTab(tab: Browser.tabs.Tab, wakeAt: number): Promise<void> {
  if (tab.id === undefined || !tab.url || !SAVABLE.test(tab.url)) throw new Error("This page can't be snoozed.");
  if (!(wakeAt > Date.now())) throw new Error('Choose a time in the future.');
  const saved: SnoozedTab = {
    id: newId(),
    title: tab.title || tab.url,
    url: tab.url,
    favIconUrl: tab.favIconUrl?.startsWith('http') ? tab.favIconUrl : undefined,
    wakeAt,
  };
  await updateData((d) => ({ ...d, snoozedTabs: [...d.snoozedTabs, saved].sort((a, b) => a.wakeAt - b.wakeAt) }));
  // Keep the window open when this is its only tab.
  if ((await browser.tabs.query({ windowId: tab.windowId })).length === 1) await browser.tabs.create({ windowId: tab.windowId });
  await browser.tabs.remove(tab.id);
}

/** Open a tab in the background, or in a new window when none is open. */
async function openQuietly(url: string): Promise<number | undefined> {
  const windows = await browser.windows.getAll({ windowTypes: ['normal'] });
  const target = windows.find((w) => w.focused && !w.incognito) ?? windows.find((w) => !w.incognito);
  if (target) return (await browser.tabs.create({ windowId: target.id, url, active: false })).id;
  return (await browser.windows.create({ url }))?.tabs?.[0]?.id;
}

/** Open the given snoozed tabs, or every tab whose time has come. A tab leaves the list only once it is open. */
export async function wakeTabs(id?: string): Promise<{ tab: SnoozedTab; tabId?: number }[]> {
  const now = Date.now();
  const due = (await loadData()).snoozedTabs.filter((t) => (id ? t.id === id : t.wakeAt <= now));
  const woken: { tab: SnoozedTab; tabId?: number }[] = [];
  for (const tab of due) {
    const tabId = await openQuietly(tab.url);
    await updateData((d) => ({ ...d, snoozedTabs: d.snoozedTabs.filter((t) => t.id !== tab.id) }));
    woken.push({ tab, tabId });
  }
  return woken;
}
