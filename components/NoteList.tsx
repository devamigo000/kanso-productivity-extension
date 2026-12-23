import { useEffect, useState } from 'react';
import { releaseAccess } from '@/lib/access';
import { deleteNote, updateNote } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import { canPin, canShowNotes, requestNoteAccess } from '@/lib/notes';
import { useKanso } from '@/lib/store';
import type { Note } from '@/lib/types';
import { formatWhen } from '@/lib/when';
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
  const checkUrl = n.pin && url;
  useEffect(() => {
    if (!checkUrl) return;
    const check = () => void canShowNotes(checkUrl).then(setAllowed);
    check();
    browser.permissions.onAdded.addListener(check);
    return () => browser.permissions.onAdded.removeListener(check);
  }, [checkUrl]);

  const setPin = async (pin: Note['pin']) => {
    const access = pin && url ? requestNoteAccess(url) : null;
    await change({ pin });
    if (access) setAllowed(await access);
    else await releaseAccess(hostOf(n.sourceUrl));
  };
  const saveText = () => {
    if (draft === null) return;
    // A highlight can stand without a note; a note can't be empty.
    if (draft.trim() || n.highlightText) void change({ content: draft.trim() });
    setDraft(null);
  };
  const remove = async () => {
    await update((d) => deleteNote(d, n.id));
    await releaseAccess(hostOf(n.sourceUrl));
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
          </div>
        </div>
      ) : (
        n.content && <p className="whitespace-pre-wrap break-words text-sm">{n.content}</p>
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
      {url && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
          <select
            className="rounded border border-border bg-surface px-1 py-0.5 text-xs"
            value={n.pin ?? ''}
            onChange={(e) => setPin((e.target.value || undefined) as Note['pin'])}
            aria-label="Show this note on its website"
          >
            <option value="">Not shown on the site</option>
            <option value="page">Show on this page</option>
            <option value="site">Show on the whole site</option>
          </select>
          {n.pin && !allowed && (
            <button type="button" className="text-accent hover:underline" onClick={() => requestNoteAccess(url).then(setAllowed)}>
              Allow access to show it
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
