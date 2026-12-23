import { useEffect, useRef, useState } from 'react';
import { useKanso } from '@/lib/store';
import { addNote, addTask, byImportance, deleteTask, restoreTask, setReminder, toggleTask } from '@/lib/data';
import type { Note, Task } from '@/lib/types';
import { useUndo } from '@/lib/undo';
import { formatWhen } from '@/lib/when';
import { canPin, loadNotesHidden, notesFor, onNotesHidden, setNotesHidden } from '@/lib/notes';
import { Icon } from './Icon';
import { ItemDialog, OpenText, SourceLink } from './ItemDialog';
import { NoteCard } from './NoteList';
import { Segmented } from './Segmented';
import { StickyForm } from './StickyForm';
import { ImportantButton, MarkFields, TaskInfo, type Marks } from './TaskMarks';
import { WhenPicker } from './WhenPicker';
import { Button, Card, Empty, SectionTitle, inputClass } from './ui';

type Kind = 'task' | 'note' | 'sticky';

const KIND_LABEL: Record<Kind, string> = { task: 'Task', note: 'Note', sticky: 'Sticky note' };

/** The page next to the popup or side panel, as the user moves between tabs. */
function useCurrentPage(): Browser.tabs.Tab | undefined {
  const [tab, setTab] = useState<Browser.tabs.Tab>();
  useEffect(() => {
    const read = () => void browser.tabs.query({ active: true, currentWindow: true }).then(([t]) => setTab(t));
    read();
    browser.tabs.onActivated.addListener(read);
    browser.tabs.onUpdated.addListener(read);
    return () => {
      browser.tabs.onActivated.removeListener(read);
      browser.tabs.onUpdated.removeListener(read);
    };
  }, []);
  return tab;
}

