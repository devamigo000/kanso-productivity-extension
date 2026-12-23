import { originsFor } from './domains';
import { FEED_SITE_KEYS, FEED_SITES } from './feedSites';
import { inSite, noteSites } from './notes';
import { loadData } from './storage';

/** Give up access to a site, unless blocking, time limits, the pause page, feed hiding or a sticky note still needs it. */
export async function releaseAccess(site: string): Promise<void> {
  if (!site) return;
  const data = await loadData();
  const { blocklist, pauseSites, dailyBudgets, feedEradicator } = data.focusConfig;
  // A subdomain may have been covered by this site's access.
  if ([...blocklist, ...pauseSites, ...Object.keys(dailyBudgets), ...noteSites(data)].some((s) => inSite(s, site))) return;
  const origins = originsFor(site);
  if (FEED_SITE_KEYS.some((k) => feedEradicator[k] && FEED_SITES[k].origins.some((o) => origins.includes(o)))) return;
  await browser.permissions.remove({ origins }).catch(() => {});
}
