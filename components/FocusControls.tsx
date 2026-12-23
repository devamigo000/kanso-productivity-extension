import { useId, useState } from 'react';
import { isBlocking, MODE_LABEL, saveResumeNote, startFocus, stopFocus } from '@/lib/focus';
import { toggleTask } from '@/lib/data';
import { useKanso } from '@/lib/store';
import type { Goal } from '@/lib/types';
import { ThoughtForm, ThoughtList } from './Thoughts';
import { StrictChallenge } from './StrictChallenge';
import { Button, Card, inputClass } from './ui';

/** Start and stop, with the session's goal and the note on where the user left off. Used in the popup and on the dashboard. */
export function FocusControls() {
  const { focusState, focusConfig, tasks, thoughts, update } = useKanso();
  const [goal, setGoal] = useState('');
  const [stopping, setStopping] = useState(false);
  const listId = useId();
  const { mode, resume, wrapUp } = focusState;
  const running = focusState.isActive && focusState.endTime !== null;
  const task = tasks.find((t) => t.id === focusState.goal?.taskId);
  const openTasks = tasks.filter((t) => !t.completed);

  const start = (next: Goal | null) => {
    setGoal('');
    setStopping(false);
    void update((d) => startFocus(d, next ? 'work' : d.focusState.mode, next));
  };

  const startWithGoal = () => {
    const text = goal.trim();
    const task = openTasks.find((t) => t.text === text);
    start(mode === 'work' && text ? { text, taskId: task?.id } : null);
  };

  const stop = () => {
    if (focusConfig.strictMode && isBlocking(focusState)) setStopping(true);
    else void update(stopFocus);
  };

  if (running) {
    return (
      <div className="flex w-full flex-col gap-3">
        {mode === 'work' && focusState.goal && (
          <p className="break-words text-center text-sm">
            Working on <strong>{focusState.goal.text}</strong>
          </p>
        )}
        {mode === 'work' && resume && <p className="break-words text-center text-xs text-muted">Pick up at: {resume.note}</p>}
        {mode === 'work' && !resume && task?.firstStep && <p className="break-words text-center text-xs text-muted">First step: {task.firstStep}</p>}
        {mode === 'work' ? <ThoughtForm /> : <ThoughtList />}
        {mode === 'work' && thoughts.length > 0 && (
          <p className="text-center text-xs text-muted">
            {thoughts.length} {thoughts.length === 1 ? 'thought' : 'thoughts'} kept for your break
          </p>
        )}
        {stopping ? (
          <StrictChallenge
            action="stop this session"
            onPass={() => {
              setStopping(false);
              void update(stopFocus);
            }}
            onCancel={() => setStopping(false)}
          />
        ) : (
          <Button onClick={stop} className="w-full py-2">
            Stop
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {wrapUp && <WrapUp goal={wrapUp} />}
      <ThoughtList />
      {!wrapUp && resume && (
        <Card className="text-left text-sm">
          <p className="text-xs text-muted">Where you left off{resume.goal.text && ` on ${resume.goal.text}`}</p>
          <p className="mt-1 break-words">{resume.note}</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="primary" onClick={() => start(resume.goal)}>
              Continue
            </Button>
            <Button size="sm" variant="ghost" onClick={() => update((d) => ({ ...d, focusState: { ...d.focusState, resume: null } }))}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}
      {mode === 'work' && !wrapUp && (
        <>
          <input
            className={inputClass}
            placeholder="What will you work on? (optional)"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && startWithGoal()}
            list={listId}
            maxLength={200}
            aria-label="Goal for this session"
          />
          <datalist id={listId}>
            {openTasks.map((t) => (
              <option key={t.id} value={t.text} />
            ))}
          </datalist>
        </>
      )}
      <Button variant="primary" onClick={startWithGoal} className="w-full py-2">
        Start {MODE_LABEL[mode].toLowerCase()}
      </Button>
    </div>
  );
}

function WrapUp({ goal }: { goal: Goal }) {
  const { tasks, update } = useKanso();
  const [note, setNote] = useState('');
  const task = tasks.find((t) => t.id === goal.taskId && !t.completed);
  const save = () => update((d) => saveResumeNote(d, note));
  return (
    <Card className="flex flex-col gap-2 text-left">
      <label className="flex flex-col gap-1.5 text-sm">
        <span>What's your next step{goal.text && ` on ${goal.text}`}?</span>
        <input
          className={inputClass}
          placeholder="Write it down so it's easy to pick up"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          maxLength={500}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" onClick={save} disabled={!note.trim()}>
          Save note
        </Button>
        {task && (
          <Button size="sm" onClick={() => update((d) => saveResumeNote(toggleTask(d, task.id), ''))}>
            Task is done
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => update((d) => saveResumeNote(d, ''))}>
          Skip
        </Button>
      </div>
    </Card>
  );
}
