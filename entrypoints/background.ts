import { loadUser, lockedData, onUserChanged, refreshSession, SIGN_IN_CANCELLED, signIn, signOut } from '@/lib/auth';
import { loadData, onDataChanged, saveData, updateData } from '@/lib/storage';
import { finishFocus, isBlocking, MODE_LABEL, modeMinutes, startFocus, stopFocus, todayKey } from '@/lib/focus';
import { activeBlocks, domainsToBlock, redirectOpenTabs, syncBlockRules } from '@/lib/blocking';
import { collapseWindow, restoreSession } from '@/lib/sessions';
import { addNote, addTask, addThought, defaultWorkspace, deleteNote, setReminder, updateNote } from '@/lib/data';
import { hostOf, isSavable } from '@/lib/domains';
import { recordToday } from '@/lib/history';
import { grantPass, loadPasses, pausedDomain } from '@/lib/pause';
import { closeDuplicates, duplicateTabs, selectedTabs, snoozeTabs, wakeTabs } from '@/lib/tabs';
import { canPin, canShowNotes, loadNotesHidden, notesFor, notesState, onNotesHidden, setNotesHidden } from '@/lib/notes';
import { releaseNoteAccess } from '@/lib/access';
import { allowPalette, endPalette, isOwnPage, mayAsk, noteForSender, paletteAllowed } from '@/lib/trust';
import { cleanPosition, cleanVideos } from '@/lib/sanitize';
import { noteColor } from '@/lib/noteColors';
import { onYoutube, timeLinks, timesIn, videoAt, videoKey, youtubeId } from '@/lib/noteVideos';
import { pageVideo, parseVideoTime, type PageVideo } from '@/lib/video';
import { needsClipboard } from '@/lib/snippets';
import { tickItem } from '@/lib/checklist';
import { runRoutine } from '@/lib/routines';
import { boxEnd, formatMinute, markAnnounced, minuteOfDay, nowAndNext, remindAgain, startBox, todaysBoxes } from '@/lib/plan';
import { reminderDue } from '@/lib/shutdown';
import { runningSchedules, scheduleName } from '@/lib/schedule';
import { formatWhen, WHEN_KEYS, WHEN_LABEL, whenTime, type WhenKey } from '@/lib/when';
import { archiveIdleTabs } from '@/lib/corral';
import { budgetDomainFor, exhaustedDomains, loadUsage, saveUsage, WARN_BEFORE_SECONDS } from '@/lib/usage';
import { syncFeedScript, syncSnippetScript } from '@/lib/feeds';
import { readClipboard, syncSound } from '@/lib/noise';
import { pullSync, pushSync } from '@/lib/sync';
import {
  NOTES_CHANGED,
  SETTINGS_CHANGED,
  type FeedsHere,
  type Message,
  type MessageResult,
  type NotesHere,
  type PaletteAction,
  type PaletteData,
  type SnippetsHere,
} from '@/lib/messages';
import { isPlace, OPEN_KEY, type Place } from '@/lib/places';
import { linkToText } from '@/lib/textLink';
import type { KansoData, Note } from '@/lib/types';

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
    // A planned task is waiting to be started, for when its notification was missed.
    const { current } = nowAndNext(todaysBoxes(data), minuteOfDay());
    const waiting = current?.taskId && current.announced && !current.started && data.settings.planStart !== 'off';
    if (waiting) await browser.action.setBadgeBackgroundColor({ color: BADGE_COLOR.work });
    await browser.action.setBadgeText({ text: waiting ? 'Go' : '' });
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
const applied = { focus: '', block: '', scripts: '', settings: '', notes: '' };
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
  applied.notes = '';
  return syncAll();
}

/** Bring alarms, badge, blocking rules, content scripts, sound and sync in line with stored data. */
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
  const passes = await loadPasses();
  const paused = data.focusConfig.pauseSites.filter((d) => !(d in passes)).sort();
  const blockKey = JSON.stringify([domains, paused]);
  if (blockKey !== applied.block) {
    applied.block = blockKey;
    await syncBlockRules(domains, paused);
  }

  // Redirect already-open distracting tabs once per focus session or scheduled block.
  const blocks = activeBlocks(data);
  if (blocks) {
    const { redirectedFor } = await browser.storage.session.get('redirectedFor');
    if (redirectedFor !== blocks.reason) {
      await browser.storage.session.set({ redirectedFor: blocks.reason });
      await redirectOpenTabs(blocks.domains);
    }
  }
  await announceSchedules(data);

  const scriptsKey = JSON.stringify([data.focusConfig.feedEradicator, data.settings.snippetsEnabled]);
  if (scriptsKey !== applied.scripts) {
    applied.scripts = scriptsKey;
    await syncFeedScript(data);
    await syncSnippetScript(data);
  }

  // The scripts on open pages can't read storage, so tell them to ask again.
  const { feedEradicator, feedParts } = data.focusConfig;
  const settingsKey = JSON.stringify([feedEradicator, feedParts, data.settings.snippetsEnabled, data.snippets]);
  if (settingsKey !== applied.settings) {
    applied.settings = settingsKey;
    for (const { id } of await browser.tabs.query({})) {
      // Most pages have no script of Kanso's to answer.
      if (id !== undefined) void browser.tabs.sendMessage(id, { type: SETTINGS_CHANGED }).catch(() => {});
    }
  }

  const notesKey = notesState(data, await loadNotesHidden());
  if (notesKey !== applied.notes) {
    applied.notes = notesKey;
    for (const tab of await browser.tabs.query({})) await showNotes(tab, data);
  }

  await syncSound(data);
  if (data.settings.syncEnabled) await pushSync(data);
  await clearOldPlanNotices(data);
  await updateBadge(data);
}

