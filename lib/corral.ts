import { isSavable } from './domains';
import { updateData } from './storage';
import type { KansoData, SavedTab } from './types';

const MAX_CORRAL = 500;

/**
 * Move tabs that haven't been used for `settings.autoArchiveHours` into the Corral and close them.
 * Never touches pinned, audible or active tabs, and never closes the last tab of a window.
 */
export async function archiveIdleTabs(data: KansoData, now = Date.now()): Promise<number> {
  const hours = data.settings.autoArchiveHours;
  if (!hours) return 0;
  const cutoff = now - hours * 3_600_000;
  // A private tab would be written to disk, so those stay open.
  const tabs = (await browser.tabs.query({})).filter((t) => !t.incognito);
  const perWindow = new Map<number, number>();
  for (const t of tabs) perWindow.set(t.windowId, (perWindow.get(t.windowId) ?? 0) + 1);

  const idle = tabs.filter(
    (t) => !t.active && !t.pinned && !t.audible && isSavable(t.url) && (t.lastAccessed ?? now) < cutoff,
  );
  const closing: number[] = [];
  const archived: SavedTab[] = [];
  for (const t of idle) {
    const left = perWindow.get(t.windowId) ?? 0;
    if (left <= 1) continue;
    perWindow.set(t.windowId, left - 1);
    closing.push(t.id!);
    archived.push({
      title: t.title || t.url!,
      url: t.url!,
      favIconUrl: t.favIconUrl?.startsWith('http') ? t.favIconUrl : undefined,
      archivedAt: now,
    });
  }
  if (!archived.length) return 0;
  await updateData((d) => ({ ...d, corralTabs: [...archived, ...d.corralTabs].slice(0, MAX_CORRAL) }));
  await browser.tabs.remove(closing);
  return archived.length;
}
