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

/** The page's biggest video, which is the one the user is watching. */
export function mainVideo(): HTMLVideoElement | undefined {
  return [...document.querySelectorAll('video')]
    .filter((v) => v.duration > 0 && v.clientWidth > 0)
    .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
}

/** Where the main video of a page is, in seconds. It runs inside the page, so it can't use anything from this file. */
export function videoSeconds(): number | null {
  const videos = [...document.querySelectorAll('video')].filter((v) => v.duration > 0 && v.clientWidth > 0);
  videos.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
  return videos[0]?.currentTime ?? null;
}
