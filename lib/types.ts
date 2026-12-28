import type { FeedParts, FeedSite } from './feedSites';
import type { NoteColor } from './noteColors';

export type Theme = 'light' | 'dark' | 'oled' | 'system';
export type FocusMode = 'work' | 'shortBreak' | 'longBreak';

export interface SavedTab {
  title: string;
  url: string;
  favIconUrl?: string;
  archivedAt?: number;
}

/** A closed tab that opens again at `wakeAt`. */
export interface SnoozedTab extends SavedTab {
  id: string;
  wakeAt: number;
}

export interface Session {
  id: string;
  title: string;
  createdAt: number;
  tabs: SavedTab[];
}

export interface Workspace {
  id: string;
  name: string;
  color: string;
  sessions: Session[];
  /** Shown in the Today tab. */
  pinned?: boolean;
}

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  sourceUrl?: string;
  /** When to show a reminder (ms). Cleared once it has been shown. */
  remindAt?: number;
  createdAt: number;
  /** Set while the task is done. */
  completedAt?: number;
  /** It matters in the long run, whatever its deadline. */
  important?: boolean;
  /** It can't wait. */
  urgent?: boolean;
  /** Why it matters, shown where the user picks what to work on. */
  why?: string;
  /** A small first step, to make starting easy. */
  firstStep?: string;
  /** Minutes the day plan set aside for it when the work began. */
  planned?: number;
  /** Minutes of focus sessions spent on it. */
  spent?: number;
}

/** Says which video a time in a note was taken from. */
export interface NoteVideo {
  /** Which of the times in the text it is, counted from 0. */
  index: number;
  /** The time as it is in the text, such as 12:34. */
  time: string;
  url: string;
  title?: string;
}

export interface Note {
  id: string;
  content: string;
  highlightText?: string;
  sourceUrl?: string;
  /** Show the note as a card on sourceUrl's page, any page of its site, the addresses in `places`, or every website. */
  pin?: 'page' | 'site' | 'places' | 'everywhere';
  /** Where the times in the text come from. A time that isn't here was typed. */
  videos?: NoteVideo[];
  /** For pin 'places': sites or parts of sites, such as github.com/acme/app. */
  places?: string[];
  /** Show the card only while a focus session runs. */
  focusOnly?: boolean;
  /** A ready-made color or any other, as #rrggbb. Missing means yellow. */
  color?: NoteColor;
  /** Where the user moved the card, as fractions of the window. Missing means the corner. */
  position?: { x: number; y: number };
  /** The card is folded up. */
  minimized?: boolean;
  /** When to show a reminder (ms). Cleared once it has been shown. */
  remindAt?: number;
  createdAt: number;
  updatedAt: number;
}

/** Block the user's blocked sites at set times. An end at or before the start runs into the next day. */
export interface Schedule {
  id: string;
  name?: string;
  enabled: boolean;
  /** Days it starts on, 0 = Sunday. */
  days: number[];
  /** Local time, HH:MM. */
  start: string;
  end: string;
  /** The blocked sites this schedule applies to. Missing means all of them. */
  sites?: string[];
  /** Local date (YYYY-MM-DD) whose window the user chose to skip. */
  skip?: string;
}

export interface FocusConfig {
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  blocklist: string[];
  schedules: Schedule[];
  /** Ask for a typed sentence before blocking can be stopped or loosened. */
  strictMode: boolean;
  /** Sites that show a short pause before they open. */
  pauseSites: string[];
  pauseSeconds: number;
  /** domain -> minutes allowed per day */
  dailyBudgets: Record<string, number>;
  /** Sites where feed hiding is on. */
  feedEradicator: FeedEradicator;
  /** Which parts of those sites to hide, where the user changed the default. */
  feedParts: FeedParts;
}

export type FeedEradicator = Record<FeedSite, boolean>;

export type Noise = 'white' | 'pink' | 'brown';

/** A focus sound the user added. */
export interface Sound {
  id: string;
  name: string;
  /** Missing for an audio file, which lib/sounds.ts keeps under the same id. */
  url?: string;
}

export interface Snippet {
  id: string;
  trigger: string;
  content: string;
}

/** Opens websites and a saved session, and starts a focus session, in one click. */
export interface Routine {
  id: string;
  name: string;
  urls: string[];
  workspaceId?: string;
  /** The session to open from that workspace. Missing means its newest one. */
  sessionId?: string;
  /** Missing means the routine starts no timer. */
  focus?: { goal: string; minutes: number };
}

export interface TopThree {
  /** Local date (YYYY-MM-DD) these priorities are for. */
  date: string;
  /** taskId: set when the priority is one of the user's tasks. */
  items: { text: string; done: boolean; taskId?: string }[];
}

/** A block of time set aside for one thing. */
export interface TimeBox {
  id: string;
  text: string;
  /** Set when the block is for one of the user's tasks. */
  taskId?: string;
  /** Minutes from local midnight. */
  start: number;
  minutes: number;
  done: boolean;
  /** The notification that it starts was shown, or isn't needed. */
  announced?: boolean;
  /** Minute of the day to notify again, after "In 5 minutes". */
  remindAt?: number;
  /** The focus timer was started for it. */
  started?: boolean;
  /** Minutes of focus sessions spent on it. */
  spent?: number;
}

/** What Kanso does when a block of the day plan starts. */
export type PlanStart = 'notify' | 'focus' | 'off';

