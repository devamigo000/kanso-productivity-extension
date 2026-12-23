import { create } from 'zustand';
import { DEFAULT_DATA, type KansoData, type Theme } from './types';
import { loadData, onDataChanged, saveData } from './storage';

interface KansoStore extends KansoData {
  ready: boolean;
  /** Apply a change and persist it to browser.storage.local. */
  update: (fn: (data: KansoData) => KansoData) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
}

export function pickData(s: KansoStore): KansoData {
  const { workspaces, tasks, notes, focusConfig, focusState, settings, version, corralTabs, snoozedTabs, snippets, routines, sounds, thoughts, timings, shutdown, topThree, nextTopThree, dayPlan, nextPlan } = s;
  return { workspaces, tasks, notes, focusConfig, focusState, settings, version, corralTabs, snoozedTabs, snippets, routines, sounds, thoughts, timings, shutdown, topThree, nextTopThree, dayPlan, nextPlan };
}

export const useKanso = create<KansoStore>()((set, get) => ({
  ...structuredClone(DEFAULT_DATA),
  ready: false,
  update: async (fn) => {
    const next = fn(pickData(get()));
    set(next);
    await saveData(next);
  },
  setTheme: (theme) => get().update((d) => ({ ...d, settings: { ...d.settings, theme } })),
}));

let initialized = false;

/** Load stored data into the store and keep it in sync with other extension pages. */
export function initStore() {
  if (initialized) return;
  initialized = true;
  loadData().then((data) => useKanso.setState({ ...data, ready: true }));
  onDataChanged((data) => useKanso.setState(data));
}
