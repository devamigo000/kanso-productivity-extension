import type { FocusConfig, FocusMode, FocusState, Goal, KansoData } from './types';

export const MODE_LABEL: Record<FocusMode, string> = {
  work: 'Focus',
  shortBreak: 'Short break',
  longBreak: 'Long break',
};

export function modeMinutes(config: FocusConfig, mode: FocusMode): number {
  if (mode === 'work') return config.workMinutes;
  if (mode === 'shortBreak') return config.shortBreakMinutes;
  return config.longBreakMinutes;
}

export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function completedToday(state: FocusState): number {
  return state.completedDate === todayKey() ? state.completedToday : 0;
}

/** After a work session, every 4th break is a long one. */
export function nextMode(state: FocusState, justFinished: FocusMode): FocusMode {
  if (justFinished !== 'work') return 'work';
  return completedToday(state) % 4 === 0 ? 'longBreak' : 'shortBreak';
}

export function startFocus(data: KansoData, mode: FocusMode, goal: Goal | null = null, now = Date.now()): KansoData {
  const minutes = modeMinutes(data.focusConfig, mode);
  const { focusState } = data;
  const next: FocusState = { ...focusState, isActive: true, mode, startedAt: now, endTime: now + minutes * 60_000 };
  // A break keeps the note prompt and the last note; a new focus session replaces them.
  if (mode === 'work') {
    const text = goal?.text.trim() ?? '';
    next.goal = text ? { ...goal, text } : null;
    next.wrapUp = null;
    // Continuing the same work keeps the note in view.
    if (focusState.resume?.goal.text !== text) next.resume = null;
  }
  return { ...data, focusState: next };
}

/** What changes when a session ends, early or not. Ending focus asks for a note on where the user left off. */
function ended(state: FocusState): Partial<FocusState> {
  const base = { isActive: false, startedAt: null, endTime: null, goal: null };
  return state.isActive && state.mode === 'work' ? { ...base, wrapUp: state.goal ?? { text: '' } } : base;
}

/** Save (or, with an empty note, skip) the note on where the user left off. */
export function saveResumeNote(data: KansoData, note: string): KansoData {
  const { wrapUp } = data.focusState;
  const resume = wrapUp && note.trim() ? { goal: wrapUp, note: note.trim() } : null;
  return { ...data, focusState: { ...data.focusState, wrapUp: null, resume } };
}

export function stopFocus(data: KansoData): KansoData {
  return { ...data, focusState: { ...data.focusState, ...ended(data.focusState) } };
}

/** Mark the running session as finished and suggest the next mode. */
export function finishFocus(data: KansoData): KansoData {
  const { focusState } = data;
  const finished = focusState.mode;
  let count = completedToday(focusState);
  if (finished === 'work') count += 1;
  const updated: FocusState = {
    ...focusState,
    ...ended(focusState),
    completedDate: todayKey(),
    completedToday: count,
  };
  return { ...data, focusState: { ...updated, mode: nextMode(updated, finished) } };
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** True while a work session is running, which is when sites are blocked. */
export function isBlocking(state: FocusState, now = Date.now()): boolean {
  return state.isActive && state.mode === 'work' && state.endTime !== null && state.endTime > now;
}
