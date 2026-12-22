import { loadUser, lockedData, onUserChanged, refreshSession, signIn, signOut } from '@/lib/auth';
import { loadData, onDataChanged, saveData, updateData } from '@/lib/storage';
import { finishFocus, isBlocking, MODE_LABEL, startFocus, stopFocus } from '@/lib/focus';
import { domainsToBlock, redirectOpenTabs, syncBlockRules } from '@/lib/blocking';
import { collapseWindow, restoreSession } from '@/lib/sessions';
import { addNote, addTask } from '@/lib/data';
import { archiveIdleTabs } from '@/lib/corral';
import { budgetDomainFor, exhaustedDomains, loadUsage, saveUsage, WARN_BEFORE_SECONDS } from '@/lib/usage';
import { syncFeedScript, syncSnippetScript } from '@/lib/feeds';
import { readClipboard, syncNoise } from '@/lib/noise';
import { pullSync, pushSync } from '@/lib/sync';
import type { Message, MessageResult, PaletteAction, PaletteData } from '@/lib/messages';
import type { KansoData } from '@/lib/types';

const END_ALARM = 'focus-end';
const TICK_ALARM = 'kanso-tick';
const CORRAL_ALARM = 'corral';
const TICK_SECONDS = 30;

const BADGE_COLOR = { work: '#0f766e', shortBreak: '#2563eb', longBreak: '#7c3aed' } as const;

/** Stored data as the background features should see it: everything is off while signed out. */
async function activeData(data?: KansoData): Promise<KansoData> {
  data ??= await loadData();
  return (await loadUser()) ? data : lockedData(data);
}

async function updateBadge(data: KansoData) {
  const { isActive, endTime, mode } = data.focusState;
  if (!isActive || !endTime) {
    await browser.action.setBadgeText({ text: '' });
    return;
  }
  const mins = Math.max(0, Math.ceil((endTime - Date.now()) / 60_000));
  await browser.action.setBadgeBackgroundColor({ color: BADGE_COLOR[mode] });
  await browser.action.setBadgeText({ text: `${mins}m` });
}

async function ensureAlarms() {
  if (!(await browser.alarms.get(TICK_ALARM))) await browser.alarms.create(TICK_ALARM, { periodInMinutes: TICK_SECONDS / 60 });
  if (!(await browser.alarms.get(CORRAL_ALARM))) await browser.alarms.create(CORRAL_ALARM, { periodInMinutes: 5 });
}

/** Cached keys of what we last applied, so each sync only does the work that changed. */
const applied = { focus: '', block: '', scripts: '' };
let queue: Promise<void> = Promise.resolve();

/** Run syncs one at a time so rule and script updates never overlap. */
function syncAll(data?: KansoData): Promise<void> {
  queue = queue
    .then(async () => doSync(await activeData(data)))
    .catch((e) => console.error('Kanso sync failed', e));
  return queue;
}

function forceResync() {
  applied.block = '';
  applied.scripts = '';
  return syncAll();
}

/** Bring alarms, badge, blocking rules, content scripts, noise and sync in line with stored data. */
async function doSync(data: KansoData) {
  const { isActive, endTime } = data.focusState;

  if (isActive && endTime && endTime <= Date.now()) {
    // Ended while the browser or worker was asleep. The resulting storage change triggers another sync.
    void completeSession();
    return;
  }

  const focusKey = JSON.stringify([isActive, endTime]);
  if (focusKey !== applied.focus) {
    applied.focus = focusKey;
    if (isActive && endTime) await browser.alarms.create(END_ALARM, { when: endTime });
    else await browser.alarms.clear(END_ALARM);
  }

  const exhausted = exhaustedDomains(await loadUsage(), data.focusConfig.dailyBudgets);
  const domains = domainsToBlock(data, exhausted).sort();
  const blockKey = JSON.stringify(domains);
  if (blockKey !== applied.block) {
    applied.block = blockKey;
    await syncBlockRules(domains);
  }

  // Redirect already-open distracting tabs once per focus session.
  if (isBlocking(data.focusState)) {
    const { redirectedFor } = await browser.storage.session.get('redirectedFor');
    if (redirectedFor !== data.focusState.endTime) {
      await browser.storage.session.set({ redirectedFor: data.focusState.endTime });
      await redirectOpenTabs(data.focusConfig.blocklist);
    }
  }

  const scriptsKey = JSON.stringify([data.focusConfig.feedEradicator, data.settings.snippetsEnabled]);
  if (scriptsKey !== applied.scripts) {
    applied.scripts = scriptsKey;
    await syncFeedScript(data);
    await syncSnippetScript(data);
  }

  await syncNoise(data);
  if (data.settings.syncEnabled) await pushSync(data);
  await updateBadge(data);
}

