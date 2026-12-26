import { useEffect, type ReactNode } from 'react';
import { create } from 'zustand';
import { StrictChallenge, useLockedUntil } from '@/components/StrictChallenge';
import { Card } from '@/components/ui';
import { formatWhen } from '@/lib/when';

/** Whether the user has typed strict mode's sentence. Shared, so it is asked once and not again in every tab. */
const useUnlocked = create<{ unlocked: boolean }>()(() => ({ unlocked: false }));

/** When strict mode is protecting the settings, the time it ends. Null once the user has typed the sentence. */
export function useSettingsLock(): number | null {
  const lockEnd = useLockedUntil();
  const unlocked = useUnlocked((s) => s.unlocked);
  // Ask again the next time strict mode is protecting something.
  useEffect(() => {
    if (lockEnd === null) useUnlocked.setState({ unlocked: false });
  }, [lockEnd]);
  return unlocked ? null : lockEnd;
}

/** Turns off every control inside while strict mode is protecting a session or schedule. */
export function Lockable({ children }: { children: ReactNode }) {
  const lockEnd = useSettingsLock();
  return (
    <>
      {lockEnd !== null && (
        <Card>
          <p className="mb-3 text-sm">These settings are locked until {formatWhen(lockEnd)}.</p>
          <StrictChallenge action="change them now" onPass={() => useUnlocked.setState({ unlocked: true })} />
        </Card>
      )}
      <fieldset disabled={lockEnd !== null} className={`flex min-w-0 flex-col gap-4 ${lockEnd !== null ? 'opacity-60' : ''}`}>
        {children}
      </fieldset>
    </>
  );
}
