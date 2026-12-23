/** Timeboxing: today's plan gives each task a set time. Times are minutes from local midnight. */
import { toggleTask } from './data';
import { startFocus, todayKey } from './focus';
import { newId } from './id';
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

/** Today's blocks, earliest first. A plan from another day doesn't count. */
export function todaysBoxes({ dayPlan }: Pick<KansoData, 'dayPlan'>, now = Date.now()): TimeBox[] {
  return dayPlan.date === todayKey(new Date(now)) ? dayPlan.boxes : [];
}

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

function withBoxes(data: KansoData, boxes: TimeBox[]): KansoData {
  return { ...data, dayPlan: { date: todayKey(), boxes: [...boxes].sort((a, b) => a.start - b.start) } };
}

/** A block set to a time that has already begun needs no notification. */
const announcedAt = (start: number) => (start <= minuteOfDay() ? true : undefined);

/** Add a block or, with the id of one in today's plan, change it. The caller checks that the time is free. */
export function saveBox(data: KansoData, fields: { id?: string; text: string; taskId?: string; start: number; minutes: number }): KansoData {
  const { start, minutes } = fields;
  const text = fields.text.trim();
  const boxes = todaysBoxes(data);
  const old = boxes.find((b) => b.id === fields.id);
  const [linked, taskId] = linkTask(data, text, fields.taskId);
  const announced = old?.start === start ? old.announced : announcedAt(start);
  const box: TimeBox = { id: old?.id ?? newId(), text, taskId, start, minutes, done: old?.done ?? false, announced };
  return withBoxes(linked, [...boxes.filter((b) => b !== old), box]);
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

export function removeBox(data: KansoData, id: string): KansoData {
  return withBoxes(data, todaysBoxes(data).filter((b) => b.id !== id));
}

/** Tick a block, along with its task if it has one. */
export function toggleBox(data: KansoData, id: string): KansoData {
  const box = todaysBoxes(data).find((b) => b.id === id);
  if (!box) return data;
  if (data.tasks.some((t) => t.id === box.taskId && t.completed === box.done)) return toggleTask(data, box.taskId!);
  return withBoxes(data, todaysBoxes(data).map((b) => (b.id === id ? { ...b, done: !b.done } : b)));
}

export function markAnnounced(data: KansoData, id: string): KansoData {
  return withBoxes(data, todaysBoxes(data).map((b) => (b.id === id ? { ...b, announced: true } : b)));
}

/** Move missed blocks into the first free times from now. Ones that no longer fit today stay where they are. */
export function moveMissed(data: KansoData, minute = minuteOfDay()): KansoData {
  let boxes = todaysBoxes(data);
  const { to } = dayRange(boxes);
  for (const box of missedBoxes(boxes, minute)) {
    const start = firstFree(boxes, minute, box.minutes, to);
    if (start === null) continue;
    boxes = boxes.map((b) => (b.id === box.id ? { ...b, start, announced: announcedAt(start) } : b));
  }
  return withBoxes(data, boxes);
}

/** The blocks of the last plan that can be used again: all but the ones whose task is finished or deleted. */
export function reusableBoxes({ dayPlan, tasks }: Pick<KansoData, 'dayPlan' | 'tasks'>): TimeBox[] {
  if (dayPlan.date === todayKey()) return [];
  return dayPlan.boxes.filter((b) => !b.taskId || tasks.some((t) => t.id === b.taskId && !t.completed));
}

export function reuseLastPlan(data: KansoData): KansoData {
  return withBoxes(
    data,
    reusableBoxes(data).map((b) => ({ ...b, id: newId(), done: false, announced: announcedAt(b.start) })),
  );
}

/** Start the focus timer for a block: until it ends if its time is now, or else for its full length. */
export function startBox(data: KansoData, id: string, minute = minuteOfDay()): KansoData {
  const box = todaysBoxes(data).find((b) => b.id === id);
  if (!box || data.focusState.isActive) return data;
  const left = box.start <= minute ? boxEnd(box) - minute : 0;
  return startFocus(data, 'work', { text: box.text, taskId: box.taskId }, left >= 5 ? left : box.minutes);
}

/** Today's three priorities; yesterday's unfinished ones are carried over. */
export function todaysTopThree({ topThree }: Pick<KansoData, 'topThree'>): TopThree['items'] {
  const base = topThree.date === todayKey() ? topThree.items : topThree.items.filter((i) => !i.done && i.text);
  return [0, 1, 2].map((i) => base[i] ?? { text: '', done: false });
}

export function setPriority(data: KansoData, index: number, item: TopThree['items'][number]): KansoData {
  return { ...data, topThree: { date: todayKey(), items: todaysTopThree(data).map((it, i) => (i === index ? item : it)) } };
}

/** Tick a priority, along with its task if it has one. */
export function togglePriority(data: KansoData, index: number): KansoData {
  const item = todaysTopThree(data)[index];
  if (!item) return data;
  if (data.tasks.some((t) => t.id === item.taskId && t.completed === item.done)) return toggleTask(data, item.taskId!);
  return setPriority(data, index, { ...item, done: !item.done });
}
