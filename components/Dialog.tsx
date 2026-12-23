import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './ui';

/** A panel over the page it was opened from. Escape or a click beside it closes it. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      // A click on the dialog itself, not on what is in it, is a click beside it.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        // Otherwise the browser closes Kanso's whole popup.
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      className="m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-border bg-surface p-0 text-fg shadow-xl backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</h2>
          <Button size="sm" variant="ghost" onClick={onClose} autoFocus>
            Close
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
