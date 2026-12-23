import { useState } from 'react';
import { isBlocking } from '@/lib/focus';
import { lastSchedule, scheduleName, skipSchedule } from '@/lib/schedule';
import { useKanso } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import { formatWhen } from '@/lib/when';
import { StrictChallenge } from './StrictChallenge';

/** Says which schedule is blocking sites, with a way to skip it for today. Shows nothing when none is running. */
export function ScheduleStatus() {
  const now = useNow();
  const { focusConfig, focusState, update } = useKanso();
  const [asking, setAsking] = useState('');
  const running = lastSchedule(focusConfig, now);
  if (!running) return null;
  const { schedule, day, end } = running;
  const skip = () => {
    setAsking('');
    void update((d) => skipSchedule(d, schedule.id, day));
  };

  return (
    <div className="w-full text-center text-xs text-muted">
      <p className="break-words">
        {scheduleName(schedule)} is blocking sites until {formatWhen(end)}.{' '}
        {!isBlocking(focusState, now) && (
          <button
            type="button"
            className="font-medium text-accent hover:underline"
            onClick={() => (focusConfig.strictMode ? setAsking(schedule.id) : skip())}
          >
            Skip today
          </button>
        )}
      </p>
      {asking === schedule.id && (
        <div className="mt-2">
          <StrictChallenge action="skip this schedule today" onPass={skip} onCancel={() => setAsking('')} />
        </div>
      )}
    </div>
  );
}
