import { NoisePlayer } from './noiseGen';
import { loadSoundFile, type Playable } from './sounds';

/** Plays a noise, an audio file or a link to one, over and over. Pages have their own window, see lib/soundWindow.ts. */
export class SoundPlayer {
  private noise = new NoisePlayer();
  private audio: HTMLAudioElement | null = null;
  private key = '';

  /** Rejects if the file is missing or the browser can't play it. */
  async play(sound: Playable, volume: number): Promise<void> {
    const key = JSON.stringify(sound);
    if (sound.kind === 'noise') {
      if (key !== this.key) this.stop();
      this.key = key;
      return this.noise.play(sound.color, volume);
    }
    if (key === this.key && this.audio) {
      this.audio.volume = volume;
      return;
    }
    this.stop();
    if (sound.kind === 'page') return;
    this.key = key;
    const file = sound.kind === 'file' ? await loadSoundFile(sound.id) : null;
    // Something else was chosen, or stopped, while the file loaded.
    if (this.key !== key) return;
    if (sound.kind === 'file' && !file) throw new Error('The file is not on this device.');
    this.audio = new Audio(file ? URL.createObjectURL(file) : (sound as { url: string }).url);
    this.audio.loop = true;
    this.audio.volume = volume;
    await this.audio.play();
  }

  stop() {
    this.key = '';
    this.noise.stop();
    if (!this.audio) return;
    this.audio.pause();
    if (this.audio.src.startsWith('blob:')) URL.revokeObjectURL(this.audio.src);
    this.audio.removeAttribute('src');
    this.audio.load();
    this.audio = null;
  }
}
