import { updateTask } from '@/lib/data';
import { useKanso } from '@/lib/store';
import type { Task } from '@/lib/types';
import { Icon } from './Icon';

export type Marks = Pick<Task, 'important' | 'urgent'>;

/** Two boxes, for a task being added or changed. */
export function MarkFields({ value, onChange }: { value: Marks; onChange: (marks: Marks) => void }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {(['important', 'urgent'] as const).map((mark) => (
        <label key={mark} className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={!!value[mark]}
            onChange={(e) => onChange({ important: value.important, urgent: value.urgent, [mark]: e.target.checked || undefined })}
            className="accent-[var(--k-accent)]"
          />
          {mark === 'important' ? 'Important' : 'Urgent'}
        </label>
      ))}
    </div>
  );
}

/** A star that marks a task as important, which moves it up the list. */
export function ImportantButton({ task }: { task: Task }) {
  const update = useKanso((s) => s.update);
  const important = !!task.important;
  return (
    <button
      type="button"
      aria-pressed={important}
      aria-label={`Mark "${task.text}" as important`}
      title={important ? 'Important. Click to undo' : 'Mark as important'}
      onClick={() => update((d) => updateTask(d, task.id, { important: !important || undefined }))}
      className={`flex shrink-0 items-center justify-center rounded ${important ? 'text-accent' : 'text-muted hover:text-fg'}`}
    >
      <Icon name="star" filled={important} />
    </button>
  );
}

/** What the user noted about a task, under its text. */
export function TaskInfo({ task: t }: { task: Task }) {
  if (t.completed || !(t.urgent || t.why || t.firstStep)) return null;
  return (
    <span className="block break-words text-xs text-muted">
      {t.urgent && <span className="mr-1.5 rounded bg-surface-2 px-1 font-medium text-fg ring-1 ring-border">Urgent</span>}
      {t.firstStep ? `First step: ${t.firstStep}` : t.why}
    </span>
  );
}