/** Tell the user when a schedule starts blocking and when it is over. */
async function announceSchedules(data: KansoData) {
  const { announced = {} } = (await browser.storage.session.get('announced')) as { announced?: Record<string, { name: string; end: number }> };
  const now = Date.now();
  const running = runningSchedules(data.focusConfig, now);
  const next = Object.fromEntries(running.map((r) => [`${r.schedule.id} ${r.day}`, { name: scheduleName(r.schedule), end: r.end }]));
  if (JSON.stringify(next) === JSON.stringify(announced)) return;
  await browser.storage.session.set({ announced: next });

  const notify = (title: string, message: string) =>
    browser.notifications.create({ type: 'basic', iconUrl: browser.runtime.getURL('/icon/128.png'), title, message });
  for (const { schedule, day, sites, end } of running) {
    if (`${schedule.id} ${day}` in announced) continue;
    await notify(`${scheduleName(schedule)} has started`, `${sites.length} ${sites.length === 1 ? 'site is' : 'sites are'} blocked until ${formatWhen(end)}.`);
  }
  // One that was skipped, turned off or deleted before its end needs no notice.
  for (const [key, { name, end }] of Object.entries(announced)) {
    if (!(key in next) && end <= now) await notify(`${name} is over`, 'Your blocked sites are open again, unless a focus session or time limit is blocking them.');
  }
}

/** Show a page's sticky notes on it. Without access to the site, the toolbar icon shows how many there are. */
async function showNotes(tab: Browser.tabs.Tab, data: KansoData) {
  if (tab.id === undefined || tab.discarded) return;
  const notes = tab.incognito || (await loadNotesHidden()) ? [] : notesFor(data.notes, tab.url, data.focusState);
  const allowed = notes.length > 0 && (await canShowNotes(tab.url!));
  try {
    if (allowed) await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ['/sticky.js'] });
    // Takes the card away if this page had one.
    else if (canPin(tab.url)) await browser.tabs.sendMessage(tab.id, { type: NOTES_CHANGED });
  } catch {
    // No card on this page, or the browser doesn't let extensions touch it.
  }
  // The timer has the badge while it runs. null goes back to the badge all tabs share.
  const text = notes.length && !allowed && !data.focusState.isActive ? String(notes.length) : null;
  // The types leave out null, which both browsers document.
  await browser.action.setBadgeText({ tabId: tab.id, text } as Browser.action.BadgeTextDetails).catch(() => {});
  if (text) await browser.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#ca8a04' }).catch(() => {});
}

/** Checkpoints are at most a tick apart. A longer gap means the computer slept, so only one tick of it counts. */
const MAX_GAP_MS = 90_000;
/** Seconds without keyboard/mouse input before Chrome reports "idle". Playing audio or video still counts. */
const IDLE_SECONDS = 120;

interface UsageCursor {
  /** The time-limited site, if the page is on one. */
  domain: string | null;
  /** The site for the weekly report, if tracking is on. */
  site: string | null;
  since: number;
  /** The user was away from the computer, so the time after this checkpoint doesn't count. */
  away: boolean;
}

/** The site the user is looking at right now (active tab of the focused window), if it is one Kanso counts time for. */
async function currentSite({ focusConfig, settings }: KansoData): Promise<{ domain: string | null; site: string | null; audible: boolean } | null> {
  const budgets = focusConfig.dailyBudgets;
  if (!Object.keys(budgets).length && !settings.trackSites) return null;
  const win = await browser.windows.getLastFocused().catch(() => null);
  if (!win?.focused || win.id === undefined) return null;
  const [tab] = await browser.tabs.query({ active: true, windowId: win.id });
  if (!tab?.url) return null;
  if (!/^https?:/.test(tab.url)) return null;
  const host = hostOf(tab.url);
  const domain = budgetDomainFor(host, budgets);
  // Private windows never go in the report.
  const site = settings.trackSites && !tab.incognito ? host : null;
  return domain || site ? { domain, site, audible: !!tab.audible } : null;
}

let tracking: Promise<void> = Promise.resolve();

