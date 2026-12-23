import { create } from 'zustand';

interface Undo {
  /** What happened, such as "Task deleted." */
  text: string;
  /** Called straight from the click, so it may ask for site access. */
  restore: () => void;
}

/** The last thing the user can take back in this window. */
export const useUndo = create<{ last: Undo | null; offer: (undo: Undo) => void; clear: () => void }>()((set) => ({
  last: null,
  offer: (last) => set({ last }),
  clear: () => set({ last: null }),
}));