/** Longest gap credited between two checkpoints, so a sleeping laptop or a missed tick isn't counted. */
const MAX_CREDIT_MS = 90_000;
/** Seconds without keyboard/mouse input before Chrome reports "idle". Playing audio or video still counts. */
const IDLE_SECONDS = 120;

interface UsageCursor {
  domain: string | null;
  since: number;
  audible: boolean;
}

/** The budgeted site the user is looking at right now (active tab of the focused window), if any. */
async function currentBudgetTab(budgets: Record<string, number>): Promise<{ domain: string; audible: boolean } | null> {
  if (!Object.keys(budgets).length) return null;
  const win = await browser.windows.getLastFocused().catch(() => null);
  if (!win?.focused || win.id === undefined) return null;
  const [tab] = await browser.tabs.query({ active: true, windowId: win.id });
  if (!tab?.url) return null;
  let host = '';
  try {
    host = new URL(tab.url).hostname;
  } catch {
    return null;
  }
  const domain = budgetDomainFor(host, budgets);
  return domain ? { domain, audible: !!tab.audible } : null;
}

let tracking: Promise<void> = Promise.resolve();

/**
 * Credit time on budgeted sites. Called on every tick and whenever the active tab, its URL, window focus
 * or idle state changes: the time since the last checkpoint goes to the site that was showing then.
 * Time counts while the user is active, or while the tab is playing sound (watching a video without touching the mouse).
 */
function checkpointUsage(): Promise<void> {
  tracking = tracking.then(doCheckpoint).catch((e) => console.error('Kanso usage tracking failed', e));
  return tracking;
}

async function doCheckpoint() {
  const data = await activeData();
  const budgets = data.focusConfig.dailyBudgets;
  const now = Date.now();
  const { usageCursor } = (await browser.storage.session.get('usageCursor')) as { usageCursor?: UsageCursor };
  const current = await currentBudgetTab(budgets);
  const idle = browser.idle ? (await browser.idle.queryState(IDLE_SECONDS)) !== 'active' : false;
  await browser.storage.session.set({
    usageCursor: { domain: current?.domain ?? null, since: now, audible: !!current?.audible } satisfies UsageCursor,
  });

  const domain = usageCursor?.domain;
  if (!domain || !(domain in budgets)) return;
  if (idle && !usageCursor.audible && !current?.audible) return;
  const elapsed = Math.min(now - usageCursor.since, MAX_CREDIT_MS);
  if (elapsed <= 0) return;

  const usage = await loadUsage();
  const limit = (budgets[domain] ?? 0) * 60;
  const before = usage.seconds[domain] ?? 0;
  if (before >= limit) return;
  const after = Math.min(limit, before + elapsed / 1000);
  usage.seconds[domain] = after;

  if (after >= limit - WARN_BEFORE_SECONDS && !usage.warned.includes(domain)) {
    usage.warned.push(domain);
    await browser.notifications.create(`budget-${domain}`, {
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: `${Math.max(1, Math.round((limit - after) / 60))} minutes left on ${domain}`,
      message: `You've nearly used today's ${budgets[domain]}-minute limit.`,
    });
  }
  await saveUsage(usage);

  if (after >= limit) {
    await syncAll(data);
    await redirectOpenTabs([domain]);
  }
}

let completing: Promise<void> | null = null;

/** Finish the running session once, even if the alarm and a sync both notice it ended. */
function completeSession(): Promise<void> {
  completing ??= doComplete().finally(() => (completing = null));
  return completing;
}

async function doComplete() {
  const before = await loadData();
  if (!before.focusState.isActive) return;
  const finished = before.focusState.mode;
  const after = await updateData(finishFocus);
  await browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title: finished === 'work' ? 'Focus session complete' : 'Break is over',
    message: `Next up: ${MODE_LABEL[after.focusState.mode]}. Open Kanso to start it.`,
  });
  // The storage change listener runs syncAll with the new state.
}