/**
 * Credit time on sites with a daily limit, and on every site while the weekly report tracks them. Called on every tick and whenever the active tab, its URL, window focus
 * or idle state changes: the time since the last checkpoint goes to the site that was showing then.
 * Time counts while the user is active, or while the tab is playing sound (watching a video without touching the mouse).
 * It never counts while the screen is locked.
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
  const current = await currentSite(data);
  const state = browser.idle ? await browser.idle.queryState(IDLE_SECONDS) : 'active';
  const away = state === 'locked' || (state === 'idle' && !current?.audible);
  await browser.storage.session.set({
    usageCursor: { domain: current?.domain ?? null, site: current?.site ?? null, away, since: now } satisfies UsageCursor,
  });

  // Go by how the stretch began: coming back to the computer must not count the time away.
  if (!usageCursor || usageCursor.away) return;
  const gap = now - usageCursor.since;
  const elapsed = gap > MAX_GAP_MS ? TICK_SECONDS * 1000 : gap;
  if (elapsed <= 0) return;

  const { domain, site } = usageCursor;
  if (site && data.settings.trackSites) {
    await recordToday((day) => (day.sites[site] = (day.sites[site] ?? 0) + elapsed / 1000));
  }
  if (!domain || !(domain in budgets)) return;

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
  if (finished === 'work') {
    const { startedAt, endTime } = before.focusState;
    const seconds = startedAt && endTime ? (endTime - startedAt) / 1000 : modeMinutes(before.focusConfig, 'work') * 60;
    await recordToday((day) => {
      day.sessions += 1;
      day.focusSeconds += seconds;
    });
  }
  const kept = finished === 'work' ? after.thoughts.length : 0;
  await browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title: finished === 'work' ? 'Focus session complete' : 'Break is over',
    message: `Next up: ${MODE_LABEL[after.focusState.mode]}. Open Kanso to start it.${kept ? ` You kept ${kept} ${kept === 1 ? 'thought' : 'thoughts'} for your break.` : ''}`,
  });
  // The storage change listener runs syncAll with the new state.
}

let waking: Promise<void> = Promise.resolve();

/** Reopen snoozed tabs and show task reminders whose time has come. */
function wakeDue(): Promise<void> {
  waking = waking.then(doWakeDue).catch((e) => console.error('Kanso reminders failed', e));
  return waking;
}

async function doWakeDue() {
  if (!(await loadUser())) return;
  for (const { tab, tabId } of await wakeTabs()) {
    await browser.notifications.create(`snooze:${tabId ?? ''}`, {
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: 'Snoozed tab is back',
      message: tab.title,
    });
  }
  const now = Date.now();
  for (const task of (await loadData()).tasks.filter((t) => t.remindAt && t.remindAt <= now)) {
    await browser.notifications.create(`task:${task.id}`, {
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: task.firstStep ? `First step: ${task.firstStep}` : 'Task reminder',
      message: task.text,
      ...(import.meta.env.FIREFOX || !task.firstStep ? {} : { buttons: [{ title: 'Start focus' }], requireInteraction: true }),
    });
    await updateData((d) => setReminder(d, task.id, undefined));
  }
  for (const note of (await loadData()).notes.filter((n) => n.remindAt && n.remindAt <= now)) {
    await browser.notifications.create(`note:${note.id}`, {
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: hostOf(note.sourceUrl) ? `Note reminder: ${hostOf(note.sourceUrl)}` : 'Note reminder',
      message: (note.content || note.highlightText || '').slice(0, 300),
    });
    // Unfold the note, so it is in view when the user opens the page.
    await updateData((d) => updateNote(d, note.id, { remindAt: undefined, minimized: undefined }));
  }
  await announceBox();
  await remindShutdown();
}

/** At the time the user picked, offer to close the day. A running focus session finishes first. */
async function remindShutdown() {
  const data = await loadData();
  if (!reminderDue(data) || isBlocking(data.focusState)) return;
  await updateData((d) => ({ ...d, shutdown: { ...d.shutdown, reminded: todayKey() } }));
  await browser.notifications.create('shutdown:', {
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title: 'Time to finish your day',
    message: 'Click to see what you finished and pick what tomorrow starts with.',
  });
}

/** Wait this long for a session that is about to end, so back-to-back blocks follow on from each other. */
const ALMOST_OVER_MS = 2 * 60_000;
const REMIND_MINUTES = 5;

/** Tell the user when a block of the day plan starts, or start its timer. One missed while the browser was closed is left alone. */
async function announceBox() {
  const data = await loadData();
  const minute = minuteOfDay();
  const { current } = nowAndNext(todaysBoxes(data), minute);
  if (!current || current.announced || (current.remindAt ?? 0) > minute) return;
  const { planStart } = data.settings;
  const { isActive, endTime, goal } = data.focusState;
  const onIt = isActive && goal?.text === current.text;
  // Only tasks start by themselves: a block like lunch isn't focused work.
  const auto = planStart === 'focus' && !!current.taskId && boxEnd(current) - minute >= REMIND_MINUTES;
  if (isActive && !onIt && planStart !== 'off' && (auto || (endTime ?? 0) - Date.now() < ALMOST_OVER_MS)) return;

  const until = formatMinute(boxEnd(current));
  const iconUrl = browser.runtime.getURL('/icon/128.png');
  if (auto && !onIt) {
    await updateData((d) => startBox(d, current.id));
    await browser.notifications.create(`plan-started:${current.id}`, {
      type: 'basic',
      iconUrl,
      title: `Focus started: ${current.text}`,
      message: `The timer runs until ${until}.`,
      // Strict mode asks for its sentence before a session can stop.
      ...(import.meta.env.FIREFOX || data.focusConfig.strictMode ? {} : { buttons: [{ title: 'Not now' }] }),
    });
    return;
  }
  await updateData((d) => markAnnounced(d, current.id));
  if (planStart === 'off' || onIt) return;
  if (isBlocking(data.focusState)) {
    await browser.notifications.create(`plan-busy:${current.id}`, {
      type: 'basic',
      iconUrl,
      title: `Time for: ${current.text}`,
      message: `Planned until ${until}. Your focus timer is still running.`,
    });
    return;
  }
  await browser.notifications.create(`plan:${current.id}`, {
    type: 'basic',
    iconUrl,
    title: `Time for: ${current.text}`,
    ...(import.meta.env.FIREFOX
      ? { message: `Planned until ${until}. Click to start the timer.` }
      : {
          message: `Planned until ${until}.`,
          buttons: [{ title: 'Start focus' }, { title: `In ${REMIND_MINUTES} minutes` }],
          // Stays on screen until the user answers it or the block is over.
          requireInteraction: true,
        }),
  });
}

