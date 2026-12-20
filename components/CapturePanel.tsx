import { useState } from 'react';
import { useKanso } from '@/lib/store';
import { addNote, addTask, deleteNote, deleteTask, toggleTask } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import { Button, Card, Empty, SectionTitle, inputClass } from './ui';

type Kind = 'task' | 'note';

export function CapturePanel() {
  const { tasks, notes, update } = useKanso();
  const [kind, setKind] = useState<Kind>('task');
  const [text, setText] = useState('');
  const [saved, setSaved] = useState('');

  const save = async () => {
    const value = text.trim();
    if (!value) return;
    await update((d) => (kind === 'task' ? addTask(d, value) : addNote(d, { content: value })));
    setText('');
  };

  const savePage = async () => {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || !/^(https?|file):/.test(tab.url)) {
      setSaved("This page can't be saved.");
      return;
    }
    await update((d) => addNote(d, { content: tab.title || tab.url!, sourceUrl: tab.url }));
    setSaved('Page saved.');
    setTimeout(() => setSaved(''), 1500);
  };

  const openTasks = tasks.filter((t) => !t.completed);
  const doneTasks = tasks.filter((t) => t.completed);

  return (
    <div>
      <Card className="flex flex-col gap-2">
        <div className="flex gap-1 rounded-md bg-surface-2 p-0.5" role="radiogroup" aria-label="Capture type">
          {(['task', 'note'] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`flex-1 rounded px-2 py-0.5 text-xs font-medium ${kind === k ? 'bg-surface text-fg shadow-sm' : 'text-muted'}`}
            >
              {k === 'task' ? 'Task' : 'Note'}
            </button>
          ))}
        </div>
        {kind === 'task' ? (
          <input
            className={inputClass}
            placeholder="What needs doing?"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            aria-label="New task"
            autoFocus
          />
        ) : (
          <textarea
            className={`${inputClass} min-h-20 resize-y`}
            placeholder="Write a note (Markdown welcome). Ctrl+Enter to save."
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && save()}
            aria-label="New note"
            autoFocus
          />
        )}
        <div className="flex items-center gap-2">
          <Button variant="primary" onClick={save} disabled={!text.trim()}>
            Add {kind}
          </Button>
          <Button onClick={savePage}>Save this page</Button>
          {saved && <span className="text-xs text-muted">{saved}</span>}
        </div>
      </Card>

      <SectionTitle>Tasks</SectionTitle>
      {tasks.length === 0 ? (
        <Empty>No tasks yet.</Empty>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {[...openTasks, ...doneTasks].map((t) => (
            <li key={t.id} className="group flex items-start gap-2 rounded px-1 py-1 hover:bg-surface-2">
              <input
                type="checkbox"
                checked={t.completed}
                onChange={() => update((d) => toggleTask(d, t.id))}
                className="mt-0.5 accent-[var(--k-accent)]"
                aria-label={`Mark "${t.text}" ${t.completed ? 'not done' : 'done'}`}
              />
              <span className={`flex-1 text-sm ${t.completed ? 'text-muted line-through' : ''}`}>
                {t.text}
                {t.sourceUrl && (
                  <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="ml-1 text-xs text-accent hover:underline">
                    {hostOf(t.sourceUrl)}
                  </a>
                )}
              </span>
              <DeleteButton label="Delete task" onClick={() => update((d) => deleteTask(d, t.id))} />
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>Notes and highlights</SectionTitle>
      {notes.length === 0 ? (
        <Empty>Right-click selected text on any page and choose "Save highlight to Kanso".</Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {notes.map((n) => (
            <li key={n.id}>
              <Card className="group">
                {n.highlightText && (
                  <blockquote className="mb-1 border-l-2 border-accent pl-2 text-sm italic">{n.highlightText}</blockquote>
                )}
                {n.content && <p className="whitespace-pre-wrap break-words text-sm">{n.content}</p>}
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                  {n.sourceUrl && (
                    <a href={n.sourceUrl} target="_blank" rel="noreferrer" className="truncate text-accent hover:underline">
                      {hostOf(n.sourceUrl) || n.sourceUrl}
                    </a>
                  )}
                  <span className="ml-auto">
                    <DeleteButton label="Delete note" onClick={() => update((d) => deleteNote(d, n.id))} />
                  </span>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded px-1 text-xs text-muted opacity-0 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
    >
      ✕
    </button>
  );
}