/** `focusId`: a task or note to open and mark, when Kanso was opened to show it. */
export function CapturePanel({ focusId }: { focusId?: string }) {
  const { tasks, notes, update } = useKanso();
  const [kind, setKind] = useState<Kind>(() => {
    const note = notes.find((n) => n.id === focusId);
    return !note ? 'task' : note.pin ? 'sticky' : 'note';
  });
  const [text, setText] = useState('');
  const [marks, setMarks] = useState<Marks>({});
  /** The task or note in the larger view. */
  const [opened, setOpened] = useState(focusId ?? null);
  const page = useCurrentPage();
  const pageUrl = !page?.incognito && canPin(page?.url) ? page.url : null;
  const here = pageUrl ? notesFor(notes, pageUrl) : [];
  const plainNotes = notes.filter((n) => !n.pin);
  const otherStickies = notes.filter((n) => n.pin && !here.includes(n));
  const [saved, setSaved] = useState('');
  /** Counts saved sticky notes, to start with an empty form after each. */
  const [stickyCount, setStickyCount] = useState(0);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    void loadNotesHidden().then(setHidden);
    return onNotesHidden(setHidden);
  }, []);
  // Choosing where a note shows moves it to the other list, so say where it went.
  const pinned = useRef(new Map<string, boolean>());
  useEffect(() => {
    const moved = notes.find((n) => pinned.current.has(n.id) && pinned.current.get(n.id) !== !!n.pin);
    if (moved) setSaved(`Moved to ${KIND_LABEL[moved.pin ? 'sticky' : 'note']}.`);
    pinned.current = new Map(notes.map((n) => [n.id, !!n.pin]));
  }, [notes]);
  /** The task whose reminder is being set. */
  const [reminding, setReminding] = useState<string | null>(null);

  useEffect(() => {
    if (focusId) document.getElementById(`item-${focusId}`)?.scrollIntoView({ block: 'center' });
  }, [focusId]);
  const marked = (id: string) => (id === focusId ? 'ring-2 ring-accent' : '');

  const save = async () => {
    const value = text.trim();
    if (!value) return;
    await update((d) => (kind === 'task' ? addTask(d, value, undefined, marks) : addNote(d, { content: value })));
    setText('');
    setMarks({});
  };

  const savePage = async () => {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || !/^(https?|file):/.test(tab.url)) {
      setSaved("This page can't be saved.");
      return;
    }
    await update((d) => addNote(d, { content: tab.title || tab.url!, sourceUrl: tab.url }));
    setSaved(kind === 'note' ? 'Page saved.' : 'Page saved in Note.');
    setTimeout(() => setSaved(''), 1500);
  };

  const openTasks = byImportance(tasks.filter((t) => !t.completed));
  const doneTasks = tasks.filter((t) => t.completed);
  const [showDone, setShowDone] = useState(doneTasks.some((t) => t.id === focusId));

  const removeTask = (t: Task) => {
    const index = tasks.findIndex((x) => x.id === t.id);
    useUndo.getState().offer({ text: 'Task deleted.', restore: () => void update((d) => restoreTask(d, t, index)) });
    void update((d) => deleteTask(d, t.id));
  };

  const taskList = (list: Task[]) => (
    <ul className="flex flex-col gap-0.5">
      {list.map((t) => (
        <li key={t.id} id={`item-${t.id}`} className={`flex flex-wrap items-start gap-2 rounded px-1 py-1 hover:bg-surface-2 ${marked(t.id)}`}>
          <input
            type="checkbox"
            checked={t.completed}
            onChange={() => update((d) => toggleTask(d, t.id))}
            className="mt-0.5 accent-[var(--k-accent)]"
            aria-label={`Mark "${t.text}" ${t.completed ? 'not done' : 'done'}`}
          />
          <OpenText label={`Task: ${t.text.slice(0, 80)}`} onOpen={() => setOpened(t.id)} className="min-w-0 flex-1 text-sm">
            <p className={`line-clamp-3 break-words ${t.completed ? 'text-muted line-through' : ''}`}>
              {t.text}
              {t.sourceUrl && <SourceLink url={t.sourceUrl} text={t.text} />}
            </p>
            <TaskInfo task={t} />
            {t.remindAt && <p className="text-xs text-muted">Reminder: {formatWhen(t.remindAt)}</p>}
          </OpenText>
          {!t.completed && (
            <button
              type="button"
              onClick={() => (t.remindAt ? update((d) => setReminder(d, t.id, undefined)) : setReminding(reminding === t.id ? null : t.id))}
              aria-expanded={t.remindAt ? undefined : reminding === t.id}
              className="rounded px-1 text-xs text-muted hover:text-fg"
            >
              {t.remindAt ? 'Cancel reminder' : 'Remind me'}
            </button>
          )}
          {!t.completed && <ImportantButton task={t} />}
          <DeleteButton label="Delete task" onClick={() => removeTask(t)} />
          {reminding === t.id && (
            <div className="basis-full pl-6">
              <WhenPicker
                label="Remind me…"
                onPick={(time) => {
                  setReminding(null);
                  void update((d) => setReminder(d, t.id, time));
                }}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  const noteList = (list: Note[]) => (
    <ul className="flex flex-col gap-2">
      {list.map((n) => (
        <li key={n.id} id={`item-${n.id}`} className={`rounded-lg ${marked(n.id)}`}>
          <NoteCard note={n} onOpen={() => setOpened(n.id)} />
        </li>
      ))}
    </ul>
  );

  return (
    <div>
      <Segmented
        label="Capture type"
        panel="capture"
        className="mb-2"
        options={[
          { id: 'task', label: KIND_LABEL.task, count: openTasks.length },
          { id: 'note', label: KIND_LABEL.note, count: plainNotes.length },
          { id: 'sticky', label: KIND_LABEL.sticky, count: notes.length - plainNotes.length },
        ]}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setSaved('');
        }}
      />
      <div id="capture" role="tabpanel" aria-labelledby={`capture-${kind}`}>
        <Card className="flex flex-col gap-2">
          {kind === 'sticky' ? (
            <StickyForm
              key={`${pageUrl} ${stickyCount}`}
              url={pageUrl ?? undefined}
              tabId={pageUrl ? page?.id : undefined}
              onSaved={(shown) => {
                setStickyCount((c) => c + 1);
                setSaved(shown ? 'Sticky note saved.' : "Saved. Without site access, Kanso's icon shows a count on its pages instead.");
              }}
            />
          ) : kind === 'task' ? (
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
          {kind === 'task' && <MarkFields value={marks} onChange={setMarks} />}
          {kind !== 'sticky' && (
            <div className="flex items-center gap-2">
              <Button variant="primary" onClick={save} disabled={!text.trim()}>
                Add {kind}
              </Button>
              <Button onClick={savePage}>Save this page</Button>
            </div>
          )}
          {saved && <p role="status" className="text-xs text-muted">{saved}</p>}
        </Card>

        {kind === 'task' && (
          <>
            <SectionTitle>Tasks</SectionTitle>
            {tasks.length === 0 ? (
              <Empty>No tasks yet.</Empty>
            ) : (
              <>
                {openTasks.length > 0 ? taskList(openTasks) : <Empty>Everything is done.</Empty>}
                {doneTasks.length > 0 && (
                  <>
                    <button
                      type="button"
                      aria-expanded={showDone}
                      onClick={() => setShowDone(!showDone)}
                      className="mt-2 flex items-center gap-1 rounded text-xs font-medium text-muted hover:text-fg"
                    >
                      <Icon name="chevron" className={`size-4 transition-transform ${showDone ? 'rotate-90' : ''}`} />
                      Done ({doneTasks.length})
                    </button>
                    {showDone && taskList(doneTasks)}
                  </>
                )}
              </>
            )}
          </>
        )}

        {kind === 'note' && (
          <>
            <SectionTitle>Notes and highlights</SectionTitle>
            {plainNotes.length === 0 ? (
              <Empty>No notes yet. To save a highlight, right-click selected text on any page and choose "Save highlight to Kanso".</Empty>
            ) : (
              noteList(plainNotes)
            )}
          </>
        )}

        {kind === 'sticky' && (
          <>
            {notes.some((n) => n.pin) && (
              <p className="mt-2 flex items-center justify-between text-xs text-muted">
                {hidden ? 'All sticky notes are hidden.' : 'About to share your screen?'}
                <button type="button" className="text-accent hover:underline" onClick={() => setNotesHidden(!hidden)}>
                  {hidden ? 'Show sticky notes' : 'Hide all sticky notes'}
                </button>
              </p>
            )}
            {here.length > 0 && (
              <>
                <SectionTitle>Sticky notes here</SectionTitle>
                {noteList(here)}
              </>
            )}
            {(otherStickies.length > 0 || here.length === 0) && (
              <>
                <SectionTitle>{here.length > 0 ? 'Other sticky notes' : 'Sticky notes'}</SectionTitle>
                {otherStickies.length > 0 ? noteList(otherStickies) : <Empty>No sticky notes yet.</Empty>}
              </>
            )}
          </>
        )}
      </div>

      {opened && <ItemDialog key={opened} id={opened} onClose={() => setOpened(null)} />}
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
      className="flex items-center justify-center rounded text-muted hover:text-red-600"
    >
      <Icon name="close" />
    </button>
  );
}