/** Take away a block's notification once the block is started, finished, moved or over. */
async function clearOldPlanNotices(data: KansoData) {
  const { current } = nowAndNext(todaysBoxes(data), minuteOfDay());
  const wanted = current && !current.started ? `plan:${current.id}` : '';
  for (const id of Object.keys(await browser.notifications.getAll())) {
    if (id.startsWith('plan:') && id !== wanted) await browser.notifications.clear(id);
  }
}

async function onNotificationButton(id: string, button: number) {
  const [kind, value = ''] = id.split(':');
  if (!(await loadUser())) return;
  if (kind === 'plan') await updateData((d) => (button === 0 ? startBox(d, value) : remindAgain(d, value, REMIND_MINUTES)));
  else if (kind === 'task') {
    await updateData((d) => {
      const task = d.tasks.find((t) => t.id === value && !t.completed);
      return task && !isBlocking(d.focusState) ? startFocus(d, 'work', { text: task.text, taskId: task.id }) : d;
    });
  } else if (kind === 'plan-started') {
    // Turned down right away, so don't ask where the user left off.
    await updateData((d) => {
      const stopped = isBlocking(d.focusState) && d.focusConfig.strictMode ? d : stopFocus(d);
      return stopped === d ? d : { ...stopped, focusState: { ...stopped.focusState, wrapUp: null } };
    });
  } else return;
  await browser.notifications.clear(id);
}

async function onNotificationClicked(id: string) {
  const [kind, value] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  if (kind === 'task') await openKanso(`item/${value}`);
  else if (kind === 'note') await openNote(value);
  // Firefox has no buttons on notifications, so there a click starts the timer.
  else if (kind === 'plan' && import.meta.env.FIREFOX) await updateData((d) => startBox(d, value));
  else if (kind === 'sign-in') await ((await loadUser()) ? openPopup() : askToSignIn());
  else if (kind === 'shutdown') await openKanso('today/finish');
  else if (kind.startsWith('plan')) await openKanso('today/plan');
  else if (kind === 'snooze' && value) {
    // The tab may have been closed since.
    const tab = await browser.tabs.update(Number(value), { active: true }).catch(() => undefined);
    if (tab) await browser.windows.update(tab.windowId, { focused: true });
  } else return;
  await browser.notifications.clear(id);
}

/** Go to the page a note is about, or to the note itself if it has none. */
async function openNote(id: string) {
  const note = (await loadData()).notes.find((n) => n.id === id);
  if (!note) return;
  if (!canPin(note.sourceUrl)) return openKanso(`item/${id}`);
  const page: Note = { ...note, pin: 'page' };
  const open = (await browser.tabs.query({})).find((t) => !t.incognito && notesFor([page], t.url).length > 0);
  const tab = open?.id !== undefined ? await browser.tabs.update(open.id, { active: true }) : await browser.tabs.create({ url: linkToText(note.sourceUrl, note.highlightText || note.content) });
  if (tab) await browser.windows.update(tab.windowId, { focused: true });
}

/** Times a page's card says it took from a video. They can only be from the site the card is on. */
function takenFrom(taken: unknown, sender: Browser.runtime.MessageSender) {
  const page = sender.tab?.url;
  // YouTube's mobile and music pages play the same videos as its main site.
  return cleanVideos(taken).filter((v) => hostOf(v.url) === hostOf(page) || (canPin(page) && onYoutube(page) && onYoutube(v.url)));
}

/** Read a tab's video, and move it with `seekTo`. null if it has none, or if Kanso has no access to the page. */
async function videoIn(tabId: number, seekTo: number): Promise<PageVideo | null> {
  const [found] = await browser.scripting.executeScript({ target: { tabId }, func: pageVideo, args: [seekTo] }).catch(() => []);
  return (found?.result as PageVideo | null | undefined) ?? null;
}

/** Show a video at a moment: in the tab it is already open in, or in a new one. The other tabs' videos stay where they are. */
async function openVideo(url: string, seconds: number, from: Browser.tabs.Tab | undefined) {
  const key = videoKey(url);
  const same = (await browser.tabs.query({})).filter((t) => t.incognito === !!from?.incognito && canPin(t.url) && videoKey(t.url) === key);
  const open = same.find((t) => t.id === from?.id) ?? same.find((t) => t.windowId === from?.windowId) ?? same[0];
  const address = videoAt(url, seconds);
  if (open?.id !== undefined) {
    await browser.tabs.update(open.id, { active: true });
    await browser.windows.update(open.windowId, { focused: true });
    const video = open.discarded ? null : await videoIn(open.id, seconds);
    if (video && !video.ad) return;
    // Loading the address again works during an advert too, and without access to the site.
    if (youtubeId(url)) return void (await browser.tabs.update(open.id, { url: address }));
  }
  const tab = open ?? (await browser.tabs.create({ url: address, windowId: from?.windowId, index: from && from.index + 1 }));
  if (youtubeId(url) || tab.id === undefined) return;
  // Other sites have no address for a moment, so wait for the video to load.
  for (let i = 0; i < 40; i++) {
    await new Promise((done) => setTimeout(done, 500));
    if (await videoIn(tab.id, seconds)) return;
  }
}

