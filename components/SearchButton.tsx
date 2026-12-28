import { useEffect, useState } from 'react';
import { askToSignIn } from '@/lib/signIn';
import { useView } from '@/lib/view';
import { Palette } from './Palette';

/** Opens universal search over the current Kanso page, for people who don't use the keyboard shortcut. */
export function SearchButton({ className = '' }: { className?: string }) {
  const [windowId, setWindowId] = useState<number>();
  const [open, setOpen] = useState(false);
  const go = useView((s) => s.go);
  useEffect(() => {
    browser.windows.getCurrent().then((w) => setWindowId(w.id));
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`rounded-md border border-field bg-surface px-3 py-1.5 text-left text-sm text-muted hover:bg-surface-2 hover:text-fg ${className}`}
      >
        Search everything…
      </button>
      {open && (
        <div
          className="fixed inset-0 z-10 flex items-start justify-center bg-black/40 p-2 sm:pt-[12vh]"
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <Palette onClose={() => setOpen(false)} windowId={windowId} onOpen={go} onSignIn={() => askToSignIn('copy')} />
        </div>
      )}
    </>
  );
}
