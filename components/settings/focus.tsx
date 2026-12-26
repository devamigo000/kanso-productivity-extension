import { inputClass, Section, Toggle } from '@/components/ui';
import { useKanso } from '@/lib/store';

export function FocusSettings() {
  const { focusConfig, update } = useKanso();
  const fields: { key: 'workMinutes' | 'shortBreakMinutes' | 'longBreakMinutes'; label: string }[] = [
    { key: 'workMinutes', label: 'Focus' },
    { key: 'shortBreakMinutes', label: 'Short break' },
    { key: 'longBreakMinutes', label: 'Long break' },
  ];
  return (
    <Section id="focus" title="Focus timer" description="Lengths in minutes. A long break comes after every fourth focus session.">
      <div className="grid grid-cols-3 gap-3">
        {fields.map((f) => (
          <label key={f.key} className="text-sm">
            <span className="mb-1 block text-muted">{f.label}</span>
            <input
              type="number"
              min={1}
              max={180}
              className={inputClass}
              value={focusConfig[f.key]}
              onChange={(e) => {
                const n = Math.min(180, Math.max(1, Math.round(Number(e.target.value) || 1)));
                void update((d) => ({ ...d, focusConfig: { ...d.focusConfig, [f.key]: n } }));
              }}
            />
          </label>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
        <span>Strict mode</span>
        <Toggle
          checked={focusConfig.strictMode}
          onChange={(strictMode) => update((d) => ({ ...d, focusConfig: { ...d.focusConfig, strictMode } }))}
          label="Strict mode"
        />
      </div>
      <p className="mt-1 text-xs text-muted">
        While a focus session or schedule is blocking sites, you have to type a sentence to stop it early, change these settings or log out. It can't stop you from
        turning Kanso off in your browser.
      </p>
    </Section>
  );
}
