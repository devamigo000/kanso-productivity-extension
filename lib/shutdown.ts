/** Closing the workday: what got done, what is left, and what tomorrow starts with. */
import { addTask, byImportance } from './data';
import { boxesOn, dateOf, minuteOfDay, todaysBoxes, todaysTopThree } from './plan';
import { todayKey } from './focus';
import type { KansoData, TimeBox, TopThree } from './types';

/** From this hour the popup offers to close the day, unless a reminder time is set. */
const EVENING = 16 * 60;

export const isClosed = ({ shutdown }: Pick<KansoData, 'shutdown'>) => shutdown.date === todayKey();

const minutesOf = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Late enough in the day to offer closing it. */
export function isEvening({ shutdown }: Pick<KansoData, 'shutdown'>, minute = minuteOfDay()): boolean {
  return minute >= (shutdown.remindAt ? minutesOf(shutdown.remindAt) : EVENING);
}

/** The reminder's time has come, and it wasn't shown or needed today. */
export function reminderDue({ shutdown }: Pick<KansoData, 'shutdown'>, minute = minuteOfDay()): boolean {
  return !!shutdown.remindAt && !isClosed({ shutdown }) && shutdown.reminded !== todayKey() && minute >= minutesOf(shutdown.remindAt);
}

export function setShutdownReminder(data: KansoData, remindAt: string | null): KansoData {
  // A time that has passed starts tomorrow.
  const reminded = remindAt && minutesOf(remindAt) <= minuteOfDay() ? todayKey() : '';
  return { ...data, shutdown: { ...data.shutdown, remindAt, reminded } };
}

export interface Finished {
  id: string;
  text: string;
  planned?: number;
  /** Minutes of focus. Missing when the timer wasn't used. */
  actual?: number;
}

/** Everything ticked off today: tasks, and blocks and priorities that aren't tasks. */
export function finishedToday(data: KansoData): Finished[] {
  const today = todayKey();
  const tasks = data.tasks.filter((t) => t.completedAt && todayKey(new Date(t.completedAt)) === today);
  const known = new Set(tasks.map((t) => t.text));
  const boxes = todaysBoxes(data).filter((b) => b.done && !known.has(b.text));
  for (const b of boxes) known.add(b.text);
  const priorities = todaysTopThree(data).filter((i) => i.done && i.text && !known.has(i.text));
  const items = [...tasks, ...boxes, ...priorities.map((i, n) => ({ id: `top-${n}`, text: i.text }))];
  return items.map(({ id, text }) => {
    const timing = data.timings.find((t) => t.id === id);
    return { id, text, planned: timing?.planned, actual: timing?.actual };
  });
}

/** Today's blocks for work that isn't finished. Others, such as lunch, simply passed. */
export function leftToday(data: KansoData): TimeBox[] {
  const priorities = new Set(todaysTopThree(data).map((i) => i.text));
  return todaysBoxes(data).filter((b) => !b.done && (b.taskId || b.spent || priorities.has(b.text)));
}

/** What tomorrow could start with: today's unfinished priorities, tomorrow's blocks, then tasks, important ones first. */
export function candidates(data: KansoData): { text: string; taskId?: string }[] {
  const open = byImportance(data.tasks.filter((t) => !t.completed));
  const all = [
    ...todaysTopThree(data).filter((i) => i.text && !i.done),
    ...boxesOn(data, 'tomorrow').filter((b) => b.taskId && !b.done),
    ...open.map((t) => ({ text: t.text, taskId: t.id })),
  ];
  return [...new Map(all.map(({ text, taskId }) => [text, { text, taskId }])).values()];
}

/** Close the day with tomorrow's priorities. Without any, today's unfinished ones carry over as usual. */
export function closeDay(data: KansoData, priorities: string[]): KansoData {
  const picked = priorities.map((p) => p.trim()).filter(Boolean);
  let next: KansoData = { ...data, shutdown: { ...data.shutdown, date: todayKey() } };
  if (!picked.length) return { ...next, nextTopThree: { date: '', items: [] } };
  // A priority that was only ever typed into the top 3 would be lost, so it becomes a task.
  for (const { text, done } of todaysTopThree(data)) {
    if (text && !done && !picked.includes(text) && !next.tasks.some((t) => !t.completed && t.text === text)) next = addTask(next, text);
  }
  const items: TopThree['items'] = picked.map((text) => ({ text, done: false, taskId: next.tasks.find((t) => !t.completed && t.text === text)?.id }));
  return { ...next, nextTopThree: { date: todayKey(dateOf('tomorrow')), items } };
}
