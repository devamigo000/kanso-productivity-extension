import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { addTask, byImportance, toggleTask } from '@/lib/data';
import {
  boxEnd,
  boxesOn,
  conflict,
  dateOf,
  DAY,
  dayRange,
  DEFAULT_MINUTES,
  firstFree,
  formatMinute,
  minuteOfDay,
  missedBoxes,
  moveMissed,
  moveMissedToTomorrow,
  removeBox,
  reusableBoxes,
  reuseLastPlan,
  roomAt,
  saveBox,
  setPriority,
  setTheme,
  startBox,
  STEP,
  themeOn,
  todaysBoxes,
  todaysTopThree,
  toggleBox,
  type PlanDay,
} from '@/lib/plan';
import { useKanso } from '@/lib/store';
import { lengthHint } from '@/lib/timing';
import type { PlanStart, TimeBox } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { ItemDialog, OpenText } from './ItemDialog';
import { ImportantButton, MarkFields, TaskInfo, type Marks } from './TaskMarks';
import { Button, Card, Empty, inputClass } from './ui';

/** Height of one minute on the timeline. */
const PX = 1.2;
const SLOT = 30;
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
const TIMES = Array.from({ length: DAY / STEP }, (_, i) => i * STEP);

const START_LABEL: Record<PlanStart, string> = {
  notify: 'Notify me',
  focus: 'Start the focus timer',
  off: 'Do nothing',
};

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
  const [day, setDay] = useState<PlanDay>('today');
  const [themes, setThemes] = useState(false);
  const section = useRef<HTMLElement>(null);
  const minute = minuteOfDay(now);
  const boxes = boxesOn(data, day, now);
  const missed = day === 'today' ? missedBoxes(boxes, minute) : [];
  const reusable = reusableBoxes(data, day);
  const date = dateOf(day, now);
  const theme = themeOn(data, date);

  useEffect(() => {
    if (location.hash === '#plan') section.current?.scrollIntoView();
  }, []);

  const edit = (next: Draft | null) => {
    setMessage('');
    setDraft(next);
  };

  /** Open the form for a task, at the next free time. */
  const plan = (item: Dragged) => {
    const start = firstFree(boxes, day === 'today' ? minute : 9 * 60, DEFAULT_MINUTES) ?? firstFree(boxes, 0, DEFAULT_MINUTES) ?? 0;
    edit({ ...item, start, minutes: DEFAULT_MINUTES });
  };

  const drop = (item: Dragged, start: number) => {
    const moved = boxes.find((b) => b.id === item.id);
    const minutes = moved?.minutes ?? roomAt(boxes, start);
    const taken = conflict(boxes, start, minutes, moved?.id);
    if (taken) return setMessage(`That time is taken by "${taken.text}".`);
    if (start + minutes > DAY) return setMessage('That runs past midnight.');
    edit(null);
    void update((d) => saveBox(d, { ...item, start, minutes }, day));
  };

  const catchUp = () => {
    edit(null);
    void update(moveMissed);
    const left = missedBoxes(todaysBoxes(moveMissed(data)), minute).length;
    if (left) setMessage(`${left} ${left === 1 ? "block doesn't" : "blocks don't"} fit in the rest of today.`);
  };

  const toTomorrow = () => {
    edit(null);
    void update(moveMissedToTomorrow);
    const left = missedBoxes(todaysBoxes(moveMissedToTomorrow(data)), minute).length;
    if (left) setMessage(`${left} ${left === 1 ? "block doesn't" : "blocks don't"} fit in tomorrow's plan.`);
  };

  return (
    <section ref={section} id="plan">
      <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">Plan your day</h2>
      <p className="mb-3 text-sm text-muted">Write down everything on your mind, pick your top 3, then give each task a time.</p>
      <div className="grid items-start gap-4 md:grid-cols-[2fr_3fr]">
        <BrainDump day={day} onPlan={plan} />
        <Card className="flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 rounded-md bg-surface-2 p-0.5" role="radiogroup" aria-label="Day to plan">
              {(['today', 'tomorrow'] as PlanDay[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={day === d}
                  onClick={() => {
                    edit(null);
                    setDay(d);
                  }}
                  className={`rounded px-3 py-1 text-xs font-medium ${day === d ? 'bg-surface text-fg shadow-sm' : 'text-muted'}`}
                >
                  {d === 'today' ? 'Today' : 'Tomorrow'}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => plan({ text: '' })}>
              Add a block
            </Button>
          </div>
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 break-words">
              {date.toLocaleDateString(undefined, { weekday: 'long' })}
              {theme && <strong>: {theme}</strong>}
            </span>
            <button type="button" aria-expanded={themes} onClick={() => setThemes(!themes)} className="text-xs font-medium text-accent hover:underline">
              {themes ? 'Done' : 'Day themes'}
            </button>
          </p>
          {themes && <DayThemes />}
          {draft && <BoxForm key={`${draft.id}-${draft.text}-${draft.start}`} day={day} draft={draft} boxes={boxes} onClose={() => edit(null)} />}
          {missed.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-2 p-2 text-xs">
              <span>
                {missed.length} unfinished {missed.length === 1 ? 'block has' : 'blocks have'} passed.
              </span>
              <span className="flex gap-2">
                <Button size="sm" onClick={catchUp}>
                  Move to later today
                </Button>
                <Button size="sm" onClick={toTomorrow}>
                  Move to tomorrow
                </Button>
              </span>
            </div>
          )}
          {reusable.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-2 p-2 text-xs">
              <span>{day === 'today' ? 'Is today like your last plan?' : 'Is tomorrow like your last plan?'}</span>
              <Button size="sm" onClick={() => update((d) => reuseLastPlan(d, day))}>
                Use it again
              </Button>
            </div>
          )}
          <p role="status" className="text-xs text-red-600 empty:hidden dark:text-red-400">
            {message}
          </p>
          <Timeline
            key={day}
            boxes={boxes}
            minute={day === 'today' ? minute : null}
            onAdd={(start) => edit({ text: '', start, minutes: roomAt(boxes, start) })}
            onEdit={edit}
            onDrop={drop}
          />
          <label className="flex flex-wrap items-center gap-2 text-xs text-muted">
            When a block starts
            <select
              className="rounded-md border border-border bg-surface px-2 py-1 text-fg"
              value={data.settings.planStart}
              onChange={(e) => {
                const planStart = e.target.value as PlanStart;
                void update((d) => ({ ...d, settings: { ...d.settings, planStart } }));
              }}
            >
              {(Object.keys(START_LABEL) as PlanStart[]).map((k) => (
                <option key={k} value={k}>
                  {START_LABEL[k]}
                </option>
              ))}
            </select>
            {data.settings.planStart === 'focus' && <span>Blocks that aren't tasks, such as lunch, only notify you.</span>}
          </label>
        </Card>
      </div>
    </section>
  );
}

