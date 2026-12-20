/** Chrome offscreen document: plays focus noise and reads the clipboard for snippets. */
import { NoisePlayer } from '@/lib/noiseGen';
import type { OffscreenMessage } from '@/lib/messages';

const player = new NoisePlayer();

browser.runtime.onMessage.addListener((msg: OffscreenMessage, _sender, sendResponse) => {
  if (msg?.target !== 'offscreen') return;
  if (msg.type === 'noise') {
    player.play(msg.color, msg.volume);
    sendResponse(true);
  } else if (msg.type === 'clipboard') {
    const area = document.getElementById('clip') as HTMLTextAreaElement;
    area.value = '';
    area.focus();
    document.execCommand('paste');
    sendResponse(area.value);
  }
});
