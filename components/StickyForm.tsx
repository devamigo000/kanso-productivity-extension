import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { addNote } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import type { NoteColor } from '@/lib/noteColors';
import { offersTime, type TakenTime } from '@/lib/noteVideos';
import { requestNoteAccess } from '@/lib/notes';
import { useKanso } from '@/lib/store';
import { addVideoLine, formatVideoTime, pageVideo, VIDEO_TICK_MS, type PageVideo } from '@/lib/video';
import { formatWhen } from '@/lib/when';
import { Icon } from './Icon';
import { ChecklistButton, ColorField, WhereField, type Where } from './NoteFields';
import { WhenPicker } from './WhenPicker';
import { Button, inputClass } from './ui';

/** The YouTube video in a tab. null if it has none or an advert is playing, or if the browser doesn't let Kanso look at the page. */
async function readVideo(tabId: number): Promise<PageVideo | null> {
  const [found] = await browser.scripting.executeScript({ target: { tabId }, func: pageVideo }).catch(() => []);
  const video = found?.result as PageVideo | null | undefined;
  return offersTime(video) && !video.ad ? video : null;
}

/** The time of the video in a tab, kept up to date while it plays. */
function useVideoTime(tabId: number | undefined): string | undefined {
  const [time, setTime] = useState<string>();
  useEffect(() => {
    if (tabId === undefined) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      const seconds = (await readVideo(tabId))?.seconds;
      if (stopped) return;
      setTime(seconds === undefined ? undefined : formatVideoTime(seconds));
      // A video can still appear, but there's no hurry until it does.
      timer = setTimeout(tick, seconds === undefined ? 1000 : VIDEO_TICK_MS);
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
      setTime(undefined);
    };
  }, [tabId]);
  return time;
}

interface StickyFormProps {
  /** The page the note is about. Without one it can go on chosen sites or everywhere. */
  url?: string;
  tabId?: number;
  draft?: string;
  /** Gets whether Kanso may show the note on its pages. */
  onSaved: (shown: boolean) => void;
}

export function StickyForm({ url, tabId, draft = '', onSaved }: StickyFormProps) {
  const update = useKanso((s) => s.update);
  const [content, setContent] = useState(draft);
  const [where, setWhere] = useState<Where>({ pin: url ? 'page' : 'everywhere' });
  const [color, setColor] = useState<NoteColor>();
  const [focusOnly, setFocusOnly] = useState(false);
  const [remindAt, setRemindAt] = useState<number>();
  const videoTime = useVideoTime(tabId);
  /** The times added from videos. */
  const taken = useRef<TakenTime[]>([]);
  const area = useRef<HTMLTextAreaElement>(null);

  const ready = !!content.trim() && (where.pin !== 'places' || !!where.places?.length);
  const save = async () => {
    if (!ready) return;
    const note = { content: content.trim(), sourceUrl: url, ...where, color, focusOnly: focusOnly || undefined, remindAt };
    // Asked first but not waited for: the note is safe even if the browser closes the popup to ask.
    const access = requestNoteAccess(note);
    await update((d) => addNote(d, note, taken.current));
    taken.current = [];
    // Saved, so a second press while the browser asks can't add it again.
    setContent('');
    onSaved(await access);
  };
  const addVideoTime = async () => {
    // Read again, so the line gets the moment of the click.
    const video = tabId === undefined ? null : await readVideo(tabId);
    const box = area.current;
    if (!video || !box) return;
    taken.current.push({ time: formatVideoTime(video.seconds), url: video.url, title: video.title });
    flushSync(() => setContent((text) => addVideoLine(text, video.seconds)));
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
    box.scrollTop = box.scrollHeight;
  };

  return (
    <div className="flex flex-col gap-2">
      <textarea
        ref={area}
        className={`${inputClass} min-h-20 resize-y`}
        placeholder={`${url ? `A note for ${hostOf(url)}` : 'A note to keep in view'}. Ctrl+Enter to save.`}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && save()}
        aria-label="Sticky note"
        autoFocus
      />
      <div className="flex flex-wrap items-center gap-1">
        <ColorField color={color} onChange={setColor} />
        <span className="ml-auto flex">
          {videoTime && (
            <Button size="sm" variant="ghost" className="tabular-nums" onClick={addVideoTime} aria-label="Add a line with the video's time" title="Add a line with the video's time">
              <Icon name="play" filled className="size-3" /> Add {videoTime}
            </Button>
          )}
          <ChecklistButton text={content} onChange={setContent} />
        </span>
      </div>
      <WhereField url={url} where={where} onChange={setWhere} />
      <label className="flex items-center gap-1.5 text-xs text-muted">
        <input type="checkbox" checked={focusOnly} onChange={(e) => setFocusOnly(e.target.checked)} className="accent-[var(--k-accent)]" />
        Only during focus sessions
      </label>
      {remindAt ? (
        <p className="flex items-center justify-between text-xs text-muted">
          Reminder: {formatWhen(remindAt)}
          <button type="button" className="text-accent hover:underline" onClick={() => setRemindAt(undefined)}>
            Remove reminder
          </button>
        </p>
      ) : (
        <WhenPicker label="Remind me… (optional)" onPick={setRemindAt} />
      )}
      <Button variant="primary" onClick={save} disabled={!ready}>
        Save sticky note
      </Button>
    </div>
  );
}
