import { newId } from './id';
import { startFocus } from './focus';
import { hostOf } from './domains';
import { loadData, updateData } from './storage';
import type { KansoData, Routine, Session } from './types';

export const newRoutine = (): Routine => ({ id: newId(), name: '', urls: [] });

/** Turn "github.com/me" into a full web address. Null if it isn't one. */
export function normalizeUrl(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(s) ? s : `https://${s}`);
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.hostname.includes('.') || url.hostname === 'localhost' ? url.href : null;
  } catch {
    return null;
  }
}

/** The saved session a routine opens: the one the user picked, or the workspace's newest. */
export function routineSession(data: Pick<KansoData, 'workspaces'>, routine: Routine): Session | undefined {
  const sessions = data.workspaces.find((w) => w.id === routine.workspaceId)?.sessions ?? [];
  if (routine.sessionId) return sessions.find((s) => s.id === routine.sessionId);
  return [...sessions].sort((a, b) => b.createdAt - a.createdAt)[0];
}

/**
 * An open tab that already shows `url`. A plain site address also counts as open when the site has moved it on,
 * as mail.google.com does to its inbox.
 */
function findOpen(tabs: Browser.tabs.Tab[], url: string): Browser.tabs.Tab | undefined {
  const at = (t: Browser.tabs.Tab) => t.url || t.pendingUrl || '';
  const { pathname, search, hash } = new URL(url);
  const plain = pathname === '/' && !search && !hash;
  return tabs.find((t) => at(t) === url) ?? (plain ? tabs.find((t) => /^https?:/.test(at(t)) && hostOf(at(t)) === hostOf(url)) : undefined);
}

/** Open the routine's pages, make its workspace the default and start its timer. Returns how many tabs were opened. */
export async function runRoutine(id: string, windowId?: number): Promise<number> {
  const data = await loadData();
  const routine = data.routines.find((r) => r.id === id);
  if (!routine) throw new Error('That routine no longer exists.');

  const session = routineSession(data, routine);
  const urls = [...new Set([...routine.urls, ...(session?.tabs.map((t) => t.url) ?? [])])].filter((u) => URL.canParse(u));

  const tabs = (await browser.tabs.query({ windowType: 'normal' })).filter((t) => !t.incognito);
  const windows = (await browser.windows.getAll({ windowTypes: ['normal'] })).filter((w) => !w.incognito);
  let target = (windows.find((w) => w.id === windowId) ?? windows.find((w) => w.focused) ?? windows[0])?.id;

  let opened = 0;
  let first: Browser.tabs.Tab | undefined;
  for (const url of urls) {
    let tab = findOpen(tabs, url);
    if (!tab) {
      if (target === undefined) {
        const win = await browser.windows.create({ url }).catch(() => undefined);
        target = win?.id;
        tab = win?.tabs?.[0];
      } else {
        // One address the browser refuses, such as a local file, shouldn't stop the rest.
        tab = await browser.tabs.create({ windowId: target, url, active: false }).catch(() => undefined);
      }
      if (!tab) continue;
      opened += 1;
    }
    first ??= tab;
  }

  await updateData((d) => {
    const { focus, workspaceId } = routine;
    const next =
      focus && !d.focusState.isActive ? startFocus(d, 'work', focus.goal.trim() ? { text: focus.goal.trim() } : null, focus.minutes) : d;
    return workspaceId ? { ...next, settings: { ...next.settings, defaultWorkspaceId: workspaceId } } : next;
  });

  // Last, because the popup closes when another tab or window comes to the front.
  if (first?.id !== undefined) {
    await browser.tabs.update(first.id, { active: true }).catch(() => undefined);
    await browser.windows.update(first.windowId, { focused: true }).catch(() => undefined);
  }
  return opened;
}
