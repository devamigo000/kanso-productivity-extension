/** Focus sounds: the choices, where each one plays, and storage for the user's own audio files. */
import type { KansoData, Noise, Sound } from './types';

/** How a sound plays. A page, such as a YouTube video, plays in a small window of its own. The rest plays in the background. */
export type Playable = { kind: 'noise'; color: Noise } | { kind: 'file'; id: string } | { kind: 'stream'; url: string } | { kind: 'page'; url: string };

export const NOISES: { id: Noise; name: string }[] = [
  { id: 'white', name: 'White noise' },
  { id: 'pink', name: 'Pink noise' },
  { id: 'brown', name: 'Brown noise' },
];

const video = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Long videos without talking, checked in December 2026. */
export const SUGGESTED: (Sound & { url: string })[] = [
  { id: 'yt-lofi', name: 'Lofi beats, live (Lofi Girl)', url: 'https://www.youtube.com/@LofiGirl/live' },
  { id: 'yt-ambient', name: 'Ambient study music, 4 hours', url: video('sjkrrmBnpGE') },
  { id: 'yt-classical', name: 'Classical music, 3 hours', url: video('0UN_HbOTTcI') },
  { id: 'yt-rain', name: 'Heavy rain with a black screen, 10 hours', url: video('rdKNZlhHq9M') },
  { id: 'yt-ocean', name: 'Ocean waves, 10 hours', url: video('WHPEKLQID4U') },
  { id: 'yt-cafe', name: 'Rainy day in a coffee shop, 8 hours', url: video('iD4dMdpNe_I') },
  { id: 'yt-birds', name: 'Birds in a forest, 8 hours', url: video('2G8LAiHSCAs') },
  { id: 'yt-fire', name: 'Crackling fireplace, 10 hours', url: video('L_LUpnjgPso') },
];

/** A link straight to an audio file. Other links open as pages. */
const isAudio = (url: string) => /^https:/.test(url) && /\.(mp3|ogg|oga|opus|wav|m4a|aac|flac)$/i.test(new URL(url).pathname);

/** The chosen sound, or null if sounds are off or it was removed. */
export function chosenSound({ settings, sounds }: Pick<KansoData, 'settings' | 'sounds'>): Playable | null {
  const id = settings.ambientNoise;
  const noise = NOISES.find((n) => n.id === id);
  if (noise) return { kind: 'noise', color: noise.id };
  const sound: Sound | undefined = [...SUGGESTED, ...sounds].find((s) => s.id === id);
  if (!sound) return null;
  if (!sound.url) return { kind: 'file', id };
  return { kind: isAudio(sound.url) ? 'stream' : 'page', url: sound.url };
}

/** Turn what the user typed into a web address. null if it isn't one. */
export function soundUrl(input: string): string | null {
  const text = input.trim();
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

const STORE = 'files';

async function files<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('kanso-sounds', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const saveSoundFile = (id: string, file: Blob) => files('readwrite', (s) => s.put(file, id));
export const loadSoundFile = (id: string) => files('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>);
export const deleteSoundFile = (id: string) => files('readwrite', (s) => s.delete(id));
/** The ids of the files on this device. An imported backup lists sounds without their files. */
export const soundFileIds = () => files('readonly', (s) => s.getAllKeys()) as Promise<string[]>;
