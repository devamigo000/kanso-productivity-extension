import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { addTask, toggleTask } from '@/lib/data';
import {
  boxEnd,
  conflict,
  DAY,
  dayRange,
  DEFAULT_MINUTES,
  firstFree,
  formatMinute,
  minuteOfDay,
  missedBoxes,
  moveMissed,
  removeBox,
  reusableBoxes,
  reuseLastPlan,
  roomAt,
  saveBox,
  setPriority,
  startBox,
  STEP,
  todaysBoxes,
  todaysTopThree,
  toggleBox,
} from '@/lib/plan';
import { useKanso } from '@/lib/store';
import type { TimeBox } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { Button, Card, Empty, inputClass } from './ui';

/** Height of one minute on the timeline. */
const PX = 1.2;
const SLOT = 30;
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
const TIMES = Array.from({ length: DAY / STEP }, (_, i) => i * STEP);

const DRAG_TYPE = 'application/x-kanso-plan';

/** What is dragged onto the timeline: a task or priority, or with `id` a block that is already there. */
interface Dragged {
  id?: string;
  text: string;
  taskId?: string;
}

export function dragItem(item: Dragged) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(item));
      e.dataTransfer.effectAllowed = 'move';
    },
  };
}

/** A block being written or changed. */
interface Draft extends Dragged {
  start: number;
  minutes: number;
}

function lengthLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ');
}

/** Plan the day in three steps: empty your head into tasks, pick the top 3, then give each one a time. */
export function DayPlan() {
  const now = useNow(10_000);
  const data = useKanso();
  const { update } = data;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState('');
  const section = useRef<HTMLElement>(null);
  const minute = minuteOfDay(now);
  const boxes = todaysBoxes(data, now);
  const missed = missedBoxes(boxes, minute);
  const reusable = boxes.length ? [] : reusableBoxes(data);

  useEffect(() => {
    if (location.hash === '#plan') section.current?.scrollIntoView();
  }, []);

  const edit = (next: Draft | null) => {
    setMessage('');
    setDraft(next);
  };

  /** Open the form for a task, at the next free time. */
  const plan = (item: Dragged) => {
    const start = firstFree(boxes, minute, DEFAULT_MINUTES) ?? firstFree(boxes, 0, DEFAULT_MINUTES) ?? 0;
    edit({ ...item, start, minutes: DEFAULT_MINUTES });
  };

  const drop = (item: Dragged, start: number) => {
    const moved = boxes.find((b) => b.id === item.id);
    const minutes = moved?.minutes ?? roomAt(boxes, start);
    const taken = conflict(boxes, start, minutes, moved?.id);
    if (taken) return setMessage(`That time is taken by "${taken.text}".`);
    if (start + minutes > DAY) return setMessage('That runs past midnight.');
    edit(null);
    void update((d) => saveBox(d, { ...item, start, minutes }));
  };

  const catchUp = () => {
    edit(null);
    void update(moveMissed);
    const left = missedBoxes(todaysBoxes(moveMissed(data)), minute).length;
    if (left) setMessage(`${left} ${left === 1 ? "block doesn't" : "blocks don't"} fit in the rest of today.`);
  };

  return (
    <section ref={section} id="plan">
      <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">Plan your day</h2>
      <p className="mb-3 text-sm text-muted">Write down everything on your mind, pick your top 3, then give each task a time.</p>
      <div className="grid items-start gap-4 md:grid-cols-[2fr_3fr]">
        <BrainDump boxes={boxes} onPlan={plan} />
        <Card className="flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button size="sm" onClick={() => plan({ text: '' })}>
              Add a block
            </Button>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={data.settings.planReminders}
                onChange={(e) => {
                  const planReminders = e.target.checked;
                  void update((d) => ({ ...d, settings: { ...d.settings, planReminders } }));
                }}
                className="accent-[var(--k-accent)]"
              />
              Notify me when a block starts
            </label>
          </div>
          {draft && <BoxForm key={`${draft.id}-${draft.text}-${draft.start}`} draft={draft} boxes={boxes} onClose={() => edit(null)} />}
          {missed.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-2 p-2 text-xs">
              <span>
                {missed.length} unfinished {missed.length === 1 ? 'block has' : 'blocks have'} passed.
              </span>
              <Button size="sm" onClick={catchUp}>
                Move to later today
              </Button>
            </div>
          )}
          {reusable.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-2 p-2 text-xs">
              <span>Is today like your last plan?</span>
              <Button size="sm" onClick={() => update(reuseLastPlan)}>
                Use it again
              </Button>
            </div>
          )}
          <p role="status" className="text-xs text-red-600 empty:hidden dark:text-red-400">
            {message}
          </p>
          <Timeline boxes={boxes} minute={minute} onAdd={(start) => edit({ text: '', start, minutes: roomAt(boxes, start) })} onEdit={edit} onDrop={drop} />
        </Card>
      </div>
    </section>
  );
}

