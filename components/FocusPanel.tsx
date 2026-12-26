import { useKanso } from '@/lib/store';
import { useNow } from '@/lib/useNow';
import { completedToday, formatClock, MODE_LABEL, modeMinutes } from '@/lib/focus';
import type { FocusMode } from '@/lib/types';
import { useView } from '@/lib/view';
import { FocusControls } from './FocusControls';
import { PlanNow } from './PlanNow';
import { ScheduleStatus } from './ScheduleStatus';
import { Segmented } from './Segmented';
import { SoundPicker } from './SoundPicker';
import { Card } from './ui';

const MODES: FocusMode[] = ['work', 'shortBreak', 'longBreak'];

export function FocusPanel() {
  const now = useNow();
  const { focusState, focusConfig, update } = useKanso();
  const running = focusState.isActive && focusState.endTime !== null;
  const remaining = running ? focusState.endTime! - now : modeMinutes(focusConfig, focusState.mode) * 60_000;
  const go = useView((s) => s.go);
  const done = completedToday(focusState);

  const selectMode = (mode: FocusMode) => {
    if (running) return;
    void update((d) => ({ ...d, focusState: { ...d.focusState, mode } }));
  };

  const { blocklist } = focusConfig;

  return (
    <>
      <Card className="flex flex-col gap-4">
        <Segmented
          label="Timer mode"
          options={MODES.map((m) => ({ id: m, label: MODE_LABEL[m], disabled: running && focusState.mode !== m }))}
          value={focusState.mode}
          onChange={selectMode}
        />
        <div className="text-center">
          <div className="font-mono text-6xl font-light tabular-nums" aria-live="off" aria-label="Time remaining">
            {formatClock(remaining)}
          </div>
          <p className="mt-1 text-xs text-muted">
            {running
              ? focusState.mode === 'work'
                ? `Focusing${blocklist.length ? `, ${blocklist.length} ${blocklist.length === 1 ? 'site' : 'sites'} blocked` : ''}`
                : 'On a break'
              : `${done} focus ${done === 1 ? 'session' : 'sessions'} today`}
          </p>
        </div>
        <ScheduleStatus />
        <FocusControls />
      </Card>
      <PlanNow />
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        <Card className="flex min-w-0 flex-col items-start gap-2 text-xs">
          <h2 className="text-sm font-semibold">Sound</h2>
          <SoundPicker className="w-full" />
          <button type="button" className="font-medium text-accent hover:underline" onClick={() => go('focus/sounds')}>
            Add your own
          </button>
        </Card>
        <Card className="flex min-w-0 flex-col items-start gap-2 text-xs">
          <h2 className="text-sm font-semibold">Blocked while you focus</h2>
          <p className="flex-1 break-words text-muted">
            {blocklist.length ? `${blocklist.slice(0, 3).join(', ')}${blocklist.length > 3 ? ` and ${blocklist.length - 3} more` : ''}` : 'No sites yet.'}
          </p>
          <button type="button" className="font-medium text-accent hover:underline" onClick={() => go('blocking')}>
            {blocklist.length ? 'Change blocked sites' : 'Add sites to block'}
          </button>
        </Card>
      </div>
    </>
  );
}
