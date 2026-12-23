import { chosenSound, NOISES, SUGGESTED } from '@/lib/sounds';
import { useKanso } from '@/lib/store';

/** The list of focus sounds. Used in the popup and in settings. */
export function SoundPicker({ className = '' }: { className?: string }) {
  const { settings, sounds, update } = useKanso();
  // A removed sound counts as off.
  const value = chosenSound({ settings, sounds }) ? settings.ambientNoise : 'off';
  const options = (list: { id: string; name: string }[]) =>
    list.map((s) => (
      <option key={s.id} value={s.id}>
        {s.name}
      </option>
    ));
  return (
    <select
      className={`rounded-md border border-border bg-surface px-2 py-1 text-sm ${className}`}
      value={value}
      onChange={(e) => {
        const ambientNoise = e.target.value;
        void update((d) => ({ ...d, settings: { ...d.settings, ambientNoise } }));
      }}
      aria-label="Focus sound"
    >
      <option value="off">Off</option>
      {sounds.length > 0 && <optgroup label="Your sounds">{options(sounds)}</optgroup>}
      <optgroup label="Made on your device">{options(NOISES)}</optgroup>
      <optgroup label="Suggestions on YouTube">{options(SUGGESTED)}</optgroup>
    </select>
  );
}
