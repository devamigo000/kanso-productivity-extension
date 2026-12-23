import { originsFor } from './domains';
import { ALL_SITES } from './feeds';
import { FEED_SITE_KEYS, FEED_SITES } from './feedSites';
import { inSite, noteSites } from './notes';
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

/** Give up the access a note had, once it is deleted or shows somewhere else. */
export async function releaseNoteAccess(before: Note): Promise<void> {
  if (before.pin === 'everywhere') {
    if (!needsAllSites(await loadData())) await browser.permissions.remove({ origins: ALL_SITES }).catch(() => {});
    return;
  }
  for (const site of noteSites(before)) await releaseAccess(site);
}
