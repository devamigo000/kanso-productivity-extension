/**
 * Hides algorithmic feeds on YouTube, X and LinkedIn while keeping search, watching and messaging working.
 * Registered at runtime only for sites the user turned on. Selectors may need updates as those sites change.
 */
import { loadUser, onUserChanged } from '@/lib/auth';
import { loadData, onDataChanged } from '@/lib/storage';
import type { FeedEradicator } from '@/lib/types';

type Site = keyof FeedEradicator;

const CSS: Record<Site, string> = {
  youtube: `
    html[data-kanso-home] ytd-browse[page-subtype="home"] #primary,
    html[data-kanso-home] ytd-browse[page-subtype="home"] ytd-rich-grid-renderer,
    ytd-watch-next-secondary-results-renderer, #related,
    ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts],
    .ytp-endscreen-content, .ytp-ce-element { display: none !important; }`,
  twitter: `
    html[data-kanso-home] [data-testid="primaryColumn"] section[role="region"],
    [aria-label="Timeline: Trending now"], [aria-label="Who to follow"],
    [data-testid="sidebarColumn"] [aria-label$="trending"] { display: none !important; }`,
  linkedin: `
    html[data-kanso-home] main .scaffold-finite-scroll,
    html[data-kanso-home] main [data-finite-scroll-hotkey-context="FEED"],
    html[data-kanso-home] .feed-shared-update-v2,
    aside .feed-follows-module, #feed-news-module { display: none !important; }`,
};

function siteFor(host: string): Site | null {
  if (host.endsWith('youtube.com')) return 'youtube';
  if (host === 'x.com' || host.endsWith('.x.com') || host.endsWith('twitter.com')) return 'twitter';
  if (host.endsWith('linkedin.com')) return 'linkedin';
  return null;
}

function isHome(site: Site, path: string): boolean {
  if (site === 'youtube') return path === '/' || path === '';
  if (site === 'twitter') return path === '/home';
  return path.startsWith('/feed');
}

export default defineUnlistedScript(() => {
  const site = siteFor(location.hostname);
  if (!site) return;

  const style = document.createElement('style');
  style.id = 'kanso-feed-style';
  style.textContent = CSS[site];
  let turnedOn = false;
  let signedIn = false;
  let lastPath = '';

  const apply = () => {
    const enabled = turnedOn && signedIn;
    if (enabled && !style.isConnected) (document.head ?? document.documentElement).append(style);
    if (!enabled) style.remove();
    const home = enabled && isHome(site, location.pathname);
    if (home) document.documentElement.setAttribute('data-kanso-home', '');
    else document.documentElement.removeAttribute('data-kanso-home');
  };

  loadData().then((d) => {
    turnedOn = d.focusConfig.feedEradicator[site];
    apply();
  });
  onDataChanged((d) => {
    turnedOn = d.focusConfig.feedEradicator[site];
    apply();
  });

  const setUser = (user: unknown) => {
    signedIn = !!user;
    apply();
  };
  loadUser().then(setUser);
  onUserChanged(setUser);

  // These sites are single-page apps: watch for in-app navigation.
  setInterval(() => {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      apply();
    }
  }, 400);
});
