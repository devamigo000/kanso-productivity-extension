/** Timeboxing: today's plan gives each task a set time. Times are minutes from local midnight. */
import { toggleTask } from './data';
import { isBlocking, startFocus, todayKey } from './focus';
import { newId } from './id';
import { countFocus, logTiming } from './timing';
import type { KansoData, Task, TimeBox, TopThree } from './types';

/** The smallest step a block can start or end on. */
export const STEP = 15;
export const DAY = 24 * 60;
export const DEFAULT_MINUTES = 30;

/** The hours the timeline shows. It grows to fit blocks outside them. */
const FIRST_HOUR = 6;
const LAST_HOUR = 23;

export function minuteOfDay(now = Date.now()): number {
  const d = new Date(now);
  return d.getHours() * 60 + d.getMinutes();
}

export function formatMinute(minute: number): string {
  return new Date(2000, 0, 1, 0, minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export const boxEnd = (box: Pick<TimeBox, 'start' | 'minutes'>) => box.start + box.minutes;

type Plans = Pick<KansoData, 'dayPlan' | 'nextPlan'>;

/** Which plan: only today and tomorrow can be planned. */
export type PlanDay = 'today' | 'tomorrow';

export function dateOf(day: PlanDay, now = Date.now()): Date {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (day === 'today' ? 0 : 1));
}

/** The stored plans with a plan made ahead moved into place once its day has come. */
function currentPlans({ dayPlan, nextPlan }: Plans, now = Date.now()): Plans {
  const due = nextPlan.boxes.length > 0 && nextPlan.date <= todayKey(new Date(now)) && nextPlan.date > dayPlan.date;
  return due ? { dayPlan: nextPlan, nextPlan: { date: '', boxes: [] } } : { dayPlan, nextPlan };
}

/** The blocks of one day, earliest first. */
export function boxesOn(data: Plans, day: PlanDay, now = Date.now()): TimeBox[] {
  const { dayPlan, nextPlan } = currentPlans(data, now);
  const plan = day === 'today' ? dayPlan : nextPlan;
  return plan.date === todayKey(dateOf(day, now)) ? plan.boxes : [];
}

export const todaysBoxes = (data: Plans, now = Date.now()) => boxesOn(data, 'today', now);

/** First and last minute the timeline shows. */
export function dayRange(boxes: TimeBox[]): { from: number; to: number } {
  return {
    from: Math.min(FIRST_HOUR * 60, ...boxes.map((b) => Math.floor(b.start / 60) * 60)),
    to: Math.max(LAST_HOUR * 60, ...boxes.map((b) => Math.ceil(boxEnd(b) / 60) * 60)),
  };
}

/** The block already using some of this time, if there is one. */
export function conflict(boxes: TimeBox[], start: number, minutes: number, ignoreId?: string): TimeBox | undefined {
  return boxes.find((b) => b.id !== ignoreId && start < boxEnd(b) && b.start < start + minutes);
}

/** How long a block starting here can be before it runs into the next one, up to `wanted`. */
export function roomAt(boxes: TimeBox[], start: number, wanted = DEFAULT_MINUTES): number {
  const next = Math.min(DAY, ...boxes.filter((b) => b.start >= start).map((b) => b.start));
  return Math.min(wanted, next - start);
}

/** The earliest free start at or after `from` that ends by `to`. */
export function firstFree(boxes: TimeBox[], from: number, minutes: number, to = DAY): number | null {
  for (let start = Math.ceil(from / STEP) * STEP; start + minutes <= to; start += STEP) {
    if (!conflict(boxes, start, minutes)) return start;
  }
  return null;
}

/** The block to work on now, and the next one coming up. Finished blocks don't count. */
export function nowAndNext(boxes: TimeBox[], minute: number): { current?: TimeBox; next?: TimeBox } {
  const open = boxes.filter((b) => !b.done);
  return {
    current: open.find((b) => b.start <= minute && minute < boxEnd(b)),
    next: open.find((b) => b.start > minute),
  };
}

/** Blocks whose time has gone by without being finished. */
export function missedBoxes(boxes: TimeBox[], minute: number): TimeBox[] {
  return boxes.filter((b) => !b.done && boxEnd(b) <= minute);
}

function withBoxes(data: KansoData, boxes: TimeBox[], day: PlanDay = 'today'): KansoData {
  const plan = { date: todayKey(dateOf(day)), boxes: [...boxes].sort((a, b) => a.start - b.start) };
  return { ...data, ...currentPlans(data), [day === 'today' ? 'dayPlan' : 'nextPlan']: plan };
}

/** A block set to a time that has already begun needs no notification. */
const announcedAt = (start: number, day: PlanDay = 'today') => (day === 'today' && start <= minuteOfDay() ? true : undefined);

/** Add a block or, with the id of one in that day's plan, change it. The caller checks that the time is free. */
export function saveBox(
  data: KansoData,
  fields: { id?: string; text: string; taskId?: string; start: number; minutes: number },
  day: PlanDay = 'today',
): KansoData {
  const { start, minutes } = fields;
  const text = fields.text.trim();
  const boxes = boxesOn(data, day);
  const old = boxes.find((b) => b.id === fields.id);
  const [linked, taskId] = linkTask(data, text, fields.taskId);
  // Time already spent stays with the block unless it is now about something else.
  const spent = old?.text === text ? old.spent : undefined;
  const box: TimeBox = { id: old?.id ?? newId(), text, taskId, start, minutes, done: old?.done ?? false, spent };
  const timing = old?.start === start ? { announced: old.announced, remindAt: old.remindAt, started: old.started } : { announced: announcedAt(start, day) };
  return withBoxes(linked, [...boxes.filter((b) => b !== old), { ...box, ...timing }], day);
}

/**
 * The task a block is for: the one given, or an open one with the same text. A priority typed straight into the top 3
 * becomes a task, so ticking it off in one place ticks it off everywhere. Anything else, such as lunch, stays out of the task list.
 */
function linkTask(data: KansoData, text: string, taskId?: string): [KansoData, string | undefined] {
  const task = data.tasks.find((t) => t.id === taskId) ?? data.tasks.find((t) => !t.completed && t.text === text);
  if (task) return [linkPriority(data, text, task.id), task.id];
  const priority = todaysTopThree(data).find((i) => i.text === text && !i.done);
  if (!priority) return [data, undefined];
  const created: Task = { id: newId(), text, completed: false, createdAt: Date.now() };
  return [linkPriority({ ...data, tasks: [created, ...data.tasks] }, text, created.id), created.id];
}

function linkPriority(data: KansoData, text: string, taskId: string): KansoData {
  const items = todaysTopThree(data);
  if (!items.some((i) => i.text === text && !i.done && !i.taskId)) return data;
  return { ...data, topThree: { date: todayKey(), items: items.map((i) => (i.text === text && !i.done ? { ...i, taskId } : i)) } };
}

export function removeBox(data: KansoData, id: string, day: PlanDay = 'today'): KansoData {
  return withBoxes(data, boxesOn(data, day).filter((b) => b.id !== id), day);
}

function changeBox(data: KansoData, id: string, patch: Partial<TimeBox>): KansoData {
  return withBoxes(data, todaysBoxes(data).map((b) => (b.id === id ? { ...b, ...patch } : b)));
}

/** Tick a block, along with its task if it has one. */
export function toggleBox(data: KansoData, id: string): KansoData {
  const box = todaysBoxes(data).find((b) => b.id === id);
  if (!box) return data;
  if (data.tasks.some((t) => t.id === box.taskId && t.completed === box.done)) return toggleTask(data, box.taskId!);
  const { goal } = data.focusState;
  if (!box.done && (goal?.boxId === id || goal?.text === box.text)) data = countFocus(data);
  const { text, minutes, spent } = todaysBoxes(data).find((b) => b.id === id)!;
  return changeBox(logTiming(data, { id, text, planned: minutes, spent }, !box.done), id, { done: !box.done });
}

export function markAnnounced(data: KansoData, id: string): KansoData {
  return changeBox(data, id, { announced: true });
}

/** Notify about a block again in a few minutes. */
export function remindAgain(data: KansoData, id: string, minutes: number): KansoData {
  return changeBox(data, id, { announced: undefined, remindAt: minuteOfDay() + minutes });
}

/** Move missed blocks into the first free times from now. Ones that no longer fit today stay where they are. */
export function moveMissed(data: KansoData, minute = minuteOfDay()): KansoData {
  let boxes = todaysBoxes(data);
  const { to } = dayRange(boxes);
  for (const box of missedBoxes(boxes, minute)) {
    const start = firstFree(boxes, minute, box.minutes, to);
    if (start === null) continue;
    boxes = boxes.map((b) => (b.id === box.id ? { ...b, start, announced: announcedAt(start), remindAt: undefined, started: undefined } : b));
  }
  return withBoxes(data, boxes);
}

/** Move missed blocks to tomorrow. */
export function moveMissedToTomorrow(data: KansoData, minute = minuteOfDay()): KansoData {
  return moveToTomorrow(data, missedBoxes(todaysBoxes(data), minute).map((b) => b.id));
}

/** Move blocks to tomorrow, at the same time where it is free. Ones that don't fit stay where they are. */
export function moveToTomorrow(data: KansoData, ids: string[]): KansoData {
  let today = todaysBoxes(data);
  let tomorrow = boxesOn(data, 'tomorrow');
  for (const box of today.filter((b) => ids.includes(b.id))) {
    const start = firstFree(tomorrow, box.start, box.minutes) ?? firstFree(tomorrow, FIRST_HOUR * 60, box.minutes);
    if (start === null) continue;
    today = today.filter((b) => b !== box);
    tomorrow = [...tomorrow, { ...box, start, announced: undefined, remindAt: undefined, started: undefined }];
  }
  return withBoxes(withBoxes(data, today), tomorrow, 'tomorrow');
}

/** The blocks an empty day can copy from the plan before it: all but the ones whose task is finished or deleted. */
export function reusableBoxes(data: Plans & Pick<KansoData, 'tasks'>, day: PlanDay): TimeBox[] {
  if (boxesOn(data, day).length) return [];
  const { dayPlan } = currentPlans(data);
  return dayPlan.boxes.filter((b) => !b.taskId || data.tasks.some((t) => t.id === b.taskId && !t.completed));
}

export function reuseLastPlan(data: KansoData, day: PlanDay): KansoData {
  const copy = ({ text, taskId, start, minutes }: TimeBox): TimeBox => ({ id: newId(), text, taskId, start, minutes, done: false, announced: announcedAt(start, day) });
  return withBoxes(data, reusableBoxes(data, day).map(copy), day);
}

/** A theme for the day, such as "Marketing". */
export function themeOn({ settings }: Pick<KansoData, 'settings'>, date: Date): string {
  return settings.dayThemes[date.getDay()] ?? '';
}

export function setTheme(data: KansoData, weekday: number, theme: string): KansoData {
  return { ...data, settings: { ...data.settings, dayThemes: { ...data.settings.dayThemes, [weekday]: theme.trim() } } };
}

/** Start the focus timer for a block: until it ends if its time is now, or else for its full length. */
export function startBox(data: KansoData, id: string, minute = minuteOfDay()): KansoData {
  const box = todaysBoxes(data).find((b) => b.id === id);
  // A break gives way, but not other focused work.
  if (!box || isBlocking(data.focusState)) return data;
  const left = box.start <= minute ? boxEnd(box) - minute : 0;
  return startFocus(changeBox(data, id, { announced: true, started: true }), 'work', { text: box.text, taskId: box.taskId, boxId: box.id }, left >= 5 ? left : box.minutes);
}

type Priorities = Pick<KansoData, 'topThree' | 'nextTopThree'>;

/** The stored priorities for today, or the last ones before it. Ones picked the evening before take over when their day comes. */
function latestTopThree({ topThree, nextTopThree }: Priorities): TopThree {
  return nextTopThree.date && nextTopThree.date <= todayKey() && nextTopThree.date > topThree.date ? nextTopThree : topThree;
}

const three = (items: TopThree['items']) => [0, 1, 2].map((i) => items[i] ?? { text: '', done: false });

/** Today's three priorities; earlier unfinished ones are carried over. */
export function todaysTopThree(data: Priorities): TopThree['items'] {
  const { date, items } = latestTopThree(data);
  return three(date === todayKey() ? items : items.filter((i) => !i.done && i.text));
}

export function setPriority(data: KansoData, index: number, item: TopThree['items'][number]): KansoData {
  return { ...data, topThree: { date: todayKey(), items: todaysTopThree(data).map((it, i) => (i === index ? item : it)) } };
}

/** The priorities already picked for tomorrow. */
export function tomorrowsTopThree({ nextTopThree }: Pick<KansoData, 'nextTopThree'>): TopThree['items'] {
  return three(nextTopThree.date === todayKey(dateOf('tomorrow')) ? nextTopThree.items : []);
}

/** Tick a priority, along with its task if it has one. */
export function togglePriority(data: KansoData, index: number): KansoData {
  const item = todaysTopThree(data)[index];
  if (!item) return data;
  if (data.tasks.some((t) => t.id === item.taskId && t.completed === item.done)) return toggleTask(data, item.taskId!);
  return setPriority(data, index, { ...item, done: !item.done });
}
