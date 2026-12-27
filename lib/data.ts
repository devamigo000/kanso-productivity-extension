import { newId } from './id';
import { keepVideos, type TakenTime } from './noteVideos';
import { countFocus, logTiming } from './timing';
import type { KansoData, Note, Routine, Session, Task, Workspace } from './types';

export function findSession(data: KansoData, sessionId: string): { ws: Workspace; session: Session } | null {
  for (const ws of data.workspaces) {
    const session = ws.sessions.find((s) => s.id === sessionId);
    if (session) return { ws, session };
  }
  return null;
}

export function addSession(data: KansoData, workspaceId: string, session: Session): KansoData {
  const exists = data.workspaces.some((w) => w.id === workspaceId);
  const target = exists ? workspaceId : data.workspaces[0]?.id;
  return {
    ...data,
    workspaces: data.workspaces.map((w) =>
      w.id === target ? { ...w, sessions: [session, ...w.sessions] } : w,
    ),
  };
}

export function removeSession(data: KansoData, sessionId: string): KansoData {
  return {
    ...data,
    workspaces: data.workspaces.map((w) => ({ ...w, sessions: w.sessions.filter((s) => s.id !== sessionId) })),
  };
}

export function moveSession(data: KansoData, sessionId: string, toWorkspaceId: string): KansoData {
  const found = findSession(data, sessionId);
  if (!found || found.ws.id === toWorkspaceId) return data;
  return addSession(removeSession(data, sessionId), toWorkspaceId, found.session);
}

export function renameSession(data: KansoData, sessionId: string, title: string): KansoData {
  return {
    ...data,
    workspaces: data.workspaces.map((w) => ({
      ...w,
      sessions: w.sessions.map((s) => (s.id === sessionId ? { ...s, title } : s)),
    })),
  };
}

export const WORKSPACE_COLORS = ['#64748b', '#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a'];

export function addWorkspace(data: KansoData, name: string, color: string): KansoData {
  return { ...data, workspaces: [...data.workspaces, { id: newId(), name, color, sessions: [] }] };
}

export function updateWorkspace(data: KansoData, id: string, patch: Partial<Pick<Workspace, 'name' | 'color' | 'pinned'>>): KansoData {
  return { ...data, workspaces: data.workspaces.map((w) => (w.id === id ? { ...w, ...patch } : w)) };
}

/** Delete a workspace. Its sessions move to the first remaining workspace. */
export function deleteWorkspace(data: KansoData, id: string): KansoData {
  if (data.workspaces.length <= 1) return data;
  const doomed = data.workspaces.find((w) => w.id === id);
  if (!doomed) return data;
  const [first, ...others] = data.workspaces.filter((w) => w.id !== id);
  if (!first) return data;
  return {
    ...data,
    workspaces: [{ ...first, sessions: [...doomed.sessions, ...first.sessions] }, ...others],
    routines: data.routines.map((r) => (r.workspaceId === id ? { ...r, workspaceId: undefined, sessionId: undefined } : r)),
    settings: data.settings.defaultWorkspaceId === id ? { ...data.settings, defaultWorkspaceId: null } : data.settings,
  };
}

/** `taken`: video times in the text that were added from a player. */
export function addNote(data: KansoData, fields: Partial<Omit<Note, 'videos'>> & { content: string }, taken?: TakenTime[]): KansoData {
  const now = Date.now();
  const note: Note = { id: newId(), createdAt: now, updatedAt: now, ...fields, videos: keepVideos({ content: '' }, fields.content, taken) };
  return { ...data, notes: [note, ...data.notes] };
}

export function addTask(data: KansoData, text: string, sourceUrl?: string, details?: TaskDetails): KansoData {
  const task: Task = { id: newId(), text, completed: false, createdAt: Date.now(), sourceUrl, ...details };
  return { ...data, tasks: [task, ...data.tasks] };
}

