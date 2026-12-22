import { useState } from 'react';
import { lockedUntil } from '@/lib/schedule';
import { useKanso } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import { Button, inputClass } from './ui';

const SENTENCE = 'I am choosing to stop focusing before the time is up';

const plain = (s: string) => s.trim().replace(/\.$/, '').replace(/\s+/g, ' ').toLowerCase();

/** When strict mode is protecting blocking right now: the time it ends. Otherwise null. */
export function useLockedUntil(): number | null {
  const now = useNow();
  const focusConfig = useKanso((s) => s.focusConfig);
  const focusState = useKanso((s) => s.focusState);
  return lockedUntil({ focusConfig, focusState }, now);
}

/** Strict mode's hurdle: type a sentence, without pasting it, before the action goes through. */
export function StrictChallenge({ action, onPass, onCancel }: { action: string; onPass: () => void; onCancel?: () => void }) {
  const [text, setText] = useState('');
  const pass = plain(text) === plain(SENTENCE);
  return (
    <form
      className="flex flex-col gap-2 text-left text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (pass) onPass();
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-muted">
          Strict mode is on. To {action}, type: <strong className="select-none text-fg">{SENTENCE}</strong>
        </span>
        <input
          className={inputClass}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          autoComplete="off"
          // On the settings page the box is always there, so it must not pull the page to itself.
          autoFocus={!!onCancel}
        />
      </label>
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={!pass}>
          Continue
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Keep focusing
          </Button>
        )}
      </div>
    </form>
  );
}
