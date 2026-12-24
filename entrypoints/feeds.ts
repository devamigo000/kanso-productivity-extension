/**
 * Hides the distracting parts of social sites that the user picked in Settings, while search, watching and messaging keep working.
 * Registered at runtime only for sites the user turned on. What gets hidden is listed in lib/feedSites.ts.
 */
import { rulesFor, siteForHost } from '@/lib/feedSites';
import { SETTINGS_CHANGED, type FeedsHere, type Message } from '@/lib/messages';

/** Shown on a page that would otherwise look broken because its feed is gone. */
const NOTICE = `html > body::after {
  content: "Feed hidden by Kanso"; position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483647;
  padding: 6px 12px; border-radius: 999px; background: rgba(30, 41, 59, 0.9); color: #fff; font: 13px/1.4 system-ui, sans-serif; pointer-events: none; }`;

export default defineUnlistedScript(() => {
  const site = siteForHost(location.hostname);
  if (!site) return;

  const style = document.createElement('style');
  style.id = 'kanso-feed-style';
  let config: Partial<FeedsHere> | null = null;
  let lastPath = '';
  let hidden: string[] = [];

  const pauseIfHidden = (el: EventTarget | null) => {
    if (el instanceof HTMLMediaElement && !el.paused && hidden.some((s) => el.closest(s))) el.pause();
  };

  const apply = () => {
    lastPath = location.pathname;
    if (!config?.feedEradicator?.[site]) {
      hidden = [];
      style.remove();
      return;
    }
    const rules = rulesFor(site, config.feedParts ?? {}, location.pathname);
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

  // Asks for the feed settings alone. An error answer, as when signed out, has none and hides nothing.
  const load = async () => {
    config = (await browser.runtime.sendMessage({ type: 'feeds-here' } satisfies Message).catch(() => null)) as Partial<FeedsHere> | null;
    apply();
  };
  void load();
  browser.runtime.onMessage.addListener((msg: { type?: string }) => {
    if (msg?.type === SETTINGS_CHANGED) void load();
  });

  // These sites are single-page apps: watch for in-app navigation, and for the site dropping our style.
  setInterval(() => {
    if (location.pathname !== lastPath || (hidden.length && !style.isConnected)) apply();
  }, 400);
});
