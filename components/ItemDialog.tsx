/** A larger view of one task or note, over the page it was opened from. */
import { useEffect, type MouseEvent, type ReactNode } from 'react';
import { setReminder, toggleTask, updateTask, type TaskDetails } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import { startFocus } from '@/lib/focus';
import { useKanso } from '@/lib/store';
import { linkToText } from '@/lib/textLink';
import type { Task } from '@/lib/types';
import { formatWhen } from '@/lib/when';
import { Dialog } from './Dialog';
import { NoteCard } from './NoteList';
import { WhenPicker } from './WhenPicker';
import { Button, inputClass } from './ui';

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
  const task = useKanso((s) => s.tasks.find((t) => t.id === id));
  const note = useKanso((s) => s.notes.find((n) => n.id === id));
  const gone = !task && !note;
  useEffect(() => {
    if (gone) onClose();
  }, [gone]);
  if (gone) return null;
  const kind = task ? 'Task' : note!.highlightText ? 'Highlight' : note!.pin ? 'Sticky note' : 'Note';
  return (
    <Dialog title={kind} onClose={onClose}>
      {task ? <TaskView task={task} /> : <NoteCard note={note!} large />}
    </Dialog>
  );
}

function TaskView({ task: t }: { task: Task }) {
  const { focusState, update } = useKanso();
  const change = (patch: TaskDetails) => void update((d) => updateTask(d, t.id, patch));
  return (
    <>
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={t.completed} onChange={() => update((d) => toggleTask(d, t.id))} className="mt-1.5 size-4 shrink-0 accent-[var(--k-accent)]" />
        <span className={`min-w-0 whitespace-pre-wrap break-words text-lg leading-relaxed ${t.completed ? 'text-muted line-through' : ''}`}>{t.text}</span>
      </label>
      {t.sourceUrl && <SourceLink url={t.sourceUrl} text={t.text} full />}
      {!t.completed && (
        <>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={!!t.important} onChange={() => change({ important: !t.important || undefined })} className="accent-[var(--k-accent)]" />
              Important
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={!!t.urgent} onChange={() => change({ urgent: !t.urgent || undefined })} className="accent-[var(--k-accent)]" />
              Urgent
            </label>
          </div>
          <Detail label="Why does it matter?" placeholder="Such as: it wins us the client" value={t.why} onChange={(why) => change({ why })} />
          <Detail label="What is a small first step?" placeholder="Such as: open the report and write the title" value={t.firstStep} onChange={(firstStep) => change({ firstStep })} />
          <div className="flex flex-col gap-1.5 text-sm">
            <span className="text-muted">When will you {t.firstStep ? 'take that step' : 'start'}?</span>
            {t.remindAt ? (
              <p className="flex items-center gap-2">
                {formatWhen(t.remindAt)}
                <Button size="sm" variant="ghost" onClick={() => update((d) => setReminder(d, t.id, undefined))}>
                  Cancel reminder
                </Button>
              </p>
            ) : (
              <WhenPicker label="Remind me…" onPick={(time) => void update((d) => setReminder(d, t.id, time))} />
            )}
          </div>
          {!focusState.isActive && (
            <Button variant="primary" className="self-start" onClick={() => update((d) => startFocus(d, 'work', { text: t.text, taskId: t.id }))}>
              Start focus now
            </Button>
          )}
        </>
      )}
      <p className="text-xs text-muted">
        Added {new Date(t.createdAt).toLocaleDateString()}
        {(t.spent ?? 0) >= 1 && ` · ${Math.round(t.spent!)} min of focus${t.planned ? `, planned ${t.planned} min` : ''}`}
      </p>
    </>
  );
}

function Detail({ label, placeholder, value, onChange }: { label: string; placeholder: string; value?: string; onChange: (value?: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-muted">{label}</span>
      <input className={inputClass} placeholder={placeholder} defaultValue={value} maxLength={200} onChange={(e) => onChange(e.target.value.trim() || undefined)} />
    </label>
  );
}
