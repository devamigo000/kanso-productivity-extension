/**
 * Who may ask the background worker for what. Kanso's scripts also run inside other people's pages, and the browser
 * tells content scripts and Kanso's own pages apart only by their sender, so everything a page could reach is listed here.
 */
import { notesFor } from './notes';
import type { Message } from './messages';
import type { Note } from './types';

type Sender = Browser.runtime.MessageSender;

/** What the scripts Kanso runs inside web pages may ask for. Everything else is for Kanso's own pages. */
const FROM_PAGES: Message['type'][] = [
  'snippets-here',
  'feeds-here',
  'notes-here',
  'edit-note',
  'add-note-here',
  'tick-note',
  'move-note',
  'minimize-note',
  'delete-note',
  'open-video',
  'palette-data',
  'palette-run',
  'read-clipboard',
];

/** Whether a message comes from one of Kanso's own pages, such as the popup or Settings. */
export function isOwnPage(sender: Sender): boolean {
  return !!sender.url?.startsWith(browser.runtime.getURL('/'));
}

export function mayAsk(type: Message['type'], sender: Sender): boolean {
  return isOwnPage(sender) || (sender.tab !== undefined && FROM_PAGES.includes(type));
}

/** The note with this id, if the page asking about it is one the note shows on. Kanso's own pages may use any note. */
export async function noteForSender(notes: Note[], id: string, sender: Sender): Promise<Note | undefined> {
  if (isOwnPage(sender)) return notes.find((n) => n.id === id);
  if (sender.tab?.id === undefined || sender.frameId !== 0) return undefined;
  // The tab's address is newer than the sender's when an app changes its page.
  const { url } = await browser.tabs.get(sender.tab.id);
  return notesFor(notes, url).find((n) => n.id === id);
}

/** Tab id -> the site the user opened the palette on there. */
type PaletteGrants = Record<number, string>;

const GRANTS_KEY = 'paletteGrants';

const siteOf = (url: string | undefined) => (url && URL.canParse(url) ? new URL(url).origin : '');

async function loadGrants(): Promise<PaletteGrants> {
  return ((await browser.storage.session.get(GRANTS_KEY))[GRANTS_KEY] as PaletteGrants | undefined) ?? {};
}

/** The palette lists all of the user's data, so a page gets it only after the user pressed the shortcut there. */
export async function allowPalette(tab: Browser.tabs.Tab): Promise<void> {
  if (tab.id === undefined) return;
  await browser.storage.session.set({ [GRANTS_KEY]: { ...(await loadGrants()), [tab.id]: siteOf(tab.url) } });
}

export async function endPalette(tabId: number): Promise<void> {
  const { [tabId]: ended, ...rest } = await loadGrants();
  if (ended !== undefined) await browser.storage.session.set({ [GRANTS_KEY]: rest });
}

export async function paletteAllowed(sender: Sender): Promise<boolean> {
  if (isOwnPage(sender)) return true;
  if (sender.tab?.id === undefined || sender.frameId !== 0) return false;
  return (await loadGrants())[sender.tab.id] === siteOf(sender.url);
}
