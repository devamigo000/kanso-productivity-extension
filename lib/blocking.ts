import { isBlocking } from './focus';
import { originsFor } from './domains';
import { runningSchedules } from './schedule';
import { soundTabId } from './soundWindow';
import type { KansoData } from './types';

const blockedPage = (domain: string) => `/blocked.html?site=${domain}` as const;

/** The listed sites blocked right now, and a key for the focus session or schedules behind that. */
export function activeBlocks(data: KansoData, now = Date.now()): { reason: string; domains: string[] } | null {
  const running = runningSchedules(data.focusConfig, now);
  const focus = isBlocking(data.focusState, now);
  if (!focus && !running.length) return null;
  const reasons = running.map((r) => `schedule-${r.schedule.id}-${r.end}`);
  if (focus) reasons.push(`focus-${data.focusState.endTime}`);
  return {
    reason: reasons.join(' '),
    domains: focus ? data.focusConfig.blocklist : [...new Set(running.flatMap((r) => r.sites))],
  };
}

/** Every domain that should be blocked right now: the blocklist during focus, each running schedule's sites, plus sites over their daily budget. */
export function domainsToBlock(data: KansoData, exhausted: string[]): string[] {
  return [...new Set([...exhausted, ...(activeBlocks(data)?.domains ?? [])])];
}

/**
 * Make Chrome's dynamic rules match `domains` (blocked) and `paused` (shown the pause page first).
 * Sites the user granted access to are redirected to Kanso's page; others are blocked outright
 * (Chrome only allows redirects with host access). For the same reason a site without access can't be paused.
 */
export async function syncBlockRules(domains: string[], paused: string[]): Promise<void> {
  const existing = await browser.declarativeNetRequest.getDynamicRules();
  const addRules: Parameters<typeof browser.declarativeNetRequest.updateDynamicRules>[0]['addRules'] = [];
  let id = 1;
  for (const domain of domains) {
    const canRedirect = await browser.permissions.contains({ origins: originsFor(domain) });
    addRules.push({
      id: id++,
      priority: 2,
      action: canRedirect ? { type: 'redirect', redirect: { extensionPath: blockedPage(domain) } } : { type: 'block' },
      condition: { requestDomains: [domain], resourceTypes: ['main_frame'] },
    });
  }
  for (const domain of paused) {
    if (!(await browser.permissions.contains({ origins: originsFor(domain) }))) continue;
    addRules.push({
      id: id++,
      priority: 1,
      // The address goes after # so the pause page can open it.
      action: { type: 'redirect', redirect: { regexSubstitution: `${browser.runtime.getURL('/pause.html')}#\\0` } },
      condition: { regexFilter: '^https?://.*', requestDomains: [domain], resourceTypes: ['main_frame'] },
    });
  }
  await browser.declarativeNetRequest.updateDynamicRules({ removeRuleIds: existing.map((r) => r.id), addRules });
}

/** Send open tabs on any of `domains` to the blocked page. */
export async function redirectOpenTabs(domains: string[]): Promise<void> {
  if (!domains.length) return;
  const tabs = await browser.tabs.query({});
  const soundTab = await soundTabId();
  for (const tab of tabs) {
    if (!tab.id || !tab.url || tab.id === soundTab) continue;
    let host = '';
    try {
      host = new URL(tab.url).hostname;
    } catch {
      continue;
    }
    const domain = domains.find((d) => host === d || host.endsWith(`.${d}`));
    if (domain) {
      await browser.tabs.update(tab.id, { url: browser.runtime.getURL(blockedPage(domain)) });
    }
  }
}
