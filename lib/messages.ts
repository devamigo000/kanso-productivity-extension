import type { WhenKey } from './when';

export type PaletteAction =
  | { kind: 'switch-tab'; tabId: number; windowId: number }
  | { kind: 'restore-session'; sessionId: string }
  | { kind: 'collapse' }
  | { kind: 'focus-start' }
  | { kind: 'focus-stop' }
  | { kind: 'settings' }
  | { kind: 'dashboard' }
  | { kind: 'close-duplicates' }
  | { kind: 'snooze'; when: WhenKey }
  /** Show a task or note in Kanso. */
  | { kind: 'open-item'; id: string }
  | { kind: 'add-task'; text: string }
  | { kind: 'add-note'; text: string };

export interface PaletteData {
  tabs: { id: number; windowId: number; title: string; url: string; favIconUrl?: string }[];
  sessions: { id: string; title: string; count: number; workspace: string; color: string }[];
  tasks: { id: string; text: string; completed: boolean; sourceUrl?: string }[];
  notes: { id: string; text: string; sourceUrl?: string }[];
  duplicates: number;
  focusActive: boolean;
  /** Strict mode is protecting the running session. */
  locked: boolean;
}

export type Message =
  | { type: 'sign-in' }
  | { type: 'sign-out' }
  | { type: 'collapse-window'; windowId: number; workspaceId: string; title?: string }
  | { type: 'restore-session'; sessionId: string; target: 'current' | 'new'; windowId?: number }
  | { type: 'close-duplicates' }
  | { type: 'snooze-tab'; tabId: number; wakeAt: number }
  | { type: 'wake-tab'; id: string }
  /** From the pause page: the user chose to open the site, or to turn back. */
  | { type: 'pause-open'; url: string }
  | { type: 'pause-back' }
  | { type: 'palette-data' }
  /** windowId: the browser window the palette acts on (needed when it runs in its own window). */
  | { type: 'palette-run'; action: PaletteAction; windowId?: number }
  /** From the snippet expander: read clipboard text for {{clipboard}}. */
  | { type: 'read-clipboard' };

export type OffscreenMessage =
  | { target: 'offscreen'; type: 'noise'; color: import('./types').Noise; volume: number }
  | { target: 'offscreen'; type: 'clipboard' };

export type MessageResult = { ok: true; count?: number } | { ok: false; error: string };

export function send(msg: Message): Promise<MessageResult> {
  return browser.runtime.sendMessage(msg) as Promise<MessageResult>;
}

export function getPaletteData(): Promise<PaletteData> {
  return browser.runtime.sendMessage({ type: 'palette-data' } satisfies Message) as Promise<PaletteData>;
}

export function runPaletteAction(action: PaletteAction, windowId?: number): Promise<MessageResult> {
  return send({ type: 'palette-run', action, windowId });
}
