/** Chrome offscreen document: plays focus sounds and reads the clipboard for snippets. */
import type { OffscreenMessage } from '@/lib/messages';
import { SoundPlayer } from '@/lib/soundPlayer';

const player = new SoundPlayer();

browser.runtime.onMessage.addListener((msg: OffscreenMessage, sender, sendResponse) => {
  // Only the background worker may use this. It has no tab, unlike the scripts Kanso runs inside pages.
  if (msg?.target !== 'offscreen' || sender.tab) return;
  if (msg.type === 'sound') {
    if (msg.sound) player.play(msg.sound, msg.volume).catch((e) => console.error('Kanso focus sound failed', e));
    else player.stop();
    sendResponse(true);
  } else if (msg.type === 'clipboard') {
    const area = document.getElementById('clip') as HTMLTextAreaElement;
    area.value = '';
    area.focus();
    document.execCommand('paste');
    sendResponse(area.value);
  }
});
