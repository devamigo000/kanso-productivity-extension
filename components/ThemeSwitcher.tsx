import { useKanso } from '@/lib/store';
import type { Theme } from '@/lib/types';

const OPTIONS: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'oled', label: 'OLED' },
];

export function ThemeSwitcher() {
  const theme = useKanso((s) => s.settings.theme);
  const setTheme = useKanso((s) => s.setTheme);
  return (
    <label className="flex items-center gap-1 text-xs text-muted">
      <span className="sr-only">Theme</span>
      <select
        value={theme}
        onChange={(e) => setTheme(e.target.value as Theme)}
        className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-xs text-fg"
        aria-label="Theme"
      >
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
