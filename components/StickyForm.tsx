import { useEffect, useRef, useState } from 'react';
import { addNote } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import type { NoteColor } from '@/lib/noteColors';
import { requestNoteAccess } from '@/lib/notes';
import { useKanso } from '@/lib/store';
import { formatVideoTime, videoSeconds } from '@/lib/video';
import { formatWhen } from '@/lib/when';
import { ChecklistButton, ColorField, WhereField, type Where } from './NoteFields';
import { WhenPicker } from './WhenPicker';
import { Button, inputClass } from './ui';

/** The time of the video in a tab. Nothing if it has none, or if the browser doesn't let Kanso look at the page. */
async function readVideoTime(tabId: number): Promise<string | undefined> {
  const [found] = await browser.scripting.executeScript({ target: { tabId }, func: videoSeconds }).catch(() => []);
  return typeof found?.result === 'number' ? formatVideoTime(found.result) : undefined;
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
  const [videoTime, setVideoTime] = useState<string>();
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (tabId !== undefined) void readVideoTime(tabId).then(setVideoTime);
  }, [tabId]);

  const ready = !!content.trim() && (where.pin !== 'places' || !!where.places?.length);
  const save = async () => {
    if (!ready) return;
    const note = { content: content.trim(), sourceUrl: url, ...where, color, focusOnly: focusOnly || undefined, remindAt };
    // Asked first but not waited for: the note is safe even if the browser closes the popup to ask.
    const access = requestNoteAccess(note);
    await update((d) => addNote(d, note));
    onSaved(await access);
  };
  const addVideoTime = () => {
    setContent(`${content && !content.endsWith('\n') ? `${content}\n` : content}${videoTime} `);
    area.current?.focus();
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
            <Button size="sm" variant="ghost" onClick={addVideoTime} title="Add the time the video is at">
              ▶ Add {videoTime}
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
