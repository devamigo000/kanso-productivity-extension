/**
 * Checks data that comes from outside this browser: imported files and synced settings. Keeps only the fields Kanso
 * knows, with the right types, and drops addresses and colors that could make Kanso open or load something unexpected.
 */
import { isSavable, normalizeDomain } from './domains';
import { FEED_SITE_KEYS } from './feedSites';
import { noteColor } from './noteColors';
import { canPin, normalizePlace } from './notes';
import { normalizeUrl } from './routines';
import { soundUrl } from './sounds';
import {
  DEFAULT_DATA,
  type DayPlan,
  type FocusConfig,
  type FocusState,
  type Goal,
  type KansoData,
  type Note,
  type NoteVideo,
  type Routine,
  type SavedTab,
  type Schedule,
  type Settings,
  type Snippet,
  type Task,
  type Theme,
  type TimeBox,
  type TopThree,
  type Workspace,
} from './types';

type Raw = Record<string, unknown>;
/** Every field has to be named, so a new one can't be forgotten here. */
type Full<T> = { [K in keyof Required<T>]: T[K] };

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const object = (v: unknown): Raw => (isObject(v) ? v : {});
const text = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const flag = (v: unknown): true | undefined => (v === true ? true : undefined);
const number = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined;
const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | undefined => options.find((o) => o === v);
const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '');
const time = (v: unknown) => (typeof v === 'string' && /^\d\d:\d\d$/.test(v) ? v : undefined);
const link = (v: unknown) => (typeof v === 'string' && isSavable(v) ? v : undefined);

/** Items that `clean` accepts. It returns null for the others. */
const list = <T>(v: unknown, clean: (raw: Raw) => T | null): T[] => (Array.isArray(v) ? v : []).filter(isObject).map(clean).filter((x) => x !== null);
const texts = (v: unknown, clean: (s: string) => string | null | undefined): string[] => [
  ...new Set((Array.isArray(v) ? v : []).flatMap((s) => (typeof s === 'string' && clean(s)) || [])),
];
const record = <T>(v: unknown, clean: (key: string, value: unknown) => [string, T] | null): Record<string, T> =>
  Object.fromEntries(Object.entries(object(v)).map(([k, x]) => clean(k, x)).filter((x) => x !== null));

function cleanTab(r: Raw): Full<SavedTab> | null {
  const url = link(r.url);
  if (!url) return null;
  const icon = text(r.favIconUrl);
  return { title: text(r.title) ?? url, url, favIconUrl: icon && /^https?:/.test(icon) ? icon : undefined, archivedAt: number(r.archivedAt) };
}

function cleanWorkspace(r: Raw): Full<Workspace> | null {
  const id = text(r.id);
  if (!id) return null;
  const color = text(r.color) ?? '';
  return {
    id,
    name: text(r.name) ?? 'Workspace',
    // It goes into a style, where a value could also load a picture from a website.
    color: /^#[\da-f]{6}$/i.test(color) ? color : '#64748b',
    pinned: flag(r.pinned),
    sessions: list(r.sessions, (s) => {
      const sessionId = text(s.id);
      return sessionId ? { id: sessionId, title: text(s.title) ?? 'Session', createdAt: number(s.createdAt) ?? 0, tabs: list(s.tabs, cleanTab) } : null;
    }),
  };
}

function cleanTask(r: Raw): Full<Task> | null {
  const [id, words] = [text(r.id), text(r.text)];
  if (!id || words === undefined) return null;
  return {
    id,
    text: words,
    completed: r.completed === true,
    sourceUrl: link(r.sourceUrl),
    remindAt: number(r.remindAt),
    createdAt: number(r.createdAt) ?? 0,
    completedAt: number(r.completedAt),
    important: flag(r.important),
    urgent: flag(r.urgent),
    why: text(r.why),
    firstStep: text(r.firstStep),
    planned: number(r.planned),
    spent: number(r.spent),
  };
}

export function cleanPosition(v: unknown): Note['position'] {
  const [x, y] = [number(object(v).x, 0, 1), number(object(v).y, 0, 1)];
  return x === undefined || y === undefined ? undefined : { x, y };
}

export function cleanVideos(v: unknown): Full<NoteVideo>[] {
  return list(v, (r) => {
    const [index, time, url] = [number(r.index) ?? 0, text(r.time), text(r.url)];
    return time && url && canPin(url) && url.length < 2000 ? { index, time, url, title: text(r.title)?.slice(0, 200) } : null;
  }).slice(0, 500);
}

