/** Background side of focus noise: Chrome plays it in an offscreen document, Firefox in the background page. */
import { NoisePlayer } from './noiseGen';
import type { OffscreenMessage } from './messages';
import type { KansoData } from './types';

const OFFSCREEN_URL = '/offscreen.html';
let localPlayer: NoisePlayer | null = null;
let creating: Promise<void> | null = null;

const hasOffscreen = () => !!(browser as { offscreen?: unknown }).offscreen;

async function ensureOffscreen() {
  const contexts = await browser.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT' as Browser.runtime.ContextType] });
  if (contexts.length) return;
  creating ??= browser.offscreen
    .createDocument({
      url: OFFSCREEN_URL,
      reasons: ['AUDIO_PLAYBACK', 'CLIPBOARD'] as Browser.offscreen.Reason[],
      justification: 'Play focus background noise and read the clipboard for text snippets.',
    })
    .finally(() => (creating = null));
  await creating;
}

export function shouldPlayNoise(data: KansoData): boolean {
  const { isActive, mode, endTime } = data.focusState;
  return data.settings.ambientNoise !== 'off' && isActive && mode === 'work' && !!endTime && endTime > Date.now();
}

let lastNoiseKey = '';

export async function syncNoise(data: KansoData) {
  const play = shouldPlayNoise(data);
  const key = play ? `${data.settings.ambientNoise}:${data.settings.noiseVolume}` : 'off';
  if (key === lastNoiseKey) return;
  lastNoiseKey = key;

  if (hasOffscreen()) {
    if (!play) {
      const contexts = await browser.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT' as Browser.runtime.ContextType] });
      if (contexts.length) {
        await browser.runtime.sendMessage({ target: 'offscreen', type: 'noise', color: 'off', volume: 0 } satisfies OffscreenMessage);
      }
      return;
    }
    await ensureOffscreen();
    await browser.runtime.sendMessage({
      target: 'offscreen',
      type: 'noise',
      color: data.settings.ambientNoise,
      volume: data.settings.noiseVolume,
    } satisfies OffscreenMessage);
  } else if (typeof AudioContext !== 'undefined') {
    localPlayer ??= new NoisePlayer();
    if (play) localPlayer.play(data.settings.ambientNoise, data.settings.noiseVolume);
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