function setupContextMenus() {
  browser.contextMenus.removeAll(() => {
    browser.contextMenus.create({ id: 'save-selection', title: 'Save highlight to Kanso', contexts: ['selection'] });
    browser.contextMenus.create({ id: 'task-selection', title: 'Add as Kanso task', contexts: ['selection'] });
    browser.contextMenus.create({ id: 'save-link', title: 'Save link to Kanso', contexts: ['link'] });
    browser.contextMenus.create({ id: 'save-page', title: 'Save page to Kanso', contexts: ['page'] });
    browser.contextMenus.create({ id: 'sticky-note', title: 'Add sticky note to this page', contexts: ['page', 'selection'] });
    browser.contextMenus.create({ id: 'snooze', title: 'Snooze tab', contexts: ['page'] });
    for (const key of WHEN_KEYS) {
      browser.contextMenus.create({ id: `snooze-${key}`, parentId: 'snooze', title: WHEN_LABEL[key], contexts: ['page'] });
    }
    browser.contextMenus.create({ id: 'snooze-custom', parentId: 'snooze', title: 'Pick a date and time…', contexts: ['page'] });
  });
}

async function flashBadge() {
  await browser.action.setBadgeBackgroundColor({ color: '#16a34a' });
  await browser.action.setBadgeText({ text: '✓' });
  setTimeout(async () => updateBadge(await activeData()), 1500);
}

/**
 * Browsers let content scripts read an extension's storage, and with it the sign-in and all notes, unless told not to.
 * Kanso's own never do: they ask this worker. Firefox may not have this setting.
 */
async function lockStorage() {
  for (const area of [browser.storage.local, browser.storage.sync]) {
    await area.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' }).catch((e: unknown) => console.error('Kanso could not lock its storage', e));
  }
}

export default defineBackground(() => {
  void lockStorage();

  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    // Write defaults on first install and fill in any new fields after an update.
    await saveData(await loadData());
    setupContextMenus();
    await ensureAlarms();
    if (reason === 'install' && !(await loadUser())) await welcome();
    // Pick up account fields this version added, such as the profile picture.
    if (reason === 'update') await refreshSession();
  });

  browser.runtime.onStartup.addListener(async () => {
    await ensureAlarms();
    await refreshSession();
    await pullIfSignedIn();
    await syncAll();
    await wakeDue();
  });

  // Turning the extension off and on again fires neither event above, and the browser may have dropped the alarms.
  void ensureAlarms();

  onDataChanged((data) => void syncAll(data));
  onNotesHidden(() => void syncAll());
  onUserChanged((user) => void (user ? pullSync() : Promise.resolve()).finally(() => syncAll()));

  browser.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync') void pullIfSignedIn();
  });

  // Usage tracking checkpoints: whenever what the user is looking at may have changed.
  browser.tabs.onActivated.addListener(() => void checkpointUsage());
  browser.tabs.onUpdated.addListener((_id, info, tab) => {
    if ((info.url || info.audible !== undefined) && tab.active) void checkpointUsage();
  });
  browser.tabs.onUpdated.addListener(async (_id, info, tab) => {
    // A new address without a load is an app changing its page.
    if (info.status === 'complete' || info.url) await showNotes(tab, await activeData());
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
      await wakeDue();
    }
    if (alarm.name === CORRAL_ALARM) await archiveIdleTabs(await activeData());
  });

  browser.notifications.onClicked.addListener((id) => void onNotificationClicked(id));
  if (!import.meta.env.FIREFOX) browser.notifications.onButtonClicked.addListener((id, button) => void onNotificationButton(id, button));

  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!(await loadUser())) return askToSignIn();
    const pageUrl = tab?.url ?? info.pageUrl;
    const pageTitle = tab?.title ?? pageUrl ?? '';
    if (info.menuItemId === 'save-selection' && info.selectionText) {
      await updateData((d) => addNote(d, { content: '', highlightText: info.selectionText!, sourceUrl: pageUrl }));
    } else if (info.menuItemId === 'task-selection' && info.selectionText) {
      await updateData((d) => addTask(d, info.selectionText!.trim(), pageUrl));
    } else if (info.menuItemId === 'save-link' && info.linkUrl) {
      await updateData((d) => addNote(d, { content: info.linkUrl!, sourceUrl: isSavable(info.linkUrl) ? info.linkUrl : undefined }));
    } else if (info.menuItemId === 'save-page' && pageUrl) {
      await updateData((d) => addNote(d, { content: pageTitle, sourceUrl: pageUrl }));
    } else if (info.menuItemId === 'sticky-note' && tab) {
      return openStickyForm(tab, info.selectionText ?? '');
    } else if (info.menuItemId === 'snooze-custom' && tab) {
      return openQuick(`snooze/${(await selectedTabs(tab)).map((t) => t.id).join(',')}`);
    } else if (String(info.menuItemId).startsWith('snooze-') && tab) {
      const failed = await snoozeTabs(await selectedTabs(tab), whenTime(String(info.menuItemId).slice('snooze-'.length) as WhenKey)).then(() => false, () => true);
      if (failed) return;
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
    if (command === 'write-distraction') await openQuick('thought');
    if (command === 'sticky-note') {
      const page = tab ?? (await browser.tabs.query({ active: true, lastFocusedWindow: true }))[0];
      if (page) await openStickyForm(page, '');
    }
  });

  // The service worker may have been restarted: make sure state is applied.
  void ensureAlarms();
  void syncAll();
});

