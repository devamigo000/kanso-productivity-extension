/** A larger view of one task or note, over the page it was opened from. */
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { toggleTask } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import { useKanso } from '@/lib/store';
import { linkToText } from '@/lib/textLink';
import type { Task } from '@/lib/types';
import { formatWhen } from '@/lib/when';
import { NoteCard } from './NoteList';
import { Button } from './ui';

/** Text that opens the larger view. Its links and boxes keep working, and so does selecting part of it. */
export function OpenText({ label, onOpen, className = '', children }: { label: string; onOpen: () => void; className?: string; children: ReactNode }) {
  const click = (e: MouseEvent) => {
    if ((e.target as Element).closest('a, button, input, label') || getSelection()?.toString()) return;
    onOpen();
  };
  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${label}. Press Enter to open it.`}
      title="Click to open"
      onClick={click}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.target !== e.currentTarget) return;
        e.preventDefault();
        onOpen();
      }}
      className={`cursor-pointer rounded ${className}`}
    >
      {children}
    </div>
  );
}

export function SourceLink({ url, text, full = false }: { url: string; text?: string; full?: boolean }) {
  const short = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  return (
    <a
      href={linkToText(url, text)}
      target="_blank"
      rel="noreferrer"
      title={`Open ${url}`}
      className={`text-accent hover:underline ${full ? 'block truncate text-sm' : 'min-w-0 truncate px-1 text-xs'}`}
    >
      {full ? short : hostOf(url) || short}
    </a>
  );
}

/** Shows the task or note with this id, and closes when it is deleted. */
export function ItemDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const task = useKanso((s) => s.tasks.find((t) => t.id === id));
  const note = useKanso((s) => s.notes.find((n) => n.id === id));
  const gone = !task && !note;
  useEffect(() => {
    if (gone) onClose();
    else if (!ref.current?.open) ref.current?.showModal();
  }, [gone]);
  if (gone) return null;
  const kind = task ? 'Task' : note!.highlightText ? 'Highlight' : note!.pin ? 'Sticky note' : 'Note';

  return (
    <dialog
      ref={ref}
      aria-label={kind}
      onClose={onClose}
      // A click on the dialog itself, not on what is in it, is a click beside it.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        // Otherwise the browser closes Kanso's whole popup.
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      className="m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-border bg-surface p-0 text-fg shadow-xl backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{kind}</h2>
          <Button size="sm" variant="ghost" onClick={onClose} autoFocus>
            Close
          </Button>
        </div>
        {task ? <TaskView task={task} /> : <NoteCard note={note!} large />}
      </div>
    </dialog>
  );
}

function TaskView({ task: t }: { task: Task }) {
  const update = useKanso((s) => s.update);
  return (
    <>
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={t.completed} onChange={() => update((d) => toggleTask(d, t.id))} className="mt-1.5 size-4 shrink-0 accent-[var(--k-accent)]" />
        <span className={`min-w-0 whitespace-pre-wrap break-words text-lg leading-relaxed ${t.completed ? 'text-muted line-through' : ''}`}>{t.text}</span>
      </label>
      {t.sourceUrl && <SourceLink url={t.sourceUrl} text={t.text} full />}
      <p className="text-xs text-muted">
        Added {new Date(t.createdAt).toLocaleDateString()}
        {t.remindAt && ` · Reminder: ${formatWhen(t.remindAt)}`}
      </p>
    </>
  );
}
