/** How long work really takes: focus time per task and block, and what it says about the next plan. */
import { todayKey } from './day';
import type { DayPlan, Goal, KansoData, TimeBox, Timing } from './types';

/** Less focus time than this says nothing about how long the work takes. */
const MIN_MINUTES = 5;
const KEEP = 200;
/** Finished blocks needed before Kanso says how far off the user's plans usually are. */
const ENOUGH = 3;
const LONGEST = 240;
const STEP = 15;

/** The blocks of today and tomorrow. An old plan stays stored until the next one is made. */
const currentBoxes = ({ dayPlan, nextPlan }: KansoData) => [dayPlan, nextPlan].filter((p) => p.date >= todayKey()).flatMap((p) => p.boxes);

const isFor = (box: TimeBox, goal: Goal) => (goal.taskId ? box.taskId === goal.taskId : box.text === goal.text);

/** The block a session is for: the one it was started from, or else the latest one for the same work that has begun. */
function boxOf(data: KansoData, goal: Goal, now: number): TimeBox | undefined {
  const today = [data.dayPlan, data.nextPlan].find((p) => p.date === todayKey(new Date(now)))?.boxes ?? [];
  const open = today.filter((b) => !b.done && isFor(b, goal));
  const minute = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  return open.find((b) => b.id === goal.boxId) ?? open.filter((b) => b.start <= minute).at(-1) ?? open[0];
}

const changeBoxes = (data: KansoData, id: string, change: (box: TimeBox) => TimeBox): KansoData => {
  const plan = (p: DayPlan): DayPlan => ({ ...p, boxes: p.boxes.map((b) => (b.id === id ? change(b) : b)) });
  return { ...data, dayPlan: plan(data.dayPlan), nextPlan: plan(data.nextPlan) };
};

/** Before any time goes into a task, remember how long the plan gives it. */
export function notePlanned(data: KansoData): KansoData {
  const { goal, mode } = data.focusState;
  if (mode !== 'work' || !goal?.taskId) return data;
  const planned = currentBoxes(data)
    .filter((b) => b.taskId === goal.taskId)
    .reduce((sum, b) => sum + b.minutes, 0);
  return { ...data, tasks: data.tasks.map((t) => (t.id === goal.taskId && !t.spent ? { ...t, planned: planned || undefined } : t)) };
}

/** Add the running session's time so far to its task and block. Safe to call more than once. */
export function countFocus(data: KansoData, now = Date.now()): KansoData {
  const { isActive, mode, startedAt, endTime, countedTo, goal } = data.focusState;
  if (!isActive || mode !== 'work' || !startedAt || !goal) return data;
  const to = Math.min(now, endTime ?? now);
  const minutes = (to - Math.max(startedAt, countedTo ?? 0)) / 60_000;
  if (minutes <= 0) return data;
  const box = boxOf(data, goal, now);
  const next: KansoData = {
    ...data,
    focusState: { ...data.focusState, countedTo: to },
    tasks: data.tasks.map((t) => (t.id === goal.taskId && !t.completed ? { ...t, spent: (t.spent ?? 0) + minutes } : t)),
  };
  return box ? changeBoxes(next, box.id, (b) => ({ ...b, spent: (b.spent ?? 0) + minutes })) : next;
}

/** Keep how long a task or block took once it is done. Undoing it takes that back. */
export function logTiming(data: KansoData, item: { id: string; text: string; planned?: number; spent?: number }, done: boolean): KansoData {
  const others = data.timings.filter((t) => t.id !== item.id);
  const actual = Math.round(item.spent ?? 0);
  if (!done || actual < MIN_MINUTES) return others.length === data.timings.length ? data : { ...data, timings: others };
  const timing: Timing = { id: item.id, text: item.text, planned: item.planned, actual, finishedAt: Date.now() };
  return { ...data, timings: [timing, ...others].slice(0, KEEP) };
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

/** Words that say what the work is. Numbers don't: "Write chapter 3" is like "Write chapter 4". */
const words = (text: string) => new Set(text.toLowerCase().split(/[^\p{L}\p{N}\p{M}]+/u).filter((w) => w.length > 1 && !/^\p{N}+$/u.test(w)));

function similar(a: string, b: string): boolean {
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) return true;
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared >= 2 && shared / (x.size + y.size - shared) >= 0.5;
}

/** Up to the next step a block can end on. */
const asLength = (minutes: number) => Math.min(LONGEST, Math.max(STEP, Math.ceil(minutes / STEP) * STEP));

export interface LengthHint {
  /** The length to use, in minutes. */
  minutes: number;
  /** Minutes that similar work took, or how many times longer than planned work usually takes. */
  took?: number;
  factor?: number;
}

/** A better length for a block, going by similar finished work or else by how far off plans usually are. */
export function lengthHint({ timings }: Pick<KansoData, 'timings'>, text: string, planned: number): LengthHint | null {
  if (!text.trim()) return null;
  const alike = timings.filter((t) => similar(t.text, text)).slice(0, 5);
  if (alike.length) {
    const took = Math.round(median(alike.map((t) => t.actual)));
    return { minutes: asLength(took), took };
  }
  const ratios = timings.filter((t) => t.planned).slice(0, 20).map((t) => t.actual / t.planned!);
  if (ratios.length < ENOUGH) return null;
  const factor = Math.round(median(ratios) * 10) / 10;
  // Finishing early is no reason to plan less time: only the timed part counts, and other work may differ.
  return factor >= 1.2 ? { minutes: asLength(planned * factor), factor } : null;
}
