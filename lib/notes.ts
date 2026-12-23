/** Sticky notes: which notes belong on a page, and the site access needed to show them there. */
import { hostOf, originsFor } from './domains';
import type { KansoData, Note } from './types';

/** Parameters that only say where a visitor came from. */
const TRACKING = /^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid|igshid)$/;

/** Sticky notes work on ordinary web pages only. */
export function canPin(url: string | undefined): url is string {
  return !!url && /^https?:/.test(url) && !!hostOf(url);
}

/** What identifies a page: no protocol, www, tracking parameters or in-page anchor. */
export function pageKey(url: string): string {
  const u = new URL(url);
  for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
  u.searchParams.sort();
  // Some apps keep the page's address after #.
  const route = /^#[!/]/.test(u.hash) ? u.hash : '';
  const query = u.searchParams.toString();
  return `${u.host.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${query && `?${query}`}${route}`;
}

/** Whether `host` is `site` or one of its subdomains. */
export function inSite(host: string, site: string): boolean {
  return !!site && (host === site || host.endsWith(`.${site}`));
}

/** The notes to show on a page. */
export function notesFor(notes: Note[], url: string | undefined): Note[] {
  if (!canPin(url)) return [];
  const host = hostOf(url);
  return notes.filter((n) => {
    if (!n.pin || !canPin(n.sourceUrl)) return false;
    return n.pin === 'site' ? inSite(host, hostOf(n.sourceUrl)) : pageKey(n.sourceUrl) === pageKey(url);
  });
}

/** Match patterns for the site of a note. Addresses like localhost and 127.0.0.1 have no subdomains. */
export function noteOrigins(url: string): string[] {
  const host = hostOf(url);
  return /^[\d.]+$/.test(host) || !host.includes('.') ? [`*://${host}/*`] : originsFor(host);
}

export async function canShowNotes(url: string): Promise<boolean> {
  return browser.permissions.contains({ origins: noteOrigins(url) }).catch(() => false);
}

/** Ask for access to the site of a note. Call it straight from a click, before any await: Firefox insists on that. */
export function requestNoteAccess(url: string): Promise<boolean> {
  return browser.permissions.request({ origins: noteOrigins(url) }).catch(() => false);
}

/** Sites with a note that shows on the page. */
export function noteSites(data: Pick<KansoData, 'notes'>): string[] {
  return data.notes.filter((n) => n.pin && canPin(n.sourceUrl)).map((n) => hostOf(n.sourceUrl));
}
