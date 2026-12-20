import type { FeedEradicator, KansoData } from './types';

export const FEED_SITES: Record<keyof FeedEradicator, { label: string; origins: string[] }> = {
  youtube: { label: 'YouTube', origins: ['*://*.youtube.com/*'] },
  twitter: { label: 'X / Twitter', origins: ['*://*.x.com/*', '*://x.com/*', '*://*.twitter.com/*', '*://twitter.com/*'] },
  linkedin: { label: 'LinkedIn', origins: ['*://*.linkedin.com/*'] },
};

const FEED_SCRIPT_ID = 'kanso-feeds';
const SNIPPET_SCRIPT_ID = 'kanso-snippets';
export const ALL_SITES = ['<all_urls>'];

async function setRegistration(id: string, script: Parameters<typeof browser.scripting.registerContentScripts>[0][number] | null) {
  const existing = await browser.scripting.getRegisteredContentScripts({ ids: [id] });
  if (existing.length) await browser.scripting.unregisterContentScripts({ ids: [id] });
  if (script) await browser.scripting.registerContentScripts([script]);
}

/** Register the feed-hiding script on the sites the user turned on and granted access to. */
export async function syncFeedScript(data: KansoData) {
  const matches: string[] = [];
  for (const [key, site] of Object.entries(FEED_SITES) as [keyof FeedEradicator, (typeof FEED_SITES)['youtube']][]) {
    if (!data.focusConfig.feedEradicator[key]) continue;
    if (await browser.permissions.contains({ origins: site.origins })) matches.push(...site.origins);
  }
  await setRegistration(
    FEED_SCRIPT_ID,
    matches.length ? { id: FEED_SCRIPT_ID, js: ['feeds.js'], matches, runAt: 'document_start', allFrames: false } : null,
  );
}

/** Register the snippet expander on all sites when snippets are on and the user granted access. */
export async function syncSnippetScript(data: KansoData) {
  const on = data.settings.snippetsEnabled && (await browser.permissions.contains({ origins: ALL_SITES }));
  await setRegistration(
    SNIPPET_SCRIPT_ID,
    on ? { id: SNIPPET_SCRIPT_ID, js: ['snippets.js'], matches: ALL_SITES, runAt: 'document_idle', allFrames: true } : null,
  );
}
