import { useState } from 'react';
import { addNote } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import { requestNoteAccess } from '@/lib/notes';
import { useKanso } from '@/lib/store';
import type { Note } from '@/lib/types';
import { formatWhen } from '@/lib/when';
import { WhenPicker } from './WhenPicker';
import { Button, inputClass } from './ui';

/** Write a note that shows when the user comes back to `url`. `onSaved` gets whether Kanso may show it on the page. */
export function StickyForm({ url, draft = '', onSaved }: { url: string; draft?: string; onSaved: (shown: boolean) => void }) {
  const update = useKanso((s) => s.update);
  const [content, setContent] = useState(draft);
  const [pin, setPin] = useState<NonNullable<Note['pin']>>('page');
  const [remindAt, setRemindAt] = useState<number>();

  const save = async () => {
    if (!content.trim()) return;
    // Asked first but not waited for: the note is safe even if the browser closes the popup to ask.
    const access = requestNoteAccess(url);
    await update((d) => addNote(d, { content: content.trim(), sourceUrl: url, pin, remindAt }));
    onSaved(await access);
  };

  return (
    <div className="flex flex-col gap-2">
      <textarea
        className={`${inputClass} min-h-20 resize-y`}
        placeholder={`A note for ${hostOf(url)}. Ctrl+Enter to save.`}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && save()}
        aria-label="Sticky note"
        autoFocus
      />
      <select className={inputClass} value={pin} onChange={(e) => setPin(e.target.value as 'page' | 'site')} aria-label="Where to show it">
        <option value="page">Show on this page</option>
        <option value="site">Show on all of {hostOf(url)}</option>
      </select>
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
      <Button variant="primary" onClick={save} disabled={!content.trim()}>
        Save sticky note
      </Button>
    </div>
  );
}
