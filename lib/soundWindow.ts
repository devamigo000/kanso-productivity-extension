/**
 * The small window a page such as a YouTube video plays in during focus sessions. The page stays in view and in charge of
 * its own player: YouTube doesn't work inside extension pages, and doesn't allow playing its videos hidden.
 */
interface SoundWindow {
  url: string;
  windowId: number;
  tabId: number;
}

const KEY = 'soundWindow';
const RULE_ID = 1;
const SIZE = { width: 500, height: 420 };

async function current(): Promise<SoundWindow | undefined> {
  return (await browser.storage.session.get(KEY))[KEY] as SoundWindow | undefined;
}

/** The tab that plays the focus sound. Blocking leaves it alone, since the user chose it for focusing. */
export async function soundTabId(): Promise<number | undefined> {
  return (await current())?.tabId;
}

/** Open the window for `url`, or close it for null. If the user closed it, it stays closed until the next session. */
export async function syncSoundWindow(url: string | null): Promise<void> {
  const open = await current();
  if ((open?.url ?? null) === url) return;
  if (open) {
    await browser.storage.session.remove(KEY);
    await browser.declarativeNetRequest.updateSessionRules({ removeRuleIds: [RULE_ID] });
    await browser.windows.remove(open.windowId).catch(() => {});
  }
  if (!url) return;
  const main = await browser.windows.getLastFocused().catch(() => null);
  // In the bottom right corner of the window in use.
  const place =
    main?.left !== undefined && main.top !== undefined && main.width && main.height
      ? { left: Math.max(0, main.left + main.width - SIZE.width - 24), top: Math.max(0, main.top + main.height - SIZE.height - 24) }
      : {};
  const create = (at: object) => browser.windows.create({ url: 'about:blank', type: 'popup', focused: true, ...SIZE, ...at });
  // The browser refuses a place that is mostly off the screen.
  const win = await create(place).catch(() => create({}));
  const tabId = win?.tabs?.[0]?.id ?? (await browser.tabs.query({ windowId: win?.id }))[0]?.id;
  if (win?.id === undefined || tabId === undefined) return;
  await browser.storage.session.set({ [KEY]: { url, windowId: win.id, tabId } satisfies SoundWindow });
  // The site may be on the user's block list. Only this tab may open it.
  await browser.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [RULE_ID],
    addRules: [{ id: RULE_ID, priority: 3, action: { type: 'allow' }, condition: { tabIds: [tabId], resourceTypes: ['main_frame'] } }],
  });
  await browser.tabs.update(tabId, { url });
}
