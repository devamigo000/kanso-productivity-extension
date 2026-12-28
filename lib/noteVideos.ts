/** Which video each time in a note belongs to, so that a time never moves another video. */
import { canPin, pageKey } from './notes';
import type { Note, NoteVideo } from './types';
import { VIDEO_TIME, type PageVideo } from './video';

/** A video a time was taken from, before the time has its place in a note. */
export type TakenTime = Pick<NoteVideo, 'time' | 'url' | 'title'>;

/** The video of one time in a note. `typed`: nobody took it from a player, so it is only probably a time in the video. */
export interface TimeLink {
  url: string;
  title?: string;
  typed?: true;
}

/** The id of the YouTube video at an address, however the address is written. */
export function youtubeId(url: string | undefined): string | null {
  if (!url || !URL.canParse(url)) return null;
  const u = new URL(url);
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const [first, second] = u.pathname.split('/').filter(Boolean);
  let id: string | null | undefined;
  if (host === 'youtu.be') id = first;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = first === 'watch' ? u.searchParams.get('v') : ['shorts', 'live', 'embed', 'v'].includes(first ?? '') ? second : null;
  }
  return id && /^[\w-]{6,20}$/.test(id) ? id : null;
}

/** Whether to offer a video's time for a note. Other sites have videos nobody takes notes on, such as WhatsApp's status clips. */
export const offersTime = (video: PageVideo | null | undefined): video is PageVideo => !!video && !!youtubeId(video.url);

export const onYoutube = (url: string) => /(^|\.)(youtube\.com|youtu\.be)$/.test(new URL(url).hostname);

/** What identifies a video. Two addresses of the same video give the same key. */
export function videoKey(url: string): string {
  const id = youtubeId(url);
  return id ? `youtube:${id}` : pageKey(url);
}

/** The address that opens a video at a moment. Only YouTube's is known; other sites open at their page. */
export function videoAt(url: string, seconds: number): string {
  const id = youtubeId(url);
  return id ? `https://www.youtube.com/watch?v=${id}&t=${Math.floor(seconds)}s` : url;
}

/** Every time in a text with the line it is on, in order. */
export function timesIn(content: string): { time: string; line: string }[] {
  return content.split('\n').flatMap((line) => [...line.matchAll(VIDEO_TIME)].map((m) => ({ time: m[0], line })));
}

const recorded = (videos: NoteVideo[] | undefined, index: number, time: string) => videos?.find((v) => v.index === index && v.time === time);

/** The video of each time in a note, in the order of the text. null where it isn't known. */
export function timeLinks({ content, videos, sourceUrl }: Pick<Note, 'content' | 'videos' | 'sourceUrl'>): (TimeLink | null)[] {
  // YouTube's home or a playlist says nothing about which video was playing.
  let last: TimeLink | null = canPin(sourceUrl) && (youtubeId(sourceUrl) || !onYoutube(sourceUrl)) ? { url: sourceUrl } : null;
  return timesIn(content).map(({ time }, index) => {
    const video = recorded(videos, index, time);
    if (!video) return last && { ...last, typed: true };
    last = { url: video.url, title: video.title };
    return last;
  });
}

/** Work out which video each time belongs to after a note's text changed. `taken`: the times added from a player since. */
export function keepVideos(before: Pick<Note, 'content' | 'videos'>, content: string, taken: TakenTime[] = []): NoteVideo[] | undefined {
  const old = timesIn(before.content).map((t, index) => ({ ...t, video: recorded(before.videos, index, t.time) }));
  const now = timesIn(content);
  const found: (TakenTime | undefined)[] = now.map(() => undefined);
  const settled = now.map(() => false);
  const match = (same: (t: { time: string; line: string }, o: { time: string; line: string }) => boolean) =>
    now.forEach((t, i) => {
      const at = settled[i] ? -1 : old.findIndex((o) => same(t, o));
      if (at < 0) return;
      found[i] = old.splice(at, 1)[0]!.video;
      settled[i] = true;
    });
  // Lines that didn't change keep their video, even if others were moved or deleted.
  match((t, o) => t.time === o.time && t.line === o.line);
  // New times go at the end of the text, so the last one there is the last one taken.
  for (const video of [...taken].reverse()) {
    const at = now.findLastIndex((t, i) => !settled[i] && t.time === video.time);
    if (at < 0) continue;
    found[at] = video;
    settled[at] = true;
  }
  match((t, o) => t.time === o.time);
  const videos = now.flatMap(({ time }, index) => {
    const video = found[index];
    return video ? [{ index, time, url: video.url, title: video.title }] : [];
  });
  return videos.length ? videos : undefined;
}
