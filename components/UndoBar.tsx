import { useEffect, useRef, useState } from 'react';
import { useUndo } from '@/lib/undo';
import { Icon } from './Icon';
import { Button } from './ui';

const SHOW_MS = 15_000;

/** Offers to take back a deletion. It stays while the pointer or the keyboard is on it. */
export function UndoBar() {
  const { last, clear } = useUndo();
  const [held, setHeld] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // The delete button is gone, so keyboard users would start again from the top.
    if (last && (!document.activeElement || document.activeElement === document.body)) button.current?.focus();
    if (!last) setHeld(false);
  }, [last]);

  useEffect(() => {
    if (!last || held) return;
    const timer = setTimeout(clear, SHOW_MS);
    return () => clearTimeout(timer);
  }, [last, held]);

  return (
    <div
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={(e) => setHeld(e.currentTarget.contains(document.activeElement))}
      onFocus={() => setHeld(true)}
      onBlur={(e) => setHeld(e.currentTarget.matches(':hover'))}
      className={last ? 'flex items-center gap-2 border-t border-border bg-surface-2 px-4 py-2 text-sm' : ''}
    >
      {/* Always on the page, so that screen readers notice the text arriving. */}
      <p role="status" className="flex-1 empty:hidden">
        {last?.text}
      </p>
      {last && (
        <>
          <Button
            ref={button}
            size="sm"
            onClick={() => {
              last.restore();
              clear();
            }}
          >
            Undo
          </Button>
          <button type="button" onClick={clear} aria-label="Dismiss" title="Dismiss" className="flex items-center justify-center rounded text-muted hover:text-fg">
            <Icon name="close" />
          </button>
        </>
      )}
    </div>
  );
}
