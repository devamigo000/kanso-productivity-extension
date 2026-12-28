export type PresetColor = 'yellow' | 'green' | 'blue' | 'pink' | 'purple';
/** One of the ready-made colors, or any color the user picked, as #rrggbb. */
export type NoteColor = PresetColor | `#${string}`;

/** Background and border of a sticky note on light and dark pages. Yellow is what a note without a color gets. */
export const NOTE_COLORS: Record<PresetColor, { light: [string, string]; dark: [string, string] }> = {
  yellow: { light: ['#fefce8', '#e7d78f'], dark: ['#292524', '#57534e'] },
  green: { light: ['#ecfdf5', '#86d5b0'], dark: ['#10291f', '#2f6b4f'] },
  blue: { light: ['#eff6ff', '#93bdf2'], dark: ['#14233b', '#34588c'] },
  pink: { light: ['#fdf2f8', '#f0a5cb'], dark: ['#331724', '#83406a'] },
  purple: { light: ['#f5f3ff', '#bdaef5'], dark: ['#231c3d', '#5b4a9c'] },
};

export const NOTE_COLOR_KEYS = Object.keys(NOTE_COLORS) as PresetColor[];

export const isPicked = (color: NoteColor): color is `#${string}` => color.startsWith('#');

/** The color to draw. Imported data may hold anything, and this goes into a style. */
export function noteColor(color: unknown): NoteColor {
  if (typeof color !== 'string') return 'yellow';
  return parseHex(color) ?? NOTE_COLOR_KEYS.find((k) => k === color) ?? 'yellow';
}

/** A color code as people type or paste it, with or without # and in its short form. null if it isn't one. */
export function parseHex(text: string): `#${string}` | null {
  const digits = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(text.trim())?.[1]?.toLowerCase();
  if (!digits) return null;
  return `#${digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits}`;
}

/** Where the color picker starts: the picked color, or a clear shade of the ready-made one. */
export const pickerStart = (color: NoteColor): `#${string}` => (isPicked(color) ? color : (NOTE_COLORS[color].light[1] as `#${string}`));

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: number[]): `#${string}` => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** How bright a color looks, from 0 to 1 (WCAG relative luminance). */
function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The contrast small text needs (WCAG AA). Black or white always reaches it, on any color. */
const READABLE = 4.5;

export interface NoteLook {
  bg: string;
  border: string;
  /** Only for a picked color. The ready-made ones go with the text colors of the page's theme. */
  text?: { fg: string; muted: string; accent: string };
}

/** The colors of a note's card. A picked color stays as it is in every theme, and its text turns dark or light to stay readable. */
export function noteLook(color: NoteColor, dark: boolean): NoteLook {
  if (!isPicked(color)) {
    const [bg, border] = NOTE_COLORS[color][dark ? 'dark' : 'light'];
    return { bg, border };
  }
  const darkText = contrast(color, '#000000') >= contrast(color, '#ffffff');
  const [soft, softMuted, softAccent, strong] = darkText ? ['#1c1917', '#57534e', '#0f766e', '#000000'] : ['#fafaf9', '#d6d3d1', '#5eead4', '#ffffff'];
  const readable = (text: string, otherwise: string) => (contrast(color, text) >= READABLE ? text : otherwise);
  const fg = readable(soft!, strong!);
  const [bgRgb, fgRgb] = [toRgb(color), toRgb(fg)];
  return {
    bg: color,
    border: toHex(bgRgb.map((v, i) => v + (fgRgb[i]! - v) * 0.35)),
    text: { fg, muted: readable(softMuted!, fg), accent: readable(softAccent!, fg) },
  };
}

/** Hue from 0 to 360, saturation and brightness from 0 to 1. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = toRgb(hex).map((x) => x / 255) as Rgb;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): `#${string}` {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return toHex([channel(5), channel(3), channel(1)]);
}