/** Tick a task or untick it, also where it appears in the top 3 and the day plan. */
export function toggleTask(data: KansoData, id: string): KansoData {
  const task = data.tasks.find((t) => t.id === id);
  if (!task) return data;
  const done = !task.completed;
  // Finished while its session is still running: that time counts too.
  if (done && data.focusState.goal?.taskId === id) data = countFocus(data);
  data = logTiming(data, data.tasks.find((t) => t.id === id)!, done);
  const tick = <T extends { taskId?: string }>(items: T[]) => items.map((i) => (i.taskId === id ? { ...i, done } : i));
  return {
    ...data,
    tasks: data.tasks.map((t) => (t.id === id ? { ...t, completed: done, completedAt: done ? Date.now() : undefined, remindAt: undefined } : t)),
    topThree: { ...data.topThree, items: tick(data.topThree.items) },
    nextTopThree: { ...data.nextTopThree, items: tick(data.nextTopThree.items) },
    dayPlan: { ...data.dayPlan, boxes: tick(data.dayPlan.boxes) },
    nextPlan: { ...data.nextPlan, boxes: tick(data.nextPlan.boxes) },
  };
}

export function setReminder(data: KansoData, id: string, remindAt: number | undefined): KansoData {
  return { ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, remindAt } : t)) };
}

export type TaskDetails = Pick<Task, 'important' | 'urgent' | 'why' | 'firstStep'>;

export function updateTask(data: KansoData, id: string, patch: TaskDetails): KansoData {
  return { ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

/** Important work first, then what is only urgent. Within each, the order stays as it was. */
const rank = (t: Task) => (t.important ? 0 : 2) + (t.urgent ? 0 : 1);

export const byImportance = (tasks: Task[]): Task[] => [...tasks].sort((a, b) => rank(a) - rank(b));

export function addThought(data: KansoData, text: string): KansoData {
  return { ...data, thoughts: [...data.thoughts, { id: newId(), text, createdAt: Date.now() }] };
}

export function removeThought(data: KansoData, id: string): KansoData {
  return { ...data, thoughts: data.thoughts.filter((t) => t.id !== id) };
}

export function deleteTask(data: KansoData, id: string): KansoData {
  return { ...data, tasks: data.tasks.filter((t) => t.id !== id) };
}

/** Put a deleted item back where it was. */
function putBack<T extends { id: string }>(items: T[], item: T, index: number): T[] {
  return items.some((i) => i.id === item.id) ? items : [...items.slice(0, index), item, ...items.slice(index)];
}

export function restoreTask(data: KansoData, task: Task, index: number): KansoData {
  return { ...data, tasks: putBack(data.tasks, task, index) };
}

export function restoreNote(data: KansoData, note: Note, index: number): KansoData {
  return { ...data, notes: putBack(data.notes, note, index) };
}

/** Change a note. Only a new text counts as an update of the note itself. `taken`: video times added to that text. */
export function updateNote(data: KansoData, id: string, patch: Partial<Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'videos'>>, taken?: TakenTime[]): KansoData {
  return {
    ...data,
    notes: data.notes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n, ...patch };
      return patch.content === undefined ? next : { ...next, videos: keepVideos(n, patch.content, taken), updatedAt: Date.now() };
    }),
  };
}

/** The workspace saved tabs go to when the user hasn't picked one. */
export function defaultWorkspace(data: Pick<KansoData, 'workspaces' | 'settings'>): string {
  const { defaultWorkspaceId } = data.settings;
  return (data.workspaces.find((w) => w.id === defaultWorkspaceId) ?? data.workspaces[0])?.id ?? '';
}

export function saveRoutine(data: KansoData, routine: Routine): KansoData {
  const exists = data.routines.some((r) => r.id === routine.id);
  return { ...data, routines: exists ? data.routines.map((r) => (r.id === routine.id ? routine : r)) : [...data.routines, routine] };
}

export function deleteRoutine(data: KansoData, id: string): KansoData {
  return { ...data, routines: data.routines.filter((r) => r.id !== id) };
}

export function deleteNote(data: KansoData, id: string): KansoData {
  return { ...data, notes: data.notes.filter((n) => n.id !== id) };
}
