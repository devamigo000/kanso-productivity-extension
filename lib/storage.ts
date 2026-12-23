import { DEFAULT_DATA, type KansoData } from './types';

export const STORAGE_KEY = 'kanso';

/** Read the full data object, filling in defaults for anything missing. */
export async function loadData(): Promise<KansoData> {
  const result = await browser.storage.local.get(STORAGE_KEY);
  return withDefaults(result[STORAGE_KEY] as Partial<KansoData> | undefined);
}

export async function saveData(data: KansoData): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: data });
}

/** Read, change and write back in one step. Used by the background worker. */
export async function updateData(fn: (data: KansoData) => KansoData): Promise<KansoData> {
  const next = fn(await loadData());
  await saveData(next);
  return next;
}

export function withDefaults(raw: Partial<KansoData> | undefined): KansoData {
  if (!raw) return structuredClone(DEFAULT_DATA);
  return {
    ...structuredClone(DEFAULT_DATA),
    ...raw,
    focusConfig: {
      ...DEFAULT_DATA.focusConfig,
      ...raw.focusConfig,
      feedEradicator: { ...DEFAULT_DATA.focusConfig.feedEradicator, ...raw.focusConfig?.feedEradicator },
      feedParts: { ...raw.focusConfig?.feedParts },
    },
    focusState: { ...DEFAULT_DATA.focusState, ...raw.focusState },
    settings: { ...DEFAULT_DATA.settings, ...raw.settings },
    shutdown: { ...DEFAULT_DATA.shutdown, ...raw.shutdown },
    version: 1,
  };
}

/** Call cb whenever another part of the extension changes the stored data. */
export function onDataChanged(cb: (data: KansoData) => void): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    if (area === 'local' && STORAGE_KEY in changes) {
      cb(withDefaults(changes[STORAGE_KEY].newValue as Partial<KansoData> | undefined));
    }
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
