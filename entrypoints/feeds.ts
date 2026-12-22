/**
 * Hides the distracting parts of social sites that the user picked in Settings, while search, watching and messaging keep working.
 * Registered at runtime only for sites the user turned on. What gets hidden is listed in lib/feedSites.ts.
 */
import { loadUser, onUserChanged } from '@/lib/auth';
import { rulesFor, siteForHost } from '@/lib/feedSites';
import { loadData, onDataChanged } from '@/lib/storage';
import type { KansoData } from '@/lib/types';

/** Shown on a page that would otherwise look broken because its feed is gone. */
const NOTICE = `html > body::after {
  content: "Feed hidden by Kanso"; position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483647;
  padding: 6px 12px; border-radius: 999px; background: rgba(30, 41, 59, 0.9); color: #fff; font: 13px/1.4 system-ui, sans-serif; pointer-events: none; }`;

export default defineUnlistedScript(() => {
  const site = siteForHost(location.hostname);
  if (!site) return;

  const style = document.createElement('style');
  style.id = 'kanso-feed-style';
  let config: KansoData['focusConfig'] | null = null;
  let signedIn = false;
  let lastPath = '';
  let hidden: string[] = [];

  const pauseIfHidden = (el: EventTarget | null) => {
    if (el instanceof HTMLMediaElement && !el.paused && hidden.some((s) => el.closest(s))) el.pause();
  };

  const apply = () => {
    lastPath = location.pathname;
    if (!config?.feedEradicator[site] || !signedIn) {
      hidden = [];
      style.remove();
      return;
    }
    const rules = rulesFor(site, config.feedParts, location.pathname);
    if (rules.redirect) {
      location.replace(rules.redirect);
      return;
    }
    hidden = rules.hide;
    // One rule per selector, so a selector the browser can't read doesn't cancel the others.
    const css = hidden.map((s) => `${s} { display: none !important; }`).join('\n') + (rules.feedPage ? NOTICE : '');
    if (style.textContent !== css) style.textContent = css;
    if (!style.isConnected) (document.head ?? document.documentElement).append(style);
    document.querySelectorAll('video, audio').forEach(pauseIfHidden);
  };

  // A hidden video would still play its sound.
  document.addEventListener('play', (e) => pauseIfHidden(e.target), true);

  const setData = (d: KansoData) => {
    config = d.focusConfig;
    apply();
  };
  loadData().then(setData);
  onDataChanged(setData);

  const setUser = (user: unknown) => {
    signedIn = !!user;
    apply();
  };
  loadUser().then(setUser);
  onUserChanged(setUser);

  // These sites are single-page apps: watch for in-app navigation, and for the site dropping our style.
  setInterval(() => {
    if (location.pathname !== lastPath || (hidden.length && !style.isConnected)) apply();
  }, 400);
});
