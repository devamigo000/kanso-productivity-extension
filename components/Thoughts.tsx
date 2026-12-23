/** The distraction pad: write a thought down during a focus session, and look at it in the break. */
import { useState, type FormEvent } from 'react';
import { addNote, addTask, removeThought } from '@/lib/data';
import { isBlocking } from '@/lib/focus';
import { send } from '@/lib/messages';
import { useKanso } from '@/lib/store';
import { DISTRACTION_LABEL, DISTRACTIONS } from '@/lib/thoughts';
import type { Distraction } from '@/lib/types';
import { Button, Card, inputClass } from './ui';

export function ThoughtForm({ onSaved, autoFocus = false }: { onSaved?: () => void; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const [reason, setReason] = useState<Distraction>();
  const [status, setStatus] = useState('');
  const value = text.trim();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!value && !reason) return;
    const result = await send({ type: 'add-thought', text: value, reason });
    if (!result.ok) return setStatus(result.error);
    setText('');
    setReason(undefined);
    setStatus(value ? 'Kept for your break.' : 'Noted.');
    setTimeout(() => setStatus(''), 2000);
    onSaved?.();
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-2 text-left">
      <div className="flex gap-2">
        <input
          className={inputClass}
          placeholder="Something on your mind?"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          aria-label="Write down a distraction"
          autoFocus={autoFocus}
        />
        <Button type="submit" disabled={!value && !reason}>
          Keep
        </Button>
      </div>
      {(value || reason || autoFocus) && (
        <div className="flex flex-wrap items-center gap-1 text-xs" role="group" aria-label="What pulled you away? Optional">
          <span className="mr-1 text-muted">What pulled you away?</span>
          {DISTRACTIONS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={reason === d}
              onClick={() => setReason(reason === d ? undefined : d)}
              className={`rounded-md border px-2 py-0.5 ${reason === d ? 'border-accent bg-accent text-accent-fg' : 'border-border text-muted hover:text-fg'}`}
            >
              {DISTRACTION_LABEL[d]}
            </button>
          ))}
        </div>
      )}
      <p role="status" className="text-xs text-muted empty:hidden">
        {status}
      </p>
    </form>
  );
}

/** What was written down, once the focus session is over. */
export function ThoughtList() {
  const { thoughts, focusState, update } = useKanso();
  if (!thoughts.length || isBlocking(focusState)) return null;
  return (
    <Card className="flex flex-col gap-2 text-left text-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs text-muted">Kept while you were focusing</h3>
        {thoughts.length > 1 && (
          <button type="button" className="text-xs font-medium text-accent hover:underline" onClick={() => update((d) => ({ ...d, thoughts: [] }))}>
            Clear all
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {thoughts.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-1">
            <span className="min-w-40 flex-1 break-words">{t.text}</span>
            <span className="flex gap-1">
              <Button size="sm" onClick={() => update((d) => addTask(removeThought(d, t.id), t.text))} aria-label={`Make "${t.text}" a task`}>
                Task
              </Button>
              <Button size="sm" onClick={() => update((d) => addNote(removeThought(d, t.id), { content: t.text }))} aria-label={`Make "${t.text}" a note`}>
                Note
              </Button>
              <Button size="sm" variant="ghost" onClick={() => update((d) => removeThought(d, t.id))} aria-label={`Remove "${t.text}"`}>
                Remove
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
