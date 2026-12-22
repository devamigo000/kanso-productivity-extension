/**
 * What Kanso can hide on each site. Settings lists these parts and entrypoints/feeds.ts applies them.
 * Selectors may need updates as the sites change. Prefer test ids, element names and links over class names or translated labels.
 */
export type FeedSite = 'youtube' | 'twitter' | 'linkedin' | 'tiktok' | 'instagram' | 'facebook' | 'reddit';

export interface FeedPart {
  label: string;
  /** Hidden as soon as the site is turned on, unless the user unticks it. */
  on: boolean;
  /** Hidden on every page of the site. */
  hide?: string[];
  /** A page that is itself a feed: `hide` applies only where `match` is true. */
  page?: { match: (path: string) => boolean; hide: string[]; /** Too small to need the "Feed hidden" notice. */ quiet?: boolean };
  /** Send a path somewhere else instead of hiding it. */
  redirect?: (path: string) => string | null;
}

export interface FeedSiteInfo {
  label: string;
  origins: string[];
  /** Hostnames the parts below were written for. Other subdomains (music, studio, business) are left alone. */
  host: RegExp;
  parts: Record<string, FeedPart>;
}

const at = (re: RegExp) => (path: string) => re.test(path);

export const FEED_SITES: Record<FeedSite, FeedSiteInfo> = {
  youtube: {
    label: 'YouTube',
    origins: ['*://*.youtube.com/*'],
    host: /^(www\.)?youtube\.com$/,
    parts: {
      home: {
        label: 'Home page recommendations',
        on: true,
        page: { match: at(/^\/$/), hide: ['ytd-browse[page-subtype="home"] #primary'] },
      },
      shorts: {
        label: 'Shorts (a Shorts link opens as a normal video)',
        on: true,
        hide: [
          'ytd-reel-shelf-renderer',
          'ytd-rich-shelf-renderer[is-shorts]',
          'grid-shelf-view-model:has(ytm-shorts-lockup-view-model)',
          'ytd-video-renderer:has(a[href^="/shorts/"])',
          'ytd-rich-item-renderer:has(a[href^="/shorts/"])',
          'ytd-mini-guide-entry-renderer:has(a[href^="/shorts"])',
          'ytd-guide-entry-renderer:has(a[title="Shorts"])',
        ],
        redirect: (path) => {
          const id = path.match(/^\/shorts\/([\w-]+)/)?.[1];
          return id ? `/watch?v=${id}` : null;
        },
      },
      related: {
        label: 'Suggested videos beside a video',
        on: true,
        hide: ['ytd-watch-next-secondary-results-renderer', '#related'],
      },
      endscreen: {
        label: 'Suggestions inside the player',
        on: true,
        hide: ['.ytp-endscreen-content', '.ytp-ce-element', '.ytp-fullscreen-grid'],
      },
      comments: { label: 'Comments', on: false, hide: ['ytd-comments', 'ytd-comments-entry-point-header-renderer'] },
    },
  },
  tiktok: {
    label: 'TikTok',
    origins: ['*://*.tiktok.com/*'],
    host: /^(www\.)?tiktok\.com$/,
    parts: {
      home: {
        label: 'For You feed',
        on: true,
        page: { match: at(/^\/(foryou\/?)?$/), hide: ['[id^="main-content"]'] },
      },
      explore: {
        label: 'Explore',
        on: true,
        hide: ['[data-e2e="nav-explore"]'],
        page: { match: at(/^\/explore(\/|$)/), hide: ['[id^="main-content"]'] },
      },
      following: {
        label: 'Following and Friends feeds',
        on: false,
        page: { match: at(/^\/(following|friends)\/?$/), hide: ['[id^="main-content"]'] },
      },
      live: {
        label: 'LIVE and Short Dramas links in the menu',
        on: false,
        hide: ['[data-e2e="nav-live"]', '[data-e2e="nav-short-drama"]'],
      },
    },
  },
  instagram: {
    label: 'Instagram',
    origins: ['*://*.instagram.com/*'],
    host: /^(www\.)?instagram\.com$/,
    parts: {
      home: {
        label: 'Home feed',
        on: true,
        page: { match: at(/^\/$/), hide: ['main article', 'main div:has(> article)'] },
      },
      reels: {
        label: 'Reels tab (a reel someone sends you still opens)',
        on: true,
        hide: ['a[href="/reels/"]'],
        page: { match: at(/^\/reels(\/|$)/), hide: ['main'] },
      },
      explore: {
        label: 'Explore',
        on: true,
        hide: ['a[href="/explore/"]'],
        page: { match: at(/^\/explore\/?$/), hide: ['main'] },
      },
      stories: {
        label: 'Stories',
        on: false,
        page: { match: at(/^\/$/), hide: ['main [data-pagelet="story_tray"]', 'main [role="menu"]:has(canvas)'], quiet: true },
      },
    },
  },
  facebook: {
    label: 'Facebook',
    origins: ['*://*.facebook.com/*'],
    host: /^(www\.|web\.)?facebook\.com$/,
    parts: {
      home: {
        label: 'Home feed',
        on: true,
        page: {
          match: at(/^\/(home\.php)?$/),
          hide: [
            '[role="main"] [role="feed"]',
            '[role="main"] [aria-posinset]',
            '[role="main"] div:has(> [aria-posinset])',
            '[data-pagelet^="FeedUnit"]',
          ],
        },
      },
      reels: {
        label: 'Reels tab (a reel someone sends you still opens)',
        on: true,
        hide: ['a[href^="/reel/?"]', 'a[href="/reel/"]', '[role="main"] [role="region"]:has(a[href^="/reel/"])'],
        page: { match: at(/^\/reels?\/?$/), hide: ['[role="main"]'] },
      },
      watch: {
        label: 'Video tab',
        on: true,
        hide: ['[role="navigation"] a[href^="/watch/?"]', '[role="navigation"] a[href="/watch/"]'],
      },
      stories: {
        label: 'Stories',
        on: false,
        page: {
          match: at(/^\/(home\.php)?$/),
          hide: ['[data-pagelet="Stories"]', '[role="main"] [role="region"]:has(a[href*="/stories/"])'],
          quiet: true,
        },
      },
    },
  },
  twitter: {
    label: 'X / Twitter',
    origins: ['*://*.x.com/*', '*://x.com/*', '*://*.twitter.com/*', '*://twitter.com/*'],
    host: /^(www\.|mobile\.)?(x|twitter)\.com$/,
    parts: {
      home: {
        label: 'Home timeline',
        on: true,
        page: { match: at(/^\/home\/?$/), hide: ['[data-testid="primaryColumn"] section[role="region"]'] },
      },
      trends: {
        label: 'Trends, news and who to follow',
        on: true,
        hide: [
          '[aria-label="Timeline: Trending now"]',
          '[aria-label="Who to follow"]',
          '[data-testid="sidebarColumn"] [aria-label$="trending"]',
          '[data-testid="sidebarColumn"] section:has([data-testid="trend"])',
          '[data-testid="news_sidebar"]',
        ],
      },
      explore: {
        label: 'Explore page (search still works)',
        on: false,
        page: { match: at(/^\/explore(\/|$)/), hide: ['[data-testid="primaryColumn"] section[role="region"]'] },
      },
    },
  },
  linkedin: {
    label: 'LinkedIn',
    origins: ['*://*.linkedin.com/*'],
    host: /^(www\.)?linkedin\.com$/,
    parts: {
      home: {
        label: 'Home feed',
        on: true,
        page: {
          // Not /feed/update/…, which is a single post.
          match: at(/^\/feed\/?$/),
          hide: [
            'main .scaffold-finite-scroll',
            'main [data-finite-scroll-hotkey-context="FEED"]',
            'main [data-testid="mainFeed"]',
            '.feed-shared-update-v2',
          ],
        },
      },
      news: {
        label: 'News and people to follow',
        on: true,
        hide: ['#feed-news-module', 'aside .feed-follows-module'],
      },
    },
  },
  reddit: {
    label: 'Reddit',
    origins: ['*://*.reddit.com/*'],
    host: /^((www|old|new|sh)\.)?reddit\.com$/,
    parts: {
      home: {
        label: 'Home feed',
        on: true,
        page: { match: at(/^\/((best|hot|new|top|rising)\/?)?$/), hide: ['shreddit-feed', '#siteTable'] },
      },
      popular: {
        label: 'Popular and All',
        on: true,
        page: { match: at(/^\/r\/(popular|all)(\/|$)/), hide: ['shreddit-feed', '#siteTable'] },
      },
      communities: {
        label: 'Feeds inside communities',
        on: false,
        page: {
          match: at(/^\/r\/(?!(?:popular|all)(?:\/|$))[^/]+(\/(best|hot|new|top|rising))?\/?$/),
          hide: ['shreddit-feed', '#siteTable'],
        },
      },
    },
  },
};

export const FEED_SITE_KEYS = Object.keys(FEED_SITES) as FeedSite[];

/** The user's choices, keyed "site.part". Only parts they changed are stored; the rest use the part's default. */
export type FeedParts = Record<string, boolean>;

export function partHidden(parts: FeedParts, site: FeedSite, part: string): boolean {
  return parts[`${site}.${part}`] ?? FEED_SITES[site].parts[part]?.on ?? false;
}

export function siteForHost(host: string): FeedSite | null {
  return FEED_SITE_KEYS.find((k) => FEED_SITES[k].host.test(host)) ?? null;
}

/** What to do on one page: where to send the user, or what to hide and whether the page itself is a hidden feed. */
export function rulesFor(site: FeedSite, parts: FeedParts, path: string) {
  const hide: string[] = [];
  let feedPage = false;
  let redirect: string | null = null;
  for (const [key, part] of Object.entries(FEED_SITES[site].parts)) {
    if (!partHidden(parts, site, key)) continue;
    hide.push(...(part.hide ?? []));
    redirect ??= part.redirect?.(path) ?? null;
    if (part.page?.match(path)) {
      hide.push(...part.page.hide);
      if (!part.page.quiet) feedPage = true;
    }
  }
  return { hide, feedPage, redirect };
}