function setupContextMenus() {
  browser.contextMenus.removeAll(() => {
    browser.contextMenus.create({ id: 'save-selection', title: 'Save highlight to Kanso', contexts: ['selection'] });
    browser.contextMenus.create({ id: 'task-selection', title: 'Add as Kanso task', contexts: ['selection'] });
    browser.contextMenus.create({ id: 'save-link', title: 'Save link to Kanso', contexts: ['link'] });
    browser.contextMenus.create({ id: 'save-page', title: 'Save page to Kanso', contexts: ['page'] });
  });
}

async function flashBadge() {
  await browser.action.setBadgeBackgroundColor({ color: '#16a34a' });
  await browser.action.setBadgeText({ text: '✓' });
  setTimeout(async () => updateBadge(await activeData()), 1500);
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    // Write defaults on first install and fill in any new fields after an update.
    await saveData(await loadData());
    setupContextMenus();
    await ensureAlarms();
    // Kanso needs an account, so start new users on the sign-in screen.
    if (reason === 'install' && !(await loadUser())) await openDashboard();
    // Pick up account fields this version added, such as the profile picture.
    if (reason === 'update') await refreshSession();
  });

  browser.runtime.onStartup.addListener(async () => {
    await ensureAlarms();
    await refreshSession();
    await pullIfSignedIn();
    await syncAll();
  });

  onDataChanged((data) => void syncAll(data));
  onUserChanged((user) => void (user ? pullSync() : Promise.resolve()).finally(() => syncAll()));

  browser.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync') void pullIfSignedIn();
  });

  // Usage tracking checkpoints: whenever what the user is looking at may have changed.
  browser.tabs.onActivated.addListener(() => void checkpointUsage());
  browser.tabs.onUpdated.addListener((_id, info, tab) => {
    if ((info.url || info.audible !== undefined) && tab.active) void checkpointUsage();
  });
  browser.windows.onFocusChanged.addListener(() => void checkpointUsage());
  browser.idle?.setDetectionInterval(IDLE_SECONDS);
  browser.idle?.onStateChanged.addListener(() => void checkpointUsage());

  browser.permissions.onAdded.addListener(() => void forceResync());
  browser.permissions.onRemoved.addListener(() => void forceResync());

  browser.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === END_ALARM) await completeSession();
    if (alarm.name === TICK_ALARM) {
      await checkpointUsage();
      await syncAll();
    }
    if (alarm.name === CORRAL_ALARM) await archiveIdleTabs(await activeData());
  });

  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!(await loadUser())) return openDashboard();
    const pageUrl = tab?.url ?? info.pageUrl;
    const pageTitle = tab?.title ?? pageUrl ?? '';
    if (info.menuItemId === 'save-selection' && info.selectionText) {
      await updateData((d) => addNote(d, { content: '', highlightText: info.selectionText!, sourceUrl: pageUrl }));
    } else if (info.menuItemId === 'task-selection' && info.selectionText) {
      await updateData((d) => addTask(d, info.selectionText!.trim(), pageUrl));
    } else if (info.menuItemId === 'save-link' && info.linkUrl) {
      await updateData((d) => addNote(d, { content: info.linkUrl!, sourceUrl: info.linkUrl }));
    } else if (info.menuItemId === 'save-page' && pageUrl) {
      await updateData((d) => addNote(d, { content: pageTitle, sourceUrl: pageUrl }));
    } else {
      return;
    }
    await flashBadge();
  });

  browser.runtime.onMessage.addListener((msg: Message & { target?: string }, sender, sendResponse) => {
    if (msg?.target === 'offscreen') return; // meant for the offscreen document
    handle(msg, sender).then(sendResponse);
    return true;
  });

  browser.commands.onCommand.addListener(async (command, tab) => {
    if (command === 'open-palette') await openPalette(tab);
  });

  // The service worker may have been restarted: make sure state is applied.
  void ensureAlarms();
  void syncAll();
});

/** While signed out, the dashboard shows the sign-in screen. */
async function openDashboard(windowId?: number) {
  await browser.tabs.create({ url: browser.runtime.getURL('/dashboard.html'), windowId });
}

async function pullIfSignedIn() {
  if (await loadUser()) await pullSync();
}

