/** Which tab of Kanso is showing. */
import { create } from 'zustand';
import { isPlace, LAST_KEY, OPEN_KEY, type Place, type Tab } from './places';
import { useKanso } from './store';

interface View {
  tab: Tab | null;
  /** The view inside the tab. Empty for its first one. */
  sub: string;
  /** A task or note to open in the larger view. */
  item?: string;
  /** Counts opened items, so asking for the same one again opens it again. */
  opened: number;
  go: (place: Place) => void;
}

export const useView = create<View>()((set) => ({
  tab: null,
  sub: '',
  opened: 0,
  go: (place) => {
    const next = find(place);
    set((s) => ({ ...next, opened: next.item ? s.opened + 1 : s.opened }));
    if (!next.item) void browser.storage.session.set({ [LAST_KEY]: place });
  },
}));

function find(place: Place): { tab: Tab; sub: string; item?: string } {
  const [tab, sub = ''] = place.split('/') as [Tab | 'item', string?];
  if (tab !== 'item') return { tab, sub, item: undefined };
  const note = useKanso.getState().notes.find((n) => n.id === sub);
  return note ? { tab: 'notes', sub: note.pin ? 'sticky' : '', item: sub } : { tab: 'tasks', sub: '', item: sub };
}

let started = false;

/** Open where Kanso was asked to, or where the user left off. `popup`: also follow what the background worker asks for later. */
export async function startView(popup: boolean): Promise<void> {
  if (started) return;
  started = true;
  const { go } = useView.getState();
  const stored = await browser.storage.session.get([OPEN_KEY, LAST_KEY]);
  const wanted = [location.hash.slice(1), popup && stored[OPEN_KEY], stored[LAST_KEY]].find(isPlace);
  go(wanted ?? 'today');
  if (!popup) return;
  await browser.storage.session.remove(OPEN_KEY);
  browser.storage.session.onChanged.addListener((changes) => {
    const place = changes[OPEN_KEY]?.newValue;
    if (!isPlace(place)) return;
    go(place);
    void browser.storage.session.remove(OPEN_KEY);
  });
}
