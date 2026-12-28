import type { NoteColor } from './noteColors';
import type { TakenTime, TimeLink } from './noteVideos';
import type { Place } from './places';
import type { Distraction, FocusConfig, Note, Snippet, Theme } from './types';
import type { WhenKey } from './when';

export type PaletteAction =
  | { kind: 'switch-tab'; tabId: number; windowId: number }
  | { kind: 'restore-session'; sessionId: string }
  | { kind: 'collapse' }
  | { kind: 'focus-start' }
  | { kind: 'focus-stop' }
  /** Open Kanso at one of its tabs, or at a task or note. */
  | { kind: 'open'; place: Place }
  | { kind: 'close-duplicates' }
  | { kind: 'snooze'; when: WhenKey }
  | { kind: 'open-url'; url: string }
  | { kind: 'wake-tab'; id: string }
  | { kind: 'restore-archived'; url: string; archivedAt?: number }
  | { kind: 'run-routine'; id: string }
  /** Open the sticky note form for the current page. */
  | { kind: 'sticky-note'; text: string }
  | { kind: 'hide-notes'; hidden: boolean }
  /** Keep a thought for the break. Without text, open a small window to write it. */
  | { kind: 'add-thought'; text: string }
  | { kind: 'add-task'; text: string }
  | { kind: 'add-note'; text: string }
  /** Copying needs an account: open Kanso with its sign-in panel. */
  | { kind: 'sign-in' };

export interface PaletteData {
  tabs: { id: number; windowId: number; title: string; url: string; favIconUrl?: string }[];
  sessions: { id: string; title: string; count: number; workspace: string; color: string }[];
  tasks: { id: string; text: string; completed: boolean; sourceUrl?: string }[];
  notes: { id: string; text: string; sourceUrl?: string; highlight: boolean }[];
  /** Tabs inside saved sessions, snoozed tabs and archived tabs. `from` says which. */
  savedTabs: { title: string; url: string; from: string; action: PaletteAction }[];
  snippets: { id: string; trigger: string; content: string }[];
  routines: { id: string; name: string }[];
  /** Tabs selected in the window, which a snooze applies to together. */
  selected: number;
  duplicates: number;
  /** Whether there are sticky notes, and whether the user has hidden them all. */
  stickyNotes: 'none' | 'shown' | 'hidden';
  focusActive: boolean;
  /** Strict mode is protecting the running session. */
  locked: boolean;
  /** Copying a snippet needs an account. */
  signedIn: boolean;
  theme: Theme;
}

export type Message =
  | { type: 'sign-in' }
  | { type: 'sign-out' }
  | { type: 'collapse-window'; windowId: number; workspaceId: string; title?: string }
  | { type: 'restore-session'; sessionId: string; target: 'current' | 'new'; windowId?: number }
  | { type: 'close-duplicates' }
  | { type: 'snooze-tabs'; tabIds: number[]; wakeAt: number }
  /** Keep a thought for the break, count what pulled the user away, or both. */
  | { type: 'add-thought'; text: string; reason?: Distraction }
  | { type: 'run-routine'; id: string; windowId?: number }
  | { type: 'wake-tab'; id: string }
  /** From the pause page: the user chose to open the site, or to turn back. */
  | { type: 'pause-open'; url: string }
  | { type: 'pause-back' }
  /** From the scripts on a page: only the settings that script needs. */
  | { type: 'snippets-here' }
  | { type: 'feeds-here' }
  /** From the card on a page: the notes to show there, and what the user did with one. */
  | { type: 'notes-here' }
  /** `taken`: the times added from a video while writing. */
  | { type: 'edit-note'; id: string; content: string; color: NoteColor; taken: TakenTime[] }
  /** A new note for the page it was started on. An app such as YouTube can have moved on since. */
  | { type: 'add-note-here'; content: string; color: NoteColor; taken: TakenTime[]; url: string }
  /** Go to the video of a time in a note. `index`: which of its times. */
  | { type: 'open-video'; id: string; index: number }
  | { type: 'tick-note'; id: string; line: number; text: string; done: boolean }
  /** null puts the card back in the corner. */
  | { type: 'move-note'; id: string; position: { x: number; y: number } | null }
  | { type: 'minimize-note'; id: string; minimized: boolean }
  | { type: 'delete-note'; id: string }
  | { type: 'palette-data'; windowId?: number }
  /** windowId: the browser window the palette acts on (needed when it runs in its own window). */
  | { type: 'palette-run'; action: PaletteAction; windowId?: number }
  /** From the snippet expander: read clipboard text for {{clipboard}}. */
  | { type: 'read-clipboard' };

export interface NotesHere {
  /** `times`: the video of each time in the text. */
  notes: (Pick<Note, 'id' | 'content' | 'highlightText' | 'minimized' | 'color' | 'position'> & { times: (TimeLink | null)[] })[];
  /** The user has hidden all sticky notes. */
  hidden: boolean;
  theme: Theme;
}

export interface SnippetsHere {
  /** Empty while snippets are off. */
  snippets: Snippet[];
}

export type FeedsHere = Pick<FocusConfig, 'feedEradicator' | 'feedParts'>;

/** Sent to the scripts on a page when the settings they asked for may have changed. */
export const SETTINGS_CHANGED = 'kanso-settings-changed';

/** Sent to a page's sticky note card when its notes may have changed. */
export const NOTES_CHANGED = 'kanso-notes-changed';

export type OffscreenMessage =
  | { target: 'offscreen'; type: 'sound'; sound: import('./sounds').Playable | null; volume: number }
  | { target: 'offscreen'; type: 'clipboard' };

export type MessageResult = { ok: true; count?: number } | { ok: false; error: string };

export function send(msg: Message): Promise<MessageResult> {
  return browser.runtime.sendMessage(msg) as Promise<MessageResult>;
}

export function getPaletteData(windowId?: number): Promise<PaletteData> {
  return browser.runtime.sendMessage({ type: 'palette-data', windowId } satisfies Message) as Promise<PaletteData>;
}

export function runPaletteAction(action: PaletteAction, windowId?: number): Promise<MessageResult> {
  return send({ type: 'palette-run', action, windowId });
}