/** Open the popup under Kanso's icon. False if the browser can't: older ones, or with no window in front. */
async function openPopup(): Promise<boolean> {
  try {
    await browser.action.openPopup();
    return true;
  } catch {
    return false;
  }
}

/** While signed out, Kanso shows its sign-in button wherever it opens. */
async function askToSignIn() {
  if (!(await openPopup())) await openWindow();
}

/** Kanso needs an account, so show new users the sign-in button, or tell them where it is. */
async function welcome() {
  if (!(await openPopup())) await notifySignIn('Kanso is installed', "Click Kanso's icon in the toolbar to sign in.");
}

function notifySignIn(title: string, message: string) {
  return browser.notifications.create('sign-in:', { type: 'basic', iconUrl: browser.runtime.getURL('/icon/128.png'), title, message });
}

/** Google's window closes the popup, so after signing in from there bring it back, or say how it went. */
async function signInFromPopup() {
  let failed = '';
  try {
    await signIn();
  } catch (e) {
    failed = e instanceof Error ? e.message : String(e);
  }
  if (!(await popupIsOpen())) {
    // The browser window needs a moment to come back to the front.
    let opened = false;
    for (let i = 0; i < 4 && !opened && !failed; i++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      opened = await openPopup();
    }
    if (failed && failed !== SIGN_IN_CANCELLED) await notifySignIn("Sign-in didn't finish", failed);
    else if (!failed && !opened) await notifySignIn("You're signed in", "Click Kanso's icon in the toolbar to start.");
  }
  if (failed) throw new Error(failed);
}

async function popupIsOpen(): Promise<boolean> {
  return (await browser.runtime.getContexts({ contextTypes: ['POPUP' as Browser.runtime.ContextType] })).length > 0;
}

