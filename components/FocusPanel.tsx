import { useKanso } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import { completedToday, formatClock, MODE_LABEL, modeMinutes } from '@/lib/focus';
import type { FocusMode } from '@/lib/types';
import { FocusControls } from './FocusControls';
import { PlanNow } from './PlanNow';
import { RoutineButtons } from './Routines';
import { ScheduleStatus } from './ScheduleStatus';
import { SoundPicker } from './SoundPicker';
import { Card, SectionTitle } from './ui';

const MODES: FocusMode[] = ['work', 'shortBreak', 'longBreak'];

export function FocusPanel() {
  const now = useNow();
  const { focusState, focusConfig, update } = useKanso();
  const running = focusState.isActive && focusState.endTime !== null;
  const remaining = running ? focusState.endTime! - now : modeMinutes(focusConfig, focusState.mode) * 60_000;
  const done = completedToday(focusState);

  const selectMode = (mode: FocusMode) => {
    if (running) return;
    void update((d) => ({ ...d, focusState: { ...d.focusState, mode } }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1 rounded-lg bg-surface-2 p-1" role="radiogroup" aria-label="Timer mode">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={focusState.mode === m}
            disabled={running && focusState.mode !== m}
            onClick={() => selectMode(m)}
            className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition disabled:opacity-40 ${
              focusState.mode === m ? 'bg-surface text-fg shadow-sm' : 'text-muted'
            }`}
          >
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>

      <div className="py-2 text-center">
        <div className="font-mono text-6xl font-light tabular-nums" aria-live="off" aria-label="Time remaining">
          {formatClock(remaining)}
        </div>
        <p className="mt-1 text-xs text-muted">
          {running
            ? focusState.mode === 'work'
              ? `Focusing${focusConfig.blocklist.length ? `, ${focusConfig.blocklist.length} ${focusConfig.blocklist.length === 1 ? 'site' : 'sites'} blocked` : ''}`
              : 'On a break'
            : 'Ready'}
        </p>
      </div>
      <ScheduleStatus />

      <FocusControls />

      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-muted">Sound</span>
        <SoundPicker className="min-w-0 flex-1 text-xs" />
        <button
          type="button"
          className="font-medium text-accent hover:underline"
          onClick={() => browser.tabs.create({ url: browser.runtime.getURL('/options.html#noise') })}
        >
          Add your own
        </button>
      </div>

      <PlanNow />

      <Card className="flex items-center justify-between text-xs">
        <span className="text-muted">
          Today: <strong className="text-fg">{done}</strong> focus {done === 1 ? 'session' : 'sessions'}
        </span>
        <button
          type="button"
          className="font-medium text-accent hover:underline"
          onClick={() => browser.tabs.create({ url: browser.runtime.getURL('/options.html#focus') })}
        >
          {focusConfig.blocklist.length ? `Blocked sites (${focusConfig.blocklist.length})` : 'Add sites to block'}
        </button>
      </Card>

      <div>
        <SectionTitle>Routines</SectionTitle>
        <RoutineButtons />
      </div>
    </div>
  );
}