/** Every open task, with ways to make it a priority or give it a time. */
function BrainDump({ boxes, onPlan }: { boxes: TimeBox[]; onPlan: (item: Dragged) => void }) {
  const data = useKanso();
  const { update } = data;
  const [text, setText] = useState('');
  const topThree = todaysTopThree(data);
  const free = topThree.findIndex((i) => !i.text);
  const open = data.tasks.filter((t) => !t.completed);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText('');
    void update((d) => addTask(d, value));
  };

  return (
    <Card className="flex flex-col gap-3 p-5">
      <h3 className="text-sm font-medium">Brain dump</h3>
      <form onSubmit={add}>
        <input
          className={inputClass}
          placeholder="What's on your mind? Press Enter to add"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Add a task"
        />
      </form>
      {open.length === 0 ? (
        <Empty>Your open tasks show here.</Empty>
      ) : (
        <ul className="flex max-h-[32rem] flex-col gap-0.5 overflow-y-auto">
          {open.map((t) => {
            const box = boxes.find((b) => b.taskId === t.id);
            const inTopThree = topThree.some((i) => i.taskId === t.id || i.text === t.text);
            return (
              <li key={t.id} {...dragItem({ text: t.text, taskId: t.id })} className="flex cursor-grab items-start gap-2 rounded px-1 py-1 text-sm hover:bg-surface-2">
                <input
                  type="checkbox"
                  checked={false}
                  onChange={() => update((d) => toggleTask(d, t.id))}
                  className="mt-0.5 accent-[var(--k-accent)]"
                  aria-label={`Mark "${t.text}" done`}
                />
                <span className="min-w-0 flex-1 break-words">
                  {t.text}
                  {box && <span className="block text-xs text-muted">Planned at {formatMinute(box.start)}</span>}
                </span>
                {!inTopThree && free >= 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => update((d) => setPriority(d, free, { text: t.text, done: false, taskId: t.id }))}
                    aria-label={`Add "${t.text}" to today's top 3`}
                  >
                    Top 3
                  </Button>
                )}
                {!box && (
                  <Button size="sm" variant="ghost" onClick={() => onPlan({ text: t.text, taskId: t.id })} aria-label={`Give "${t.text}" a time`}>
                    Plan
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function BoxForm({ draft, boxes, onClose }: { draft: Draft; boxes: TimeBox[]; onClose: () => void }) {
  const { tasks, topThree, update } = useKanso();
  const [text, setText] = useState(draft.text);
  const [start, setStart] = useState(draft.start);
  const [minutes, setMinutes] = useState(draft.minutes);
  const listId = useId();
  const form = useRef<HTMLFormElement>(null);
  const suggestions = new Set([
    ...todaysTopThree({ topThree }).filter((i) => i.text && !i.done).map((i) => i.text),
    ...tasks.filter((t) => !t.completed).map((t) => t.text),
  ]);
  const taken = conflict(boxes, start, minutes, draft.id);
  const problem = taken
    ? `"${taken.text}" is planned from ${formatMinute(taken.start)} to ${formatMinute(boxEnd(taken))}.`
    : start + minutes > DAY
      ? 'That runs past midnight.'
      : '';

  useEffect(() => {
    form.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || problem) return;
    // Renaming a block means it is no longer about that task.
    const taskId = text.trim() === draft.text ? draft.taskId : undefined;
    void update((d) => saveBox(d, { id: draft.id, text, taskId, start, minutes }));
    onClose();
  };

  return (
    <form ref={form} onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && onClose()} className="flex flex-col gap-2 rounded-md border border-border p-3">
      <input
        className={inputClass}
        placeholder="What is this time for?"
        value={text}
        onChange={(e) => setText(e.target.value)}
        list={listId}
        maxLength={200}
        aria-label="What is this time for?"
        autoFocus
      />
      <datalist id={listId}>
        {[...suggestions].map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <div className="flex gap-2">
        <label className="flex flex-1 flex-col gap-1 text-xs text-muted">
          Starts at
          <select className={inputClass} value={start} onChange={(e) => setStart(Number(e.target.value))}>
            {TIMES.map((t) => (
              <option key={t} value={t}>
                {formatMinute(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs text-muted">
          Length
          <select className={inputClass} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[...new Set([...LENGTHS, draft.minutes])]
              .sort((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {lengthLabel(m)}
                </option>
              ))}
          </select>
        </label>
      </div>
      {problem && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {problem}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={!text.trim() || !!problem}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        {draft.id && (
          <Button
            size="sm"
            variant="danger"
            className="ml-auto"
            onClick={() => {
              void update((d) => removeBox(d, draft.id!));
              onClose();
            }}
          >
            Remove from plan
          </Button>
        )}
      </div>
    </form>
  );
}

function Timeline({
  boxes,
  minute,
  onAdd,
  onEdit,
  onDrop,
}: {
  boxes: TimeBox[];
  minute: number;
  onAdd: (start: number) => void;
  onEdit: (draft: Draft) => void;
  onDrop: (item: Dragged, start: number) => void;
}) {
  const { focusState, update } = useKanso();
  const [over, setOver] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const { from, to } = dayRange(boxes);
  const slots = Array.from({ length: (to - from) / SLOT }, (_, i) => from + i * SLOT);
  const top = (m: number) => (m - from) * PX;

  // Start with the current time in view.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = top(minute) - 90;
  }, []);

  /** The slot under the pointer, also when that is on top of a block. */
  const slotAt = (e: DragEvent<HTMLDivElement>) => {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    return Math.min(to - SLOT, Math.max(from, from + Math.floor(y / PX / SLOT) * SLOT));
  };

  /** Needed on enter as well as over, or a quick drop is ignored. */
  const allowDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    setOver(slotAt(e));
  };

  return (
    <div ref={scroller} className="max-h-[32rem] overflow-y-auto">
      <div
        className="relative"
        style={{ height: (to - from) * PX }}
        onDragEnter={allowDrop}
        onDragOver={allowDrop}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(null)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(null);
          const item = e.dataTransfer.getData(DRAG_TYPE);
          if (item) onDrop(JSON.parse(item) as Dragged, slotAt(e));
        }}
      >
        {/* Keyboard users have "Add a block", so these stay out of the tab order. */}
        {slots.map((s) => (
          <button
            key={s}
            type="button"
            tabIndex={-1}
            onClick={() => onAdd(s)}
            aria-label={`Add a block at ${formatMinute(s)}`}
            className={`absolute inset-x-0 flex border-t text-left text-xs text-muted ${s % 60 ? 'border-border/40' : 'border-border'} ${
              over === s ? 'bg-accent/20' : 'hover:bg-surface-2'
            }`}
            style={{ top: top(s), height: SLOT * PX }}
          >
            {s % 60 === 0 && <span className="w-16 pt-0.5">{formatMinute(s)}</span>}
          </button>
        ))}
        <ul>
          {boxes.map((b) => {
            const short = b.minutes < 45;
            const active = b.start <= minute && minute < boxEnd(b);
            return (
              <li
                key={b.id}
                {...dragItem({ id: b.id, text: b.text, taskId: b.taskId })}
                className={`absolute left-16 right-1 flex cursor-grab gap-2 overflow-hidden rounded border-l-4 border-accent bg-surface-2 px-2 ${
                  short ? 'items-center' : 'items-start py-1.5'
                } ${b.minutes < 30 ? 'text-[11px] leading-none' : 'text-sm'} ${active && !b.done ? 'ring-1 ring-inset ring-accent' : ''} ${b.done ? 'opacity-60' : ''}`}
                style={{ top: top(b.start) + 1, height: b.minutes * PX - 2 }}
              >
                <input
                  type="checkbox"
                  checked={b.done}
                  onChange={() => update((d) => toggleBox(d, b.id))}
                  className={`shrink-0 accent-[var(--k-accent)] ${b.minutes < 30 ? 'h-3 w-3' : ''} ${short ? '' : 'mt-1'}`}
                  aria-label={`Mark "${b.text}" done`}
                />
                <button type="button" onClick={() => onEdit(b)} className="min-w-0 flex-1 text-left" aria-label={`Edit "${b.text}", ${formatMinute(b.start)} to ${formatMinute(boxEnd(b))}`}>
                  <span className={`block truncate ${b.done ? 'line-through' : ''}`}>{b.text}</span>
                  {!short && (
                    <span className="block text-xs text-muted">
                      {formatMinute(b.start)} to {formatMinute(boxEnd(b))}
                    </span>
                  )}
                </button>
                {!b.done && !focusState.isActive && (
                  <button
                    type="button"
                    onClick={() => update((d) => startBox(d, b.id))}
                    className="shrink-0 text-xs font-medium text-accent hover:underline"
                    aria-label={`Start focus on "${b.text}"`}
                  >
                    Start
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {minute >= from && minute <= to && (
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-red-500" style={{ top: top(minute) }} aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