/** Kanso in a window of its own, for when the browser can't open the popup. */
async function openWindow(place: Place | '' = '') {
  await browser.windows.create({ url: browser.runtime.getURL(`/sidepanel.html${place && `#${place}`}`), type: 'popup', width: 800, height: 660, focused: true });
}

/** Open Kanso at one of its tabs, or at a task or note. */
async function openKanso(place: Place) {
  // The popup reads this when it opens, or right away if it is open.
  await browser.storage.session.set({ [OPEN_KEY]: place });
  if ((await popupIsOpen()) || (await openPopup())) return;
  await browser.storage.session.remove(OPEN_KEY);
  await openWindow(place);
}

/** A small window with one form: a time for snoozed tabs, a new sticky note, or a thought to keep for the break. */
async function openQuick(form: `snooze/${string}` | `note/${number}` | 'thought') {
  await browser.windows.create({
    url: browser.runtime.getURL(`/quick.html#${form}`),
    type: 'popup',
    width: 420,
    height: form === 'thought' ? 260 : 560,
    focused: true,
  });
}

async function openStickyForm(tab: Browser.tabs.Tab, text: string) {
  if (tab.id === undefined) return;
  await browser.storage.session.set({ stickyDraft: text });
  await openQuick(`note/${tab.id}`);
}

async function pullIfSignedIn() {
  if (await loadUser()) await pullSync();
}

async function openPalette(tab?: Browser.tabs.Tab) {
  if (!(await loadUser())) return askToSignIn();
  tab ??= (await browser.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (tab?.id !== undefined) {
    try {
      await allowPalette(tab);
      const [run] = await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ['/palette.js'] });
      if (run?.result === 'closed') await endPalette(tab.id);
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

/** `inPage`: the palette is drawn on a web page. That page can see which pictures load, so it gets no icons of other tabs. */
async function paletteData(windowId: number | undefined, inPage: boolean): Promise<PaletteData> {
  const [data, tabs] = await Promise.all([loadData(), browser.tabs.query({})]);
  const self = browser.runtime.getURL('/');
  // Private tabs show only in the palette of a private window.
  const isPrivate = windowId !== undefined && !!(await browser.windows.get(windowId).catch(() => null))?.incognito;
  return {
    tabs: tabs
      .filter((t) => t.id !== undefined && !t.url?.startsWith(self) && t.incognito === isPrivate)
      .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
      .map((t) => ({
        id: t.id!,
        windowId: t.windowId,
        title: t.title ?? '',
        url: t.url ?? '',
        favIconUrl: !inPage && t.favIconUrl?.startsWith('http') ? t.favIconUrl : undefined,
      })),
    sessions: data.workspaces.flatMap((w) =>
      w.sessions.map((s) => ({ id: s.id, title: s.title, count: s.tabs.length, workspace: w.name, color: w.color })),
    ),
    tasks: data.tasks.map(({ id, text, completed, sourceUrl }) => ({ id, text, completed, sourceUrl })),
    notes: data.notes.map((n) => ({
      id: n.id,
      highlight: !!n.highlightText,
      text: [n.highlightText, n.content].filter(Boolean).join(' ').slice(0, 5000),
      sourceUrl: n.sourceUrl,
    })),
    savedTabs: [
      ...data.workspaces.flatMap((w) =>
        w.sessions.flatMap((s) => s.tabs.map(({ title, url }) => ({ title, url, from: s.title, action: { kind: 'open-url', url } as const }))),
      ),
      ...data.snoozedTabs.map(({ id, title, url }) => ({ title, url, from: 'Snoozed', action: { kind: 'wake-tab', id } as const })),
      ...data.corralTabs.map(({ title, url, archivedAt }) => ({
        title,
        url,
        from: 'Corral',
        action: { kind: 'restore-archived', url, archivedAt } as const,
      })),
    ],
    snippets: data.snippets,
    routines: data.routines.map(({ id, name }) => ({ id, name })),
    selected: tabs.filter((t) => t.windowId === windowId && t.highlighted).length,
    duplicates: duplicateTabs(tabs).length,
    stickyNotes: !data.notes.some((n) => n.pin) ? 'none' : (await loadNotesHidden()) ? 'hidden' : 'shown',
    focusActive: data.focusState.isActive,
    locked: isBlocking(data.focusState) && data.focusConfig.strictMode,
    theme: data.settings.theme,
  };
}

async function runPalette(action: PaletteAction, windowId: number | undefined, page?: Browser.tabs.Tab): Promise<MessageResult> {
  const sourceUrl = page?.url;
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
      return { ok: true, count: await collapseWindow(windowId, defaultWorkspace(data)) };
    }
    case 'focus-start':
      await updateData((d) => startFocus(d, d.focusState.isActive ? d.focusState.mode : 'work'));
      return { ok: true };
    case 'focus-stop': {
      const data = await loadData();
      // Strict mode asks for its sentence next to the timer.
      if (isBlocking(data.focusState) && data.focusConfig.strictMode) await openKanso('focus');
      else await updateData(stopFocus);
      return { ok: true };
    }
    case 'close-duplicates': {
      const count = await closeDuplicates();
      await flashBadge();
      return { ok: true, count };
    }
    case 'snooze': {
      const tab = page ?? (await browser.tabs.query({ active: true, windowId }))[0];
      if (!tab) return { ok: false, error: 'No tab' };
      const count = await snoozeTabs(await selectedTabs(tab), whenTime(action.when));
      await flashBadge();
      return { ok: true, count };
    }
    case 'open':
      if (!isPlace(action.place)) return { ok: false, error: "Kanso can't open that." };
      await openKanso(action.place);
      return { ok: true };
    case 'open-url':
      if (!isSavable(action.url)) return { ok: false, error: "Kanso can't open that address." };
      await browser.tabs.create({ windowId, url: action.url });
      return { ok: true };
    case 'wake-tab':
      return { ok: true, count: (await wakeTabs(action.id)).length };
    case 'restore-archived': {
      if (!isSavable(action.url)) return { ok: false, error: "Kanso can't open that address." };
      await browser.tabs.create({ windowId, url: action.url });
      const { url, archivedAt } = action;
      await updateData((d) => ({ ...d, corralTabs: d.corralTabs.filter((t) => t.url !== url || t.archivedAt !== archivedAt) }));
      return { ok: true };
    }
    case 'run-routine':
      return { ok: true, count: await runRoutine(action.id, windowId) };
    case 'sticky-note': {
      const tab = page ?? (await browser.tabs.query({ active: true, windowId }))[0];
      if (!tab) return { ok: false, error: 'No tab' };
      await openStickyForm(tab, action.text);
      return { ok: true };
    }
    case 'hide-notes':
      await setNotesHidden(action.hidden);
      return { ok: true };
    case 'add-thought':
      if (!action.text) await openQuick('thought');
      else {
        await updateData((d) => addThought(d, action.text));
        await flashBadge();
      }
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

async function handle(msg: Message, sender: Browser.runtime.MessageSender): Promise<MessageResult | PaletteData | NotesHere | SnippetsHere | FeedsHere | string> {
  try {
    if (!mayAsk(msg.type, sender)) return { ok: false, error: 'Not allowed from here.' };
    if (msg.type === 'sign-in') {
      await (sender.url?.startsWith(browser.runtime.getURL('/popup.html')) ? signInFromPopup() : signIn());
      return { ok: true };
    }
    if (msg.type === 'sign-out') {
      await signOut();
      return { ok: true };
    }
    if (!(await loadUser())) return { ok: false, error: 'Sign in to use Kanso.' };
    if (msg.type === 'snippets-here') {
      const { settings, snippets } = await loadData();
      return { snippets: settings.snippetsEnabled ? snippets : [] };
    }
    if (msg.type === 'feeds-here') {
      const { feedEradicator, feedParts } = (await loadData()).focusConfig;
      return { feedEradicator, feedParts };
    }
    if (msg.type === 'palette-data' || msg.type === 'palette-run') {
      if (!(await paletteAllowed(sender))) return { ok: false, error: 'Open the palette with its shortcut.' };
    }
    if (msg.type === 'palette-data') return await paletteData(msg.windowId ?? sender.tab?.windowId, !isOwnPage(sender));
    if (msg.type === 'notes-here') {
      const { notes, settings, focusState } = await loadData();
      // The tab's address is newer than the sender's when an app changes its page.
      const url = sender.tab?.id !== undefined && sender.frameId === 0 ? (await browser.tabs.get(sender.tab.id)).url : undefined;
      const hidden = await loadNotesHidden();
      return {
        hidden,
        notes: (hidden ? [] : notesFor(notes, url, focusState)).map(
          ({ id, content, highlightText, minimized, color, position, videos, sourceUrl }) => ({
            id,
            content,
            highlightText,
            minimized,
            color,
            position,
            times: timeLinks({ content, videos, sourceUrl }),
          }),
        ),
        theme: settings.theme,
      };
    }
    if (msg.type === 'edit-note' || msg.type === 'tick-note' || msg.type === 'move-note' || msg.type === 'minimize-note' || msg.type === 'delete-note') {
      if (!(await noteForSender((await loadData()).notes, msg.id, sender))) return { ok: false, error: 'That note is not on this page.' };
    }
    if (msg.type === 'edit-note') {
      await updateData((d) => updateNote(d, msg.id, { content: String(msg.content), color: noteColor(msg.color) }, takenFrom(msg.taken, sender)));
      return { ok: true };
    }
    if (msg.type === 'open-video') {
      const note = await noteForSender((await loadData()).notes, msg.id, sender);
      const time = note && timesIn(note.content)[msg.index]?.time;
      const video = note && timeLinks(note)[msg.index];
      if (!time || !video) return { ok: false, error: "Kanso doesn't know which video that time is from." };
      await openVideo(video.url, parseVideoTime(time), sender.tab);
      return { ok: true };
    }
    if (msg.type === 'add-note-here') {
      const tab = sender.tab?.id !== undefined && sender.frameId === 0 ? await browser.tabs.get(sender.tab.id) : undefined;
      if (!canPin(tab?.url) || tab?.incognito) return { ok: false, error: "This page can't have a sticky note." };
      const sourceUrl = canPin(msg.url) && hostOf(msg.url) === hostOf(tab?.url) ? msg.url : tab?.url;
      await updateData((d) => addNote(d, { content: String(msg.content), color: noteColor(msg.color), sourceUrl, pin: 'page' }, takenFrom(msg.taken, sender)));
      return { ok: true };
    }
    if (msg.type === 'tick-note') {
      await updateData((d) => {
        const note = d.notes.find((n) => n.id === msg.id);
        return note ? updateNote(d, msg.id, { content: tickItem(note.content, msg.line, msg.text, msg.done) }) : d;
      });
      return { ok: true };
    }
    if (msg.type === 'move-note') {
      await updateData((d) => updateNote(d, msg.id, { position: cleanPosition(msg.position) }));
      return { ok: true };
    }
    if (msg.type === 'minimize-note') {
      await updateData((d) => updateNote(d, msg.id, { minimized: msg.minimized === true || undefined }));
      return { ok: true };
    }
    if (msg.type === 'delete-note') {
      const note = (await loadData()).notes.find((n) => n.id === msg.id);
      await updateData((d) => deleteNote(d, msg.id));
      // Give the card time to go before access to its page does.
      await syncAll();
      if (note) await releaseNoteAccess(note);
      return { ok: true };
    }
    if (msg.type === 'add-thought') {
      const { text, reason } = msg;
      if (text) await updateData((d) => addThought(d, text));
      if (reason) await recordToday((day) => (day.distractions = { ...day.distractions, [reason]: (day.distractions?.[reason] ?? 0) + 1 }));
      return { ok: true };
    }
    if (msg.type === 'run-routine') return { ok: true, count: await runRoutine(msg.id, msg.windowId) };
    if (msg.type === 'read-clipboard') {
      // A page gets it only for a snippet that needs it, while the user is on that page.
      const { settings, snippets } = await loadData();
      const expanding = settings.snippetsEnabled && !!sender.tab?.active && snippets.some((s) => needsClipboard(s.content));
      return expanding || (await paletteAllowed(sender)) ? await readClipboard() : '';
    }
    if (msg.type === 'palette-run') {
      // From an in-page palette the sender tab is the page; from the fallback window we get windowId explicitly.
      const fromPage = !isOwnPage(sender);
      if (fromPage) await endPalette(sender.tab!.id!);
      const windowId = msg.windowId ?? (fromPage ? sender.tab!.windowId : undefined);
      return await runPalette(msg.action, windowId, fromPage ? sender.tab : undefined);
    }
    if (msg.type === 'close-duplicates') return { ok: true, count: await closeDuplicates() };
    if (msg.type === 'snooze-tabs') {
      const tabs = await Promise.all(msg.tabIds.map((id) => browser.tabs.get(id).catch(() => null)));
      const found = tabs.filter((t) => t !== null);
      if (!found.length) throw new Error('That tab is already closed.');
      return { ok: true, count: await snoozeTabs(found, msg.wakeAt) };
    }
    if (msg.type === 'wake-tab') return { ok: true, count: (await wakeTabs(msg.id)).length };
    if (msg.type === 'pause-back') {
      await recordToday((day) => (day.turnedBack += 1));
      return { ok: true };
    }
    if (msg.type === 'pause-open') {
      const domain = pausedDomain(msg.url, (await loadData()).focusConfig.pauseSites);
      if (!domain) return { ok: false, error: "This address isn't on your pause list." };
      await grantPass(domain);
      await recordToday((day) => (day.opened += 1));
      // The page opens the site next, so the rule has to be gone first.
      await syncAll();
      return { ok: true };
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
