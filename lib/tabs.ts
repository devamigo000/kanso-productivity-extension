import { newId } from './id';
import { loadData, updateData } from './storage';
import type { KansoData, SnoozedTab } from './types';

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

const byTime = (tabs: SnoozedTab[]) => [...tabs].sort((a, b) => a.wakeAt - b.wakeAt);

/** The tabs a snooze is about: every selected tab when `tab` is one of several, otherwise just `tab`. */
export async function selectedTabs(tab: Browser.tabs.Tab): Promise<Browser.tabs.Tab[]> {
  const selected = await browser.tabs.query({ windowId: tab.windowId, highlighted: true });
  return selected.length > 1 && selected.some((t) => t.id === tab.id) ? selected : [tab];
}

/** Close tabs from one window and open them again at `wakeAt`. Returns how many were snoozed. */
export async function snoozeTabs(tabs: Browser.tabs.Tab[], wakeAt: number): Promise<number> {
  if (!(wakeAt > Date.now())) throw new Error('Choose a time in the future.');
  // A private tab would be written to disk and come back in a normal window.
  const allowed = tabs.filter((t) => t.id !== undefined && t.url && SAVABLE.test(t.url) && !t.incognito);
  const windowId = allowed[0]?.windowId;
  if (windowId === undefined) {
    throw new Error(tabs.some((t) => t.incognito) ? "Private tabs can't be snoozed." : "This page can't be snoozed.");
  }
  const saved: SnoozedTab[] = allowed.map((t) => ({
    id: newId(),
    title: t.title || t.url!,
    url: t.url!,
    favIconUrl: t.favIconUrl?.startsWith('http') ? t.favIconUrl : undefined,
    wakeAt,
  }));
  await updateData((d) => ({ ...d, snoozedTabs: byTime([...d.snoozedTabs, ...saved]) }));
  // Keep the window open when nothing else is left in it.
  if ((await browser.tabs.query({ windowId })).length === allowed.length) await browser.tabs.create({ windowId });
  await browser.tabs.remove(allowed.map((t) => t.id!));
  return allowed.length;
}

export function rescheduleTab(data: KansoData, id: string, wakeAt: number): KansoData {
  return { ...data, snoozedTabs: byTime(data.snoozedTabs.map((t) => (t.id === id ? { ...t, wakeAt } : t))) };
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