function cleanNote(r: Raw): Full<Note> | null {
  const id = text(r.id);
  if (!id) return null;
  return {
    id,
    content: text(r.content) ?? '',
    highlightText: text(r.highlightText),
    sourceUrl: link(r.sourceUrl),
    videos: r.videos === undefined ? undefined : cleanVideos(r.videos),
    pin: oneOf(r.pin, ['page', 'site', 'places', 'everywhere']),
    places: Array.isArray(r.places) ? texts(r.places, normalizePlace) : undefined,
    focusOnly: flag(r.focusOnly),
    color: r.color === undefined ? undefined : noteColor(text(r.color)),
    position: cleanPosition(r.position),
    minimized: flag(r.minimized),
    remindAt: number(r.remindAt),
    createdAt: number(r.createdAt) ?? 0,
    updatedAt: number(r.updatedAt) ?? 0,
  };
}

function cleanSchedule(r: Raw): Full<Schedule> | null {
  const [id, start, end] = [text(r.id), time(r.start), time(r.end)];
  if (!id || !start || !end) return null;
  return {
    id,
    name: text(r.name),
    enabled: r.enabled === true,
    days: (Array.isArray(r.days) ? r.days : []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    start,
    end,
    sites: Array.isArray(r.sites) ? texts(r.sites, normalizeDomain) : undefined,
    skip: date(r.skip) || undefined,
  };
}

/** One site the browser can't read would make it refuse every blocking rule, so only real sites get through. */
export function cleanFocusConfig(v: unknown): FocusConfig {
  const r = object(v);
  const d = DEFAULT_DATA.focusConfig;
  const feeds = object(r.feedEradicator);
  const config: Full<FocusConfig> = {
    workMinutes: number(r.workMinutes, 1, 180) ?? d.workMinutes,
    shortBreakMinutes: number(r.shortBreakMinutes, 1, 180) ?? d.shortBreakMinutes,
    longBreakMinutes: number(r.longBreakMinutes, 1, 180) ?? d.longBreakMinutes,
    blocklist: texts(r.blocklist, normalizeDomain),
    schedules: list(r.schedules, cleanSchedule),
    strictMode: r.strictMode === true,
    pauseSites: texts(r.pauseSites, normalizeDomain),
    pauseSeconds: number(r.pauseSeconds, 0, 600) ?? d.pauseSeconds,
    dailyBudgets: record(r.dailyBudgets, (site, minutes) => {
      const [domain, limit] = [normalizeDomain(site), number(minutes, 1, 1440)];
      return domain && limit !== undefined ? [domain, limit] : null;
    }),
    feedEradicator: Object.fromEntries(FEED_SITE_KEYS.map((k) => [k, feeds[k] === true])) as FocusConfig['feedEradicator'],
    feedParts: record(r.feedParts, (part, hide) => (typeof hide === 'boolean' ? [part, hide] : null)),
  };
  return config;
}

export function cleanSnippets(v: unknown): Snippet[] {
  return list(v, (r): Full<Snippet> | null => {
    const [id, trigger, content] = [text(r.id), text(r.trigger), text(r.content)];
    return id && trigger && content !== undefined ? { id, trigger, content } : null;
  });
}

export function cleanTheme(v: unknown): Theme {
  return oneOf(v, ['light', 'dark', 'oled', 'system']) ?? 'system';
}

function cleanSettings(v: unknown): Settings {
  const r = object(v);
  const d = DEFAULT_DATA.settings;
  const settings: Full<Settings> = {
    theme: cleanTheme(r.theme),
    autoArchiveHours: number(r.autoArchiveHours, 1) ?? null,
    ambientNoise: text(r.ambientNoise) ?? d.ambientNoise,
    noiseVolume: number(r.noiseVolume, 0, 1) ?? d.noiseVolume,
    snippetsEnabled: r.snippetsEnabled === true,
    syncEnabled: r.syncEnabled === true,
    trackSites: r.trackSites === true,
    planStart: oneOf(r.planStart, ['notify', 'focus', 'off']) ?? d.planStart,
    dayThemes: record(r.dayThemes, (day, name) => (/^[0-6]$/.test(day) && typeof name === 'string' ? [day, name] : null)),
    defaultWorkspaceId: text(r.defaultWorkspaceId) ?? null,
  };
  return settings;
}

function cleanGoal(v: unknown): Goal | null {
  const r = object(v);
  const words = text(r.text);
  const goal: Full<Goal> | null = words === undefined ? null : { text: words, taskId: text(r.taskId), boxId: text(r.boxId) };
  return goal;
}

/** Never brings over a running timer. */
function cleanFocusState(v: unknown): FocusState {
  const r = object(v);
  const resume = object(r.resume);
  const goal = cleanGoal(resume.goal);
  const note = text(resume.note);
  const state: Full<FocusState> = {
    isActive: false,
    mode: oneOf(r.mode, ['work', 'shortBreak', 'longBreak']) ?? 'work',
    startedAt: null,
    endTime: null,
    countedTo: null,
    goal: null,
    wrapUp: cleanGoal(r.wrapUp),
    resume: goal && note !== undefined ? { goal, note } : null,
    completedDate: date(r.completedDate),
    completedToday: number(r.completedToday) ?? 0,
  };
  return state;
}

function cleanRoutine(r: Raw): Full<Routine> | null {
  const id = text(r.id);
  if (!id) return null;
  const focus = isObject(r.focus) ? { goal: text(r.focus.goal) ?? '', minutes: number(r.focus.minutes, 1, 720) ?? 25 } : undefined;
  return { id, name: text(r.name) ?? '', urls: texts(r.urls, normalizeUrl), workspaceId: text(r.workspaceId), sessionId: text(r.sessionId), focus };
}

function cleanTopThree(v: unknown): TopThree {
  const r = object(v);
  return { date: date(r.date), items: list(r.items, (i) => ({ text: text(i.text) ?? '', done: i.done === true, taskId: text(i.taskId) })) };
}

function cleanPlan(v: unknown): DayPlan {
  const r = object(v);
  const boxes = list(r.boxes, (b): Full<TimeBox> | null => {
    const [id, words, start, minutes] = [text(b.id), text(b.text), number(b.start, 0, 1440), number(b.minutes, 1, 1440)];
    if (!id || words === undefined || start === undefined || minutes === undefined) return null;
    return {
      id,
      text: words,
      taskId: text(b.taskId),
      start,
      minutes,
      done: b.done === true,
      announced: flag(b.announced),
      remindAt: number(b.remindAt),
      started: flag(b.started),
      spent: number(b.spent),
    };
  });
  return { date: date(r.date), boxes };
}

/** Everything in an imported file that Kanso can use. */
export function cleanData(v: unknown): KansoData {
  const r = object(v);
  const shutdown = object(r.shutdown);
  const data: Full<KansoData> = {
    version: 1,
    workspaces: list(r.workspaces, cleanWorkspace),
    tasks: list(r.tasks, cleanTask),
    notes: list(r.notes, cleanNote),
    focusConfig: cleanFocusConfig(r.focusConfig),
    focusState: cleanFocusState(r.focusState),
    settings: cleanSettings(r.settings),
    corralTabs: list(r.corralTabs, cleanTab),
    snoozedTabs: list(r.snoozedTabs, (t) => {
      const [id, wakeAt, tab] = [text(t.id), number(t.wakeAt), cleanTab(t)];
      return id && wakeAt !== undefined && tab ? { ...tab, id, wakeAt } : null;
    }),
    // Backups from before snippets were added have none, and start with the examples.
    snippets: r.snippets === undefined ? DEFAULT_DATA.snippets : cleanSnippets(r.snippets),
    routines: list(r.routines, cleanRoutine),
    sounds: list(r.sounds, (s) => {
      const id = text(s.id);
      const url = text(s.url) === undefined ? undefined : soundUrl(text(s.url)!);
      return id && url !== null ? { id, name: text(s.name) ?? 'Sound', url } : null;
    }),
    thoughts: list(r.thoughts, (t) => {
      const [id, words] = [text(t.id), text(t.text)];
      return id && words !== undefined ? { id, text: words, createdAt: number(t.createdAt) ?? 0 } : null;
    }),
    timings: list(r.timings, (t) => {
      const [id, words, actual] = [text(t.id), text(t.text), number(t.actual)];
      return id && words !== undefined && actual !== undefined
        ? { id, text: words, planned: number(t.planned), actual, finishedAt: number(t.finishedAt) ?? 0 }
        : null;
    }),
    shutdown: { date: date(shutdown.date), remindAt: time(shutdown.remindAt) ?? null, reminded: date(shutdown.reminded) },
    topThree: cleanTopThree(r.topThree),
    nextTopThree: cleanTopThree(r.nextTopThree),
    dayPlan: cleanPlan(r.dayPlan),
    nextPlan: cleanPlan(r.nextPlan),
  };
  if (!data.workspaces.length) data.workspaces = structuredClone(DEFAULT_DATA.workspaces);
  // Leaves out the fields that are undefined.
  return JSON.parse(JSON.stringify(data)) as KansoData;
}
