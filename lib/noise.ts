/** Background side of focus sounds: Chrome plays them in an offscreen document, Firefox in the background page. */
import type { OffscreenMessage } from './messages';
import { SoundPlayer } from './soundPlayer';
import { chosenSound } from './sounds';
import { syncSoundWindow } from './soundWindow';
import type { KansoData } from './types';

const OFFSCREEN_URL = '/offscreen.html';
let localPlayer: SoundPlayer | null = null;
let creating: Promise<void> | null = null;

const hasOffscreen = () => !!(browser as { offscreen?: unknown }).offscreen;

async function ensureOffscreen() {
  const contexts = await browser.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT' as Browser.runtime.ContextType] });
  if (contexts.length) return;
  creating ??= browser.offscreen
    .createDocument({
      url: OFFSCREEN_URL,
      reasons: ['AUDIO_PLAYBACK', 'CLIPBOARD'] as Browser.offscreen.Reason[],
      justification: 'Play focus sounds and read the clipboard for text snippets.',
    })
    .finally(() => (creating = null));
  await creating;
}

function isFocusing({ focusState: { isActive, mode, endTime } }: KansoData): boolean {
  return isActive && mode === 'work' && !!endTime && endTime > Date.now();
}

let lastSoundKey = '';

/** Play the chosen sound while a focus session runs, and stop it otherwise. */
export async function syncSound(data: KansoData) {
  const sound = isFocusing(data) ? chosenSound(data) : null;
  await syncSoundWindow(sound?.kind === 'page' ? sound.url : null);

  const background = sound?.kind === 'page' ? null : sound;
  const volume = data.settings.noiseVolume;
  const key = background ? JSON.stringify([background, volume]) : 'off';
  if (key === lastSoundKey) return;
  lastSoundKey = key;

  if (hasOffscreen()) {
    if (background) await ensureOffscreen();
    else if (!(await browser.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT' as Browser.runtime.ContextType] })).length) return;
    await browser.runtime.sendMessage({ target: 'offscreen', type: 'sound', sound: background, volume } satisfies OffscreenMessage);
  } else if (typeof AudioContext !== 'undefined') {
    localPlayer ??= new SoundPlayer();
    if (background) localPlayer.play(background, volume).catch((e) => console.error('Kanso focus sound failed', e));
    else localPlayer.stop();
  }
}

/** Read clipboard text. Needs the optional clipboardRead permission. */
export async function readClipboard(): Promise<string> {
  if (!(await browser.permissions.contains({ permissions: ['clipboardRead'] }))) return '';
  if (hasOffscreen()) {
    await ensureOffscreen();
    return (await browser.runtime.sendMessage({ target: 'offscreen', type: 'clipboard' } satisfies OffscreenMessage)) ?? '';
  }
  return navigator.clipboard?.readText?.().catch(() => '') ?? '';
}