/** One word or two for each weekday, set once. */
function DayThemes() {
  const { settings, update } = useKanso();
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-3">
      <p className="text-xs text-muted">Give a weekday one kind of work, so you switch less. Leave a day empty for no theme.</p>
      {[1, 2, 3, 4, 5, 6, 0].map((weekday) => (
        <label key={weekday} className="flex items-center gap-2 text-sm">
          {/* 2 January 2000 was a Sunday. */}
          <span className="w-24 shrink-0">{new Date(2000, 0, 2 + weekday).toLocaleDateString(undefined, { weekday: 'long' })}</span>
          <input
            className={inputClass}
            defaultValue={settings.dayThemes[weekday]}
            placeholder={weekday === 1 ? 'Such as Planning' : undefined}
            maxLength={40}
            onChange={(e) => {
              const theme = e.target.value;
              void update((d) => setTheme(d, weekday, theme));
            }}
          />
        </label>
      ))}
    </div>
  );
}

/** A task open for this long may need an easier start. */
const STUCK_MS = 3 * 24 * 60 * 60_000;

/** Every open task, with ways to make it a priority or give it a time. */
function BrainDump({ day, onPlan }: { day: PlanDay; onPlan: (item: Dragged) => void }) {
  const data = useKanso();
  const { update } = data;
  const [text, setText] = useState('');
  const [marks, setMarks] = useState<Marks>({});
  /** The task in the larger view. */
  const [opened, setOpened] = useState<string | null>(null);
  const topThree = todaysTopThree(data);
  const planned = { today: todaysBoxes(data), tomorrow: boxesOn(data, 'tomorrow') };
  const free = topThree.findIndex((i) => !i.text);
  const open = byImportance(data.tasks.filter((t) => !t.completed));
  // One nudge at a time, for a task that has been waiting for days.
  const stuck = open.find((t) => !t.firstStep && Date.now() - t.createdAt > STUCK_MS);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText('');
    setMarks({});
    void update((d) => addTask(d, value, undefined, marks));
  };

  return (
    <Card className="flex flex-col gap-3 p-5">
      <h3 className="text-sm font-medium">Brain dump</h3>
      <form onSubmit={add} className="flex flex-col gap-2">
        <input
          className={inputClass}
          placeholder="What's on your mind?"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Add a task"
        />
        <div className="flex items-center justify-between gap-2">
          <MarkFields value={marks} onChange={setMarks} />
          <Button type="submit" size="sm" variant="primary" disabled={!text.trim()}>
            Add
          </Button>
        </div>
      </form>
      {open.length === 0 ? (
        <Empty>Your open tasks show here.</Empty>
      ) : (
        <ul className="flex max-h-[32rem] flex-col gap-0.5 overflow-y-auto">
          {open.map((t) => {
            const at = (d: PlanDay) => planned[d].find((b) => b.taskId === t.id);
            const [today, tomorrow] = [at('today'), at('tomorrow')];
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
                <OpenText label={`Task: ${t.text.slice(0, 80)}`} onOpen={() => setOpened(t.id)} className="min-w-0 flex-1 break-words">
                  {t.text}
                  <TaskInfo task={t} />
                  {today && <span className="block text-xs text-muted">Planned at {formatMinute(today.start)}</span>}
                  {tomorrow && <span className="block text-xs text-muted">Planned tomorrow at {formatMinute(tomorrow.start)}</span>}
                  {t === stuck && (
                    <button type="button" onClick={() => setOpened(t.id)} className="block text-left text-xs font-medium text-accent hover:underline">
                      Hard to start? Add a small first step
                    </button>
                  )}
                </OpenText>
                <ImportantButton task={t} />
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
                {!at(day) && (
                  <Button size="sm" variant="ghost" onClick={() => onPlan({ text: t.text, taskId: t.id })} aria-label={`Give "${t.text}" a time`}>
                    Plan
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {opened && <ItemDialog key={opened} id={opened} onClose={() => setOpened(null)} />}
    </Card>
  );
}

function BoxForm({ day, draft, boxes, onClose }: { day: PlanDay; draft: Draft; boxes: TimeBox[]; onClose: () => void }) {
  const { tasks, topThree, nextTopThree, timings, update } = useKanso();
  const [text, setText] = useState(draft.text);
  const [start, setStart] = useState(draft.start);
  const [minutes, setMinutes] = useState(draft.minutes);
  const [hinted, setHinted] = useState(false);
  const listId = useId();
  const form = useRef<HTMLFormElement>(null);
  const suggestions = new Set([
    ...todaysTopThree({ topThree, nextTopThree }).filter((i) => i.text && !i.done).map((i) => i.text),
    ...tasks.filter((t) => !t.completed).map((t) => t.text),
  ]);
  const hint = hinted ? null : lengthHint({ timings }, text, minutes);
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
    void update((d) => saveBox(d, { id: draft.id, text, taskId, start, minutes }, day));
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
            {[...new Set([...LENGTHS, draft.minutes, minutes])]
              .sort((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {lengthLabel(m)}
                </option>
              ))}
          </select>
        </label>
      </div>
      {hint && hint.minutes !== minutes && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {hint.took ? `Similar work took you about ${lengthLabel(hint.took)}.` : `Your blocks usually take ${hint.factor} times as long as planned.`}
          <Button
            size="sm"
            onClick={() => {
              setMinutes(hint.minutes);
              setHinted(true);
            }}
          >
            Use {lengthLabel(hint.minutes)}
          </Button>
        </p>
      )}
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
              void update((d) => removeBox(d, draft.id!, day));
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
  /** The current time, or null when this isn't today. */
  minute: number | null;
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

  // Start with the current time in view, or the morning.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = top(minute ?? 9 * 60) - 90;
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
            const active = minute !== null && b.start <= minute && minute < boxEnd(b);
            return (
              <li
                key={b.id}
                {...dragItem({ id: b.id, text: b.text, taskId: b.taskId })}
                className={`absolute left-16 right-1 flex cursor-grab gap-2 overflow-hidden rounded border-l-4 border-accent bg-surface-2 px-2 ${
                  short ? 'items-center' : 'items-start py-1.5'
                } ${b.minutes < 30 ? 'text-[11px] leading-none' : 'text-sm'} ${active && !b.done ? 'ring-1 ring-inset ring-accent' : ''} ${b.done ? 'opacity-60' : ''}`}
                style={{ top: top(b.start) + 1, height: b.minutes * PX - 2 }}
              >
                {minute !== null && (
                  <input
                    type="checkbox"
                    checked={b.done}
                    onChange={() => update((d) => toggleBox(d, b.id))}
                    className={`shrink-0 accent-[var(--k-accent)] ${b.minutes < 30 ? 'h-3 w-3' : ''} ${short ? '' : 'mt-1'}`}
                    aria-label={`Mark "${b.text}" done`}
                  />
                )}
                <button type="button" onClick={() => onEdit(b)} className="min-w-0 flex-1 text-left" aria-label={`Edit "${b.text}", ${formatMinute(b.start)} to ${formatMinute(boxEnd(b))}`}>
                  <span className={`block truncate ${b.done ? 'line-through' : ''}`}>{b.text}</span>
                  {!short && (
                    <span className="block text-xs text-muted">
                      {formatMinute(b.start)} to {formatMinute(boxEnd(b))}
                      {(b.spent ?? 0) >= 1 && ` · ${lengthLabel(Math.round(b.spent!))} of focus`}
                    </span>
                  )}
                </button>
                {minute !== null && !b.done && !focusState.isActive && (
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
        {minute !== null && minute >= from && minute <= to && (
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-red-500" style={{ top: top(minute) }} aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
