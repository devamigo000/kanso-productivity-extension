import type { Noise } from './types';

/** Plays looping white, pink or brown noise generated locally with the Web Audio API. */
export class NoisePlayer {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private color: Noise = 'off';

  play(color: Noise, volume: number) {
    if (color === 'off') return this.stop();
    if (this.ctx && color === this.color) {
      this.gain!.gain.value = volume;
      return;
    }
    this.stop();
    this.color = color;
    this.ctx = new AudioContext();
    const buffer = makeNoise(this.ctx, color);
    this.source = this.ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.loopEnd = buffer.duration - SEAM_SECONDS;
    this.gain = this.ctx.createGain();
    this.gain.gain.value = volume;
    this.source.connect(this.gain).connect(this.ctx.destination);
    this.source.start();
  }

  stop() {
    this.source?.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.source = null;
    this.gain = null;
    this.color = 'off';
  }
}

const SEAM_SECONDS = 0.05;

function makeNoise(ctx: AudioContext, color: Noise): AudioBuffer {
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (color === 'white') {
        out[i] = white * 0.5;
      } else if (color === 'pink') {
        // Paul Kellet's refined pink noise filter.
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      } else {
        last = (last + 0.02 * white) / 1.02;
        out[i] = last * 3.5;
      }
    }
    // Fade the loop seam.
    const fade = Math.floor(ctx.sampleRate * SEAM_SECONDS);
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      out[i] = (out[i] ?? 0) * k + (out[length - fade + i] ?? 0) * (1 - k);
    }
  }
  return buffer;
}
