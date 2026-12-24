import { originsFor } from './domains';
import { ALL_SITES } from './feeds';
import { FEED_SITE_KEYS, FEED_SITES, type FeedSite } from './feedSites';
import { inSite, noteSites, siteOrigins } from './notes';
import { loadData } from './storage';
import type { KansoData, Note } from './types';

/** Snippets and notes that show everywhere use access to all sites. */
const needsAllSites = (data: KansoData) => data.settings.snippetsEnabled || data.notes.some((n) => n.pin === 'everywhere');

/** Give up access to a site, unless blocking, time limits, the pause page, feed hiding or a sticky note still needs it. */
export async function releaseAccess(site: string): Promise<void> {
  if (!site) return;
  const data = await loadData();
  if (needsAllSites(data)) return;
  const { blocklist, pauseSites, dailyBudgets, feedEradicator } = data.focusConfig;
  // A subdomain may have been covered by this site's access.
  if ([...blocklist, ...pauseSites, ...Object.keys(dailyBudgets), ...data.notes.flatMap(noteSites)].some((s) => inSite(s, site))) return;
  const origins = originsFor(site);
  if (FEED_SITE_KEYS.some((k) => feedEradicator[k] && FEED_SITES[k].origins.some((o) => origins.includes(o)))) return;
  await browser.permissions.remove({ origins }).catch(() => {});
}

/** Give up the access a site's feed hiding had, once it is turned off. */
export async function releaseFeedAccess(key: FeedSite): Promise<void> {
  const sites = FEED_SITES[key].origins.map((o) => o.replace(/^\*:\/\/(\*\.)?/, '').replace(/\/\*$/, ''));
  for (const site of new Set(sites)) await releaseAccess(site);
}

/**
 * Give up access to all sites, once snippets are off and no note shows everywhere. Sites added meanwhile may have been
 * covered by it without a permission of their own, and asking again needs a click, so then it stays.
 */
export async function releaseAllSites(): Promise<void> {
  const data = await loadData();
  if (needsAllSites(data)) return;
  const { blocklist, pauseSites, feedEradicator } = data.focusConfig;
  const needed = [
    ...[...blocklist, ...pauseSites, ...data.notes.flatMap(noteSites)].flatMap(siteOrigins),
    ...FEED_SITE_KEYS.filter((k) => feedEradicator[k]).flatMap((k) => FEED_SITES[k].origins),
  ];
  const { origins = [] } = await browser.permissions.getAll();
  if (needed.every((o) => origins.includes(o))) await browser.permissions.remove({ origins: ALL_SITES }).catch(() => {});
}

/** Give up the access a note had, once it is deleted or shows somewhere else. */
export async function releaseNoteAccess(before: Note): Promise<void> {
  if (before.pin === 'everywhere') return releaseAllSites();
  for (const site of noteSites(before)) await releaseAccess(site);
}
