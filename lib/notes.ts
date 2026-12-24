/** Sticky notes: which notes belong on a page, and the site access needed to show them there. */
import { hostOf, originsFor } from './domains';
import { ALL_SITES } from './feeds';
import { isBlocking } from './focus';
import type { FocusState, KansoData, Note } from './types';

/** Parameters that only say where a visitor came from. */
const TRACKING = /^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid|igshid)$/;

/** Sticky notes work on ordinary web pages only. */
export function canPin(url: string | undefined): url is string {
  return !!url && /^https?:/.test(url) && !!hostOf(url);
}

const trimPath = (path: string) => path.replace(/\/+$/, '');

/** What identifies a page: no protocol, www, tracking parameters or in-page anchor. */
export function pageKey(url: string): string {
  const u = new URL(url);
  // The same video opens with different extras: a start time, a playlist, how it was found.
  const video = /(^|\.)youtube\.com$/.test(u.hostname) && u.pathname === '/watch';
  for (const key of [...u.searchParams.keys()]) if (video ? key !== 'v' : TRACKING.test(key)) u.searchParams.delete(key);
  u.searchParams.sort();
  // Some apps keep the page's address after #.
  const route = /^#[!/]/.test(u.hash) ? u.hash : '';
  const query = u.searchParams.toString();
  return `${video ? 'youtube.com' : u.host.replace(/^www\./, '')}${trimPath(u.pathname)}${query && `?${query}`}${route}`;
}

/** Whether `host` is `site` or one of its subdomains. */
export function inSite(host: string, site: string): boolean {
  return !!site && (host === site || host.endsWith(`.${site}`));
}

/** Turn "https://www.github.com/acme/app/?tab=1" into the place "github.com/acme/app". Returns null if invalid. */
export function normalizePlace(input: string): string | null {
  const s = input.trim();
  const address = /^[a-z]+:\/\//i.test(s) ? s : `https://${s}`;
  if (!s || /\s/.test(s) || !canPin(address)) return null;
  const u = new URL(address);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u.hostname) && u.hostname !== 'localhost') return null;
  return `${u.host.replace(/^www\./, '')}${trimPath(u.pathname)}`;
}

/** Places from a comma-separated list. null if one of them isn't an address. */
export function parsePlaces(text: string): string[] | null {
  const places = text.split(/[,\n]/).filter((p) => p.trim()).map(normalizePlace);
  return places.length && places.every((p) => p !== null) ? [...new Set(places)] : null;
}

/** The part of a site a page is in: its address without the last step. */
export function sectionOf(url: string): string {
  const u = new URL(url);
  return normalizePlace(`${u.host}${trimPath(u.pathname).replace(/\/[^/]*$/, '')}`) ?? hostOf(url);
}

/** Whether a page is at a place or below it. */
function atPlace(url: string, place: string): boolean {
  const normal = normalizePlace(place);
  if (!normal) return false;
  const u = new URL(url);
  const p = new URL(`https://${normal}`);
  if (p.port && p.port !== u.port) return false;
  const path = trimPath(p.pathname);
  return inSite(hostOf(url), p.hostname) && (!path || u.pathname === path || u.pathname.startsWith(`${path}/`));
}

/** The notes to show on a page. Without `focus`, notes for focus sessions count too. */
export function notesFor(notes: Note[], url: string | undefined, focus?: FocusState): Note[] {
  if (!canPin(url)) return [];
  return notes.filter((n) => {
    if (n.focusOnly && focus && !isBlocking(focus)) return false;
    if (n.pin === 'everywhere') return true;
    if (n.pin === 'places') return !!n.places?.some((p) => atPlace(url, p));
    if (!n.pin || !canPin(n.sourceUrl)) return false;
    return n.pin === 'site' ? inSite(hostOf(url), hostOf(n.sourceUrl)) : pageKey(n.sourceUrl) === pageKey(url);
  });
}

type Where = Pick<Note, 'pin' | 'places' | 'sourceUrl'>;

/** The sites a note shows on, for notes that don't show everywhere. */
export function noteSites({ pin, places = [], sourceUrl }: Where): string[] {
  if (pin === 'places') return [...new Set(places.map((p) => hostOf(`https://${p}`)).filter(Boolean))];
  return (pin === 'page' || pin === 'site') && canPin(sourceUrl) ? [hostOf(sourceUrl)] : [];
}

/** Match patterns for a site. Addresses like localhost and 127.0.0.1 have no subdomains. */
export function siteOrigins(host: string): string[] {
  return /^[\d.]+$/.test(host) || !host.includes('.') ? [`*://${host}/*`] : originsFor(host);
}

function noteOrigins(note: Where): string[] {
  return note.pin === 'everywhere' ? ALL_SITES : noteSites(note).flatMap(siteOrigins);
}

/** Whether Kanso may show notes on a page. */
export async function canShowNotes(url: string): Promise<boolean> {
  return browser.permissions.contains({ origins: siteOrigins(hostOf(url)) }).catch(() => false);
}

/** Whether Kanso may show a note everywhere it belongs. */
export async function hasNoteAccess(note: Where): Promise<boolean> {
  return browser.permissions.contains({ origins: noteOrigins(note) }).catch(() => false);
}

/** Ask for access to the sites of a note. Call it straight from a click, before any await: Firefox insists on that. */
export function requestNoteAccess(note: Where): Promise<boolean> {
  return browser.permissions.request({ origins: noteOrigins(note) }).catch(() => false);
}

/** Set while the user has hidden all sticky notes, until they show them again or the browser restarts. */
const HIDDEN_KEY = 'notesHidden';

export async function loadNotesHidden(): Promise<boolean> {
  return !!(await browser.storage.session.get(HIDDEN_KEY))[HIDDEN_KEY];
}

export async function setNotesHidden(hidden: boolean): Promise<void> {
  await browser.storage.session.set({ [HIDDEN_KEY]: hidden });
}

export function onNotesHidden(cb: (hidden: boolean) => void): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    if (area === 'session' && HIDDEN_KEY in changes) cb(!!changes[HIDDEN_KEY]!.newValue);
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

/** What decides which notes are on which pages, and how they look. */
export function notesState(data: KansoData, hidden: boolean): string {
  return JSON.stringify([data.notes.filter((n) => n.pin), data.settings.theme, data.focusState.isActive, isBlocking(data.focusState), hidden]);
}
