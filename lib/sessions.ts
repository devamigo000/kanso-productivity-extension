import { addSession, findSession } from './data';
import { newId } from './id';
import { updateData, loadData } from './storage';
import type { SavedTab } from './types';

const SAVABLE = /^(https?|file|ftp):/;

function defaultTitle(): string {
  return new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Save every normal tab in a window as a session, then close those tabs. Pinned tabs are left alone. */
export async function collapseWindow(windowId: number, workspaceId: string, title?: string): Promise<number> {
  const all = await browser.tabs.query({ windowId });
  const toSave = all.filter((t) => !t.pinned && t.url && SAVABLE.test(t.url));
  if (!toSave.length) throw new Error('No tabs to save in this window.');

  const tabs: SavedTab[] = toSave.map((t) => ({
    title: t.title || t.url!,
    url: t.url!,
    favIconUrl: t.favIconUrl?.startsWith('http') ? t.favIconUrl : undefined,
  }));

  await updateData((d) =>
    addSession(d, workspaceId, { id: newId(), title: title?.trim() || defaultTitle(), createdAt: Date.now(), tabs }),
  );

  // Keep the window open: if every tab is going away, open a fresh one first.
  const closing = new Set(toSave.map((t) => t.id!));
  if (all.every((t) => closing.has(t.id!))) {
    await browser.tabs.create({ windowId, active: true });
  }
  await browser.tabs.remove([...closing]);
  return tabs.length;
}

export async function restoreSession(sessionId: string, target: 'current' | 'new', windowId?: number): Promise<number> {
  const found = findSession(await loadData(), sessionId);
  if (!found) throw new Error('That session no longer exists.');
  const urls = found.session.tabs.map((t) => t.url);
  if (!urls.length) return 0;

  if (target === 'new') {
    await browser.windows.create({ url: urls, focused: true });
  } else {
    for (const [i, url] of urls.entries()) {
      await browser.tabs.create({ windowId, url, active: i === 0 });
    }
  }
  return urls.length;
}
