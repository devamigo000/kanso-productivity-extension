export type Theme = 'light' | 'dark' | 'oled' | 'system';
export type FocusMode = 'work' | 'shortBreak' | 'longBreak';

export interface SavedTab {
  title: string;
  url: string;
  favIconUrl?: string;
  archivedAt?: number;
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
  /** Shown on the dashboard. */
  pinned?: boolean;
}

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  sourceUrl?: string;
  createdAt: number;
}

export interface Note {
  id: string;
  content: string;
  highlightText?: string;
  sourceUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface FocusConfig {
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  blocklist: string[];
  /** domain -> minutes allowed per day */
  dailyBudgets: Record<string, number>;
  feedEradicator: FeedEradicator;
}

export interface FeedEradicator {
  youtube: boolean;
  twitter: boolean;
  linkedin: boolean;
}

export type Noise = 'off' | 'white' | 'pink' | 'brown';

export interface Snippet {
  id: string;
  trigger: string;
  content: string;
}

export interface TopThree {
  /** Local date (YYYY-MM-DD) these priorities are for. */
  date: string;
  items: { text: string; done: boolean }[];
}

export interface FocusState {
  isActive: boolean;
  mode: FocusMode;
  endTime: number | null;
  /** Local date (YYYY-MM-DD) that completedToday counts for. */
  completedDate: string;
  completedToday: number;
}

export interface Settings {
  theme: Theme;
  /** Archive tabs unused for this many hours. null = off. */
  autoArchiveHours: number | null;
  ambientNoise: Noise;
  noiseVolume: number;
  snippetsEnabled: boolean;
  syncEnabled: boolean;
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
  snippets: Snippet[];
  topThree: TopThree;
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
    dailyBudgets: {},
    feedEradicator: { youtube: false, twitter: false, linkedin: false },
  },
  focusState: {
    isActive: false,
    mode: 'work',
    endTime: null,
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
  },
  corralTabs: [],
  snippets: [
    { id: 'example-sig', trigger: '/sig', content: 'Best regards,\nYour Name' },
    { id: 'example-standup', trigger: '/standup', content: 'Standup {{date}}\nYesterday:\nToday:\nBlockers:' },
  ],
  topThree: { date: '', items: [] },
};
