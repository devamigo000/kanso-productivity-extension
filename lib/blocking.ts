import { isBlocking } from './focus';
import { originsFor } from './domains';
import type { KansoData } from './types';

const BLOCKED_PAGE = '/blocked.html';

/** Every domain that should be blocked right now: the focus blocklist during focus, plus sites over their daily budget. */
export function domainsToBlock(data: KansoData, exhausted: string[]): string[] {
  const set = new Set(exhausted);
  if (isBlocking(data.focusState)) for (const d of data.focusConfig.blocklist) set.add(d);
  return [...set];
}

/**
 * Make Chrome's dynamic blocking rules match `domains`.
 * Sites the user granted access to are redirected to Kanso's page; others are blocked outright
 * (Chrome only allows redirects with host access).
 */
export async function syncBlockRules(domains: string[]): Promise<void> {
  const existing = await browser.declarativeNetRequest.getDynamicRules();
  const addRules: Parameters<typeof browser.declarativeNetRequest.updateDynamicRules>[0]['addRules'] = [];
  let id = 1;
  for (const domain of domains) {
    const canRedirect = await browser.permissions.contains({ origins: originsFor(domain) });
    addRules.push({
      id: id++,
      priority: 1,
      action: canRedirect ? { type: 'redirect', redirect: { extensionPath: BLOCKED_PAGE } } : { type: 'block' },
      condition: { requestDomains: [domain], resourceTypes: ['main_frame'] },
    });
  }
  await browser.declarativeNetRequest.updateDynamicRules({ removeRuleIds: existing.map((r) => r.id), addRules });
}

/** Send open tabs on any of `domains` to the blocked page. */
export async function redirectOpenTabs(domains: string[]): Promise<void> {
  if (!domains.length) return;
  const tabs = await browser.tabs.query({});
  for (const tab of tabs) {
    if (!tab.id || !tab.url) continue;
    let host = '';
    try {
      host = new URL(tab.url).hostname;
    } catch {
      continue;
    }
    if (domains.some((d) => host === d || host.endsWith(`.${d}`))) {
      await browser.tabs.update(tab.id, { url: browser.runtime.getURL(BLOCKED_PAGE) });
    }
  }
}