async function openPalette(tab?: Browser.tabs.Tab) {
  if (!(await loadUser())) return openDashboard();
  tab ??= (await browser.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (tab?.id !== undefined) {
    try {
      await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ['/palette.js'] });
      return;
    } catch {
      // Chrome blocks scripts on chrome:// pages, the Web Store, etc. Fall back to a small window.
    }
  }
  const current = tab?.windowId !== undefined ? await browser.windows.get(tab.windowId) : undefined;
  const width = 620;
  const height = 520;
  await browser.windows.create({
    url: browser.runtime.getURL(`/palette-window.html?windowId=${tab?.windowId ?? ''}`),
    type: 'popup',
    width,
    height,
    left: current?.left !== undefined && current.width ? Math.round(current.left + (current.width - width) / 2) : undefined,
    top: current?.top !== undefined ? current.top + 80 : undefined,
    focused: true,
  });
}

async function paletteData(): Promise<PaletteData> {
  const [data, tabs] = await Promise.all([loadData(), browser.tabs.query({})]);
  const self = browser.runtime.getURL('/');
  return {
    tabs: tabs
      .filter((t) => t.id !== undefined && !t.url?.startsWith(self))
      .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
      .map((t) => ({
        id: t.id!,
        windowId: t.windowId,
        title: t.title ?? '',
        url: t.url ?? '',
        favIconUrl: t.favIconUrl?.startsWith('http') ? t.favIconUrl : undefined,
      })),
    sessions: data.workspaces.flatMap((w) =>
      w.sessions.map((s) => ({ id: s.id, title: s.title, count: s.tabs.length, workspace: w.name, color: w.color })),
    ),
    focusActive: data.focusState.isActive,
  };
}

async function runPalette(action: PaletteAction, windowId: number | undefined, sourceUrl?: string): Promise<MessageResult> {
  switch (action.kind) {
    case 'switch-tab':
      await browser.tabs.update(action.tabId, { active: true });
      await browser.windows.update(action.windowId, { focused: true });
      return { ok: true };
    case 'restore-session':
      return { ok: true, count: await restoreSession(action.sessionId, 'current', windowId) };
    case 'collapse': {
      if (windowId === undefined) return { ok: false, error: 'No window' };
      const data = await loadData();
      return { ok: true, count: await collapseWindow(windowId, data.workspaces[0]!.id) };
    }
    case 'focus-start':
      await updateData((d) => startFocus(d, d.focusState.isActive ? d.focusState.mode : 'work'));
      return { ok: true };
    case 'focus-stop':
      await updateData(stopFocus);
      return { ok: true };
    case 'settings':
      await browser.runtime.openOptionsPage();
      return { ok: true };
    case 'dashboard':
      await openDashboard(windowId);
      return { ok: true };
    case 'add-task':
      await updateData((d) => addTask(d, action.text, sourceUrl));
      await flashBadge();
      return { ok: true };
    case 'add-note':
      await updateData((d) => addNote(d, { content: action.text, sourceUrl }));
      await flashBadge();
      return { ok: true };
  }
}

async function handle(msg: Message, sender: Browser.runtime.MessageSender): Promise<MessageResult | PaletteData | string> {
  try {
    if (msg.type === 'sign-in') {
      await signIn();
      return { ok: true };
    }
    if (msg.type === 'sign-out') {
      await signOut();
      return { ok: true };
    }
    if (!(await loadUser())) return { ok: false, error: 'Sign in to use Kanso.' };
    if (msg.type === 'palette-data') return await paletteData();
    if (msg.type === 'read-clipboard') return (await readClipboard()) as unknown as MessageResult;
    if (msg.type === 'palette-run') {
      // From an in-page palette the sender tab is the page; from the fallback window we get windowId explicitly.
      const fromPage = sender.tab && !sender.url?.startsWith(browser.runtime.getURL('/'));
      const windowId = msg.windowId ?? (fromPage ? sender.tab!.windowId : undefined);
      return await runPalette(msg.action, windowId, fromPage ? sender.tab!.url : undefined);
    }
    if (msg.type === 'collapse-window') {
      return { ok: true, count: await collapseWindow(msg.windowId, msg.workspaceId, msg.title) };
    }
    if (msg.type === 'restore-session') {
      return { ok: true, count: await restoreSession(msg.sessionId, msg.target, msg.windowId) };
    }
    return { ok: false, error: 'Unknown message' };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
