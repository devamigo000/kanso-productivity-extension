import type { KeyboardEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';

/** Arrow keys, Home and End for a row of tabs or choices. Give only the chosen one a place in the Tab order. */
export function moveWithArrows(e: KeyboardEvent<HTMLElement>) {
  const row = e.currentTarget;
  const items = [...row.querySelectorAll<HTMLButtonElement>('[role=tab], [role=radio]')].filter((b) => !b.disabled);
  const at = items.indexOf(e.target as HTMLButtonElement);
  if (at < 0) return;
  // Up and down scroll the page when the row is a row of tabs.
  const vertical = row.getAttribute('role') === 'radiogroup';
  const to =
    e.key === 'ArrowRight' || (vertical && e.key === 'ArrowDown')
      ? at + 1
      : e.key === 'ArrowLeft' || (vertical && e.key === 'ArrowUp')
        ? at - 1
        : e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? items.length - 1
            : null;
  if (to === null) return;
  e.preventDefault();
  const next = items[(to + items.length) % items.length]!;
  // Show the change first: a form in it may take the focus, which belongs on the tab.
  flushSync(() => next.click());
  next.focus();
}

interface SegmentedProps<T extends string> {
  label: string;
  options: { id: T; label: string; count?: number; disabled?: boolean }[];
  value: T;
  onChange: (id: T) => void;
  /** The id of the panel these switch. Without it they are choices, not tabs. */
  panel?: string;
  className?: string;
}

export function Segmented<T extends string>({ label, options, value, onChange, panel, className = '' }: SegmentedProps<T>): ReactNode {
  return (
    <div className={`flex gap-1 rounded-lg bg-surface-2 p-1 ${className}`} role={panel ? 'tablist' : 'radiogroup'} aria-label={label} onKeyDown={moveWithArrows}>
      {options.map((o) => {
        const chosen = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role={panel ? 'tab' : 'radio'}
            id={panel && `${panel}-${o.id}`}
            aria-controls={panel}
            aria-selected={panel ? chosen : undefined}
            aria-checked={panel ? undefined : chosen}
            tabIndex={chosen ? 0 : -1}
            disabled={o.disabled}
            onClick={() => onChange(o.id)}
            className={`flex flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition disabled:opacity-40 ${
              chosen ? 'bg-surface font-semibold text-accent ring-1 ring-accent' : 'font-medium text-muted hover:text-fg'
            }`}
          >
            {o.label}
            {!!o.count && <span className="tabular-nums">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
