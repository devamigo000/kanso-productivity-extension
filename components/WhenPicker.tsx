import { useState } from 'react';
import { WHEN_LABEL, whenOptions, whenTime, type WhenKey } from '@/lib/when';
import { Button, inputClass } from './ui';

/** A menu of times, with a date and time box for anything else. */
export function WhenPicker({ label, onPick, startCustom = false }: { label: string; onPick: (time: number) => void; startCustom?: boolean }) {
  const [custom, setCustom] = useState<string | null>(startCustom ? '' : null);
  const time = custom ? new Date(custom).getTime() : NaN;

  if (custom !== null) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="datetime-local"
          className={`${inputClass.replace('w-full', '')} min-w-0 flex-1`}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          aria-label="Date and time"
          autoFocus
        />
        <Button size="sm" variant="primary" disabled={!(time > Date.now())} onClick={() => onPick(time)}>
          Set
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setCustom(null)}>
          Cancel
        </Button>
      </div>
    );
  }
  return (
    <select
      className={inputClass}
      value=""
      onChange={(e) => (e.target.value === 'custom' ? setCustom('') : onPick(whenTime(e.target.value as WhenKey)))}
      aria-label={label}
    >
      <option value="" disabled>
        {label}
      </option>
      {whenOptions().map((k) => (
        <option key={k} value={k}>
          {WHEN_LABEL[k]}
        </option>
      ))}
      <option value="custom">Pick a date and time…</option>
    </select>
  );
}
