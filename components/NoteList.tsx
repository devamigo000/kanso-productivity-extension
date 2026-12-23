import { useEffect, useState } from 'react';
import { releaseNoteAccess } from '@/lib/access';
import { deleteNote, updateNote } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import { canPin, hasNoteAccess, requestNoteAccess } from '@/lib/notes';
import { useKanso } from '@/lib/store';
import type { Note } from '@/lib/types';
import { formatWhen } from '@/lib/when';
import { ChecklistButton, ColorField, NoteText, WhereField, type Where } from './NoteFields';
import { WhenPicker } from './WhenPicker';
import { Button, Card, inputClass } from './ui';

const linkButton = 'rounded px-1 text-xs text-muted hover:text-fg';

export function NoteCard({ note: n, className = '' }: { note: Note; className?: string }) {
  const update = useKanso((s) => s.update);
  const [draft, setDraft] = useState<string | null>(null);
  const [reminding, setReminding] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const change = (patch: Parameters<typeof updateNote>[2]) => update((d) => updateNote(d, n.id, patch));

  const url = canPin(n.sourceUrl) ? n.sourceUrl : null;
  // Notes are new objects after every change, so go by what decides the answer.
  const whereKey = JSON.stringify([n.pin, n.places, n.sourceUrl]);
  useEffect(() => {
    if (!n.pin) return;
    const check = () => void hasNoteAccess(n).then(setAllowed);
    check();
    browser.permissions.onAdded.addListener(check);
    return () => browser.permissions.onAdded.removeListener(check);
  }, [whereKey]);

  const setWhere = async ({ pin, places }: Where) => {
    const access = pin ? requestNoteAccess({ pin, places, sourceUrl: n.sourceUrl }) : null;
    await change({ pin, places });
    if (access) setAllowed(await access);
    await releaseNoteAccess(n);
  };
  const saveText = () => {
    if (draft === null) return;
    // A highlight can stand without a note; a note can't be empty.
    if (draft.trim() || n.highlightText) void change({ content: draft.trim() });
    setDraft(null);
  };
  const remove = async () => {
    await update((d) => deleteNote(d, n.id));
    await releaseNoteAccess(n);
  };

  return (
    <Card className={`group ${className}`}>
      {n.highlightText && <blockquote className="mb-1 break-words border-l-2 border-accent pl-2 text-sm italic">{n.highlightText}</blockquote>}
      {draft !== null ? (
        <div className="flex flex-col gap-1.5">
          <textarea
            className={`${inputClass} min-h-20 resize-y`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && saveText()}
            aria-label="Note text"
            autoFocus
          />
          <div className="flex gap-1.5">
            <Button size="sm" variant="primary" onClick={saveText} disabled={!draft.trim() && !n.highlightText}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <ChecklistButton text={draft} onChange={setDraft} />
          </div>
        </div>
      ) : (
        n.content && <NoteText content={n.content} onChange={(content) => change({ content })} />
      )}
      {n.remindAt && <p className="mt-1 text-xs text-muted">Reminder: {formatWhen(n.remindAt)}</p>}
      <div className="mt-1 flex items-center gap-1 text-xs text-muted">
        <span className="shrink-0">{new Date(n.createdAt).toLocaleDateString()}</span>
        {n.sourceUrl && (
          <a href={n.sourceUrl} target="_blank" rel="noreferrer" className="min-w-0 truncate px-1 text-accent hover:underline">
            {hostOf(n.sourceUrl) || n.sourceUrl}
          </a>
        )}
        <span className="ml-auto flex shrink-0">
          {draft === null && (
            <button type="button" className={linkButton} onClick={() => setDraft(n.content)}>
              Edit
            </button>
          )}
          <button
            type="button"
            className={linkButton}
            onClick={() => (n.remindAt ? change({ remindAt: undefined }) : setReminding(!reminding))}
            aria-expanded={n.remindAt ? undefined : reminding}
          >
            {n.remindAt ? 'Cancel reminder' : 'Remind me'}
          </button>
          <button type="button" className={`${linkButton} hover:text-red-600`} onClick={remove} aria-label="Delete note" title="Delete note">
            ✕
          </button>
        </span>
      </div>
      {reminding && !n.remindAt && (
        <div className="mt-1.5">
          <WhenPicker
            label="Remind me…"
            onPick={(remindAt) => {
              setReminding(false);
              void change({ remindAt });
            }}
          />
        </div>
      )}
      <div className="mt-1.5 flex flex-col gap-1.5">
        <WhereField url={url ?? undefined} where={n} onChange={setWhere} saved />
        {n.pin && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
            <ColorField color={n.color} onChange={(color) => change({ color })} />
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={!!n.focusOnly}
                onChange={(e) => change({ focusOnly: e.target.checked || undefined })}
                className="accent-[var(--k-accent)]"
              />
              Only during focus sessions
            </label>
            {!allowed && (
              <button type="button" className="text-accent hover:underline" onClick={() => requestNoteAccess(n).then(setAllowed)}>
                Allow access to show it
              </button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
