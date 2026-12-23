export type NoteColor = 'yellow' | 'green' | 'blue' | 'pink' | 'purple';

/** Background and border of a sticky note on light and dark pages. Yellow is what a note without a color gets. */
export const NOTE_COLORS: Record<NoteColor, { light: [string, string]; dark: [string, string] }> = {
  yellow: { light: ['#fefce8', '#e7d78f'], dark: ['#292524', '#57534e'] },
  green: { light: ['#ecfdf5', '#86d5b0'], dark: ['#10291f', '#2f6b4f'] },
  blue: { light: ['#eff6ff', '#93bdf2'], dark: ['#14233b', '#34588c'] },
  pink: { light: ['#fdf2f8', '#f0a5cb'], dark: ['#331724', '#83406a'] },
  purple: { light: ['#f5f3ff', '#bdaef5'], dark: ['#231c3d', '#5b4a9c'] },
};

export const NOTE_COLOR_KEYS = Object.keys(NOTE_COLORS) as NoteColor[];

/** The color to draw. Imported data may hold anything. */
export function noteColor(color: string | undefined): NoteColor {
  return NOTE_COLOR_KEYS.find((k) => k === color) ?? 'yellow';
}
