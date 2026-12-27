/** Times in notes on pages with a video, such as 12:34 or 1:02:03. */
export const VIDEO_TIME = /\b(?:\d{1,2}:[0-5]\d:[0-5]\d|\d{1,3}:[0-5]\d)\b/g;

export function parseVideoTime(text: string): number {
  return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

export function formatVideoTime(seconds: number): string {
  const s = Math.floor(seconds);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor(s / 60) % 60;
  return hours ? `${hours}:${pad(minutes)}:${pad(s % 60)}` : `${minutes}:${pad(s % 60)}`;
}

/** Add a line for a moment in the video to a note, ready to write what happens there. */
export function addVideoLine(text: string, seconds: number): string {
  return `${text}${!text || text.endsWith('\n') ? '' : '\n'}${formatVideoTime(seconds)} `;
}

/** How often to look at a playing video, so the time shown keeps up with it. */
export const VIDEO_TICK_MS = 250;

/** The video the user is watching on a page. */
export interface PageVideo {
  seconds: number;
  /** null for a live stream. */
  duration: number | null;
  /** The address of this video, which isn't always the page's: YouTube's small player stays open on other pages. */
  url: string;
  title: string;
  /** An advert is playing in its place, so `seconds` and `duration` are the advert's. */
  ad: boolean;
}

/**
 * Finds the video of a page and, with `seekTo`, moves it there unless an advert is playing. Runs in the card on a page
 * and, sent there by the popup or the background worker, inside the page itself, so it can't use anything from this file.
 */
export function pageVideo(seekTo?: number): PageVideo | null {
  const biggest = (videos: Iterable<HTMLVideoElement>) =>
    [...videos].filter((v) => v.duration > 0 && v.clientWidth > 0).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  let video: HTMLVideoElement | undefined;
  let url = location.href;
  let title = document.title.replace(/^\(\d+\) /, '').replace(/ - YouTube$/, '');
  let ad = false;
  if (/(^|\.)youtube\.com$/.test(location.hostname)) {
    const idOf = (address: string) => {
      const u = new URL(address, location.href);
      return u.pathname === '/watch' ? u.searchParams.get('v') : (/^\/(?:shorts|live|embed)\/([\w-]+)/.exec(u.pathname)?.[1] ?? null);
    };
    const shorts = location.pathname.startsWith('/shorts/');
    const player = document.querySelector(shorts ? '#shorts-player' : '#movie_player');
    // Previews play when the pointer is on a video in a list. They are never the one being watched.
    video = biggest(player ? player.querySelectorAll('video') : [...document.querySelectorAll('video')].filter((v) => !v.closest('#inline-preview-player, ytd-video-preview')));
    let id = idOf(location.href);
    const link = id ? null : player?.querySelector<HTMLAnchorElement>('a.ytp-title-link[href]');
    if (link) {
      id = idOf(link.href);
      title = link.textContent.trim();
    }
    if (!id) return null;
    url = `https://www.youtube.com/watch?v=${id}`;
    ad = !!player?.matches('.ad-showing, .ad-interrupting');
  } else video = biggest(document.querySelectorAll('video'));
  if (!video) return null;
  if (seekTo !== undefined && !ad) video.currentTime = seekTo;
  return {
    seconds: video.currentTime,
    duration: Number.isFinite(video.duration) ? video.duration : null,
    url,
    title,
    ad,
  };
}