/** The blocks for one day. Yesterday's stay until today's plan is started, so they can be used again. */
export interface DayPlan {
  /** Local date (YYYY-MM-DD). */
  date: string;
  /** In order of start time. They never overlap. */
  boxes: TimeBox[];
}

export interface Goal {
  text: string;
  /** Set when the goal is one of the user's tasks. */
  taskId?: string;
  /** Set when the session was started from a block of the day plan. */
  boxId?: string;
}

/** What pulled the user away from their work. */
export type Distraction = 'idea' | 'message' | 'person' | 'mood';

/** Something the user wrote down during a focus session, to look at in the break. */
export interface Thought {
  id: string;
  text: string;
  createdAt: number;
}

/** How long a finished task or block really took. */
export interface Timing {
  /** The task's or block's id. */
  id: string;
  text: string;
  /** Minutes. Missing when it was never in the day plan. */
  planned?: number;
  actual: number;
  finishedAt: number;
}

/** The routine that closes the workday. */
export interface Shutdown {
  /** Local date (YYYY-MM-DD) the user last closed. */
  date: string;
  /** Local time (HH:MM) for a reminder. null = off. */
  remindAt: string | null;
  /** Local date the reminder was last shown. */
  reminded: string;
}

/** Where the user left off, shown before their next focus session. */
export interface ResumeNote {
  goal: Goal;
  note: string;
}

export interface FocusState {
  isActive: boolean;
  mode: FocusMode;
  startedAt: number | null;
  endTime: number | null;
  /** Focus time up to here is already added to the task or block. null = none yet. */
  countedTo: number | null;
  /** What the running focus session is for. */
  goal: Goal | null;
  /** A focus session just ended: its goal, until the user saves or skips a note on where they left off. */
  wrapUp: Goal | null;
  resume: ResumeNote | null;
  /** Local date (YYYY-MM-DD) that completedToday counts for. */
  completedDate: string;
  completedToday: number;
}

export interface Settings {
  theme: Theme;
  /** Archive tabs unused for this many hours. null = off. */
  autoArchiveHours: number | null;
  /** 'off', a noise, or the id of a suggested or added sound. See lib/sounds.ts. */
  ambientNoise: string;
  noiseVolume: number;
  snippetsEnabled: boolean;
  syncEnabled: boolean;
  /** Record time per site for the weekly report. */
  trackSites: boolean;
  planStart: PlanStart;
  /** What each weekday is for, by day number, 0 = Sunday. */
  dayThemes: Record<number, string>;
  /** Where saved tabs go unless the user picks another workspace. Set by routines. null = the first one. */
  defaultWorkspaceId: string | null;
}

/** Everything Kanso persists. Stored under one key in browser.storage.local. */
export interface KansoData {
  version: 1;
  workspaces: Workspace[];
  tasks: Task[];
  notes: Note[];
  focusConfig: FocusConfig;
  focusState: FocusState;
  settings: Settings;
  corralTabs: SavedTab[];
  snoozedTabs: SnoozedTab[];
  snippets: Snippet[];
  routines: Routine[];
  sounds: Sound[];
  thoughts: Thought[];
  /** Newest first. */
  timings: Timing[];
  shutdown: Shutdown;
  topThree: TopThree;
  /** Tomorrow's priorities, picked when closing the day. Read both through todaysTopThree in lib/plan.ts. */
  nextTopThree: TopThree;
  dayPlan: DayPlan;
  /** Tomorrow's plan, made ahead. Read both through lib/plan.ts, which makes it today's when its day comes. */
  nextPlan: DayPlan;
}

export const DEFAULT_DATA: KansoData = {
  version: 1,
  workspaces: [{ id: 'inbox', name: 'Inbox', color: '#64748b', sessions: [] }],
  tasks: [],
  notes: [],
  focusConfig: {
    workMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    blocklist: [],
    schedules: [],
    strictMode: false,
    pauseSites: [],
    pauseSeconds: 10,
    dailyBudgets: {},
    feedEradicator: {
      youtube: false,
      tiktok: false,
      instagram: false,
      facebook: false,
      twitter: false,
      linkedin: false,
      reddit: false,
    },
    feedParts: {},
  },
  focusState: {
    isActive: false,
    mode: 'work',
    startedAt: null,
    endTime: null,
    countedTo: null,
    goal: null,
    wrapUp: null,
    resume: null,
    completedDate: '',
    completedToday: 0,
  },
  settings: {
    theme: 'system',
    autoArchiveHours: null,
    ambientNoise: 'off',
    noiseVolume: 0.4,
    snippetsEnabled: false,
    syncEnabled: false,
    trackSites: false,
    planStart: 'notify',
    dayThemes: {},
    defaultWorkspaceId: null,
  },
  corralTabs: [],
  snoozedTabs: [],
  snippets: [
    { id: 'example-sig', trigger: '/sig', content: 'Best regards,\nYour Name' },
    { id: 'example-standup', trigger: '/standup', content: 'Standup {{date}}\nYesterday:\nToday:\nBlockers:' },
  ],
  routines: [],
  sounds: [],
  thoughts: [],
  timings: [],
  shutdown: { date: '', remindAt: null, reminded: '' },
  topThree: { date: '', items: [] },
  nextTopThree: { date: '', items: [] },
  dayPlan: { date: '', boxes: [] },
  nextPlan: { date: '', boxes: [] },
};
