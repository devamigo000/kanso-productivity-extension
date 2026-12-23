/** The end-of-day routine: see what got done, sort out what is left, and pick what tomorrow starts with. */
import { useEffect, useId, useState } from 'react';
import { toggleTask } from '@/lib/data';
import { todayKey } from '@/lib/focus';
import { moveToTomorrow, removeBox, todaysTopThree, toggleBox, tomorrowsTopThree } from '@/lib/plan';
import { candidates, closeDay, finishedToday, isClosed, leftToday, setShutdownReminder } from '@/lib/shutdown';
import { useKanso } from '@/lib/store';
import { formatMinutes } from '@/lib/usage';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { ThoughtList } from './Thoughts';
import { useHistory } from './WeeklyReport';
import { Button, Card, Empty, inputClass } from './ui';

const STEPS = ['What you finished', "What's left", "Tomorrow's top 3"];
const HASH = '#shutdown';

export function ShutdownCard() {
  const data = useKanso();
  const { shutdown, update } = data;
  const [open, setOpen] = useState(location.hash === HASH);
  const closed = isClosed(data);
  const [first] = tomorrowsTopThree(data);

  // The popup's link can point at a dashboard that is already open.
  useEffect(() => {
    const show = () => location.hash === HASH && setOpen(true);
    window.addEventListener('hashchange', show);
    return () => window.removeEventListener('hashchange', show);
  }, []);

  const close = () => {
    setOpen(false);
    // So that reloading the page doesn't open it again.
    if (location.hash === HASH) history.replaceState(null, '', location.pathname);
  };

  return (
    <section id="shutdown">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Finish your day</h2>
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <p className="min-w-60 flex-1 text-sm">
          {closed
            ? `Today is closed.${first?.text ? ` Tomorrow starts with: ${first.text}.` : ''}`
            : 'Two minutes to see what you finished, sort out what is left and pick what tomorrow starts with.'}
        </p>
        <Button variant={closed ? 'secondary' : 'primary'} onClick={() => setOpen(true)}>
          {closed ? 'Look again' : 'Finish my day'}
        </Button>
        <label className="flex basis-full flex-wrap items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={shutdown.remindAt !== null}
            onChange={(e) => {
              const on = e.target.checked;
              void update((d) => setShutdownReminder(d, on ? '17:00' : null));
            }}
            className="accent-[var(--k-accent)]"
          />
          Remind me every day{shutdown.remindAt !== null && ' at'}
          {shutdown.remindAt !== null && (
            <input
              type="time"
              value={shutdown.remindAt}
              onChange={(e) => {
                const time = e.target.value;
                if (time) void update((d) => setShutdownReminder(d, time));
              }}
              className="rounded-md border border-field bg-surface px-2 py-1 text-fg"
              aria-label="Reminder time"
            />
          )}
        </label>
      </Card>
      {open && <Shutdown onClose={close} />}
    </section>
  );
}

function Shutdown({ onClose }: { onClose: () => void }) {
  const data = useKanso();
  const [step, setStep] = useState(0);
  const [priorities, setPriorities] = useState(() => tomorrowsTopThree(data).map((i) => i.text));

  if (step === STEPS.length) return <Closed onClose={onClose} />;
  return (
    <Dialog title="Finish your day" onClose={onClose}>
      <p className="text-xs text-muted">
        Step {step + 1} of {STEPS.length}
      </p>
      <h3 className="text-lg font-semibold">{STEPS[step]}</h3>
      {step === 0 && <DoneList />}
      {step === 1 && <LeftList />}
      {step === 2 && <TomorrowForm values={priorities} onChange={setPriorities} />}
      <div className="mt-2 flex justify-between gap-2">
        {step > 0 ? <Button onClick={() => setStep(step - 1)}>Back</Button> : <span />}
        {step < 2 ? (
          <Button variant="primary" onClick={() => setStep(step + 1)}>
            Next
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={() => {
              void data.update((d) => closeDay(d, priorities));
              setStep(3);
            }}
          >
            Close the day
          </Button>
        )}
      </div>
    </Dialog>
  );
}

function useFocusToday(): number {
  return useHistory()?.[todayKey()]?.focusSeconds ?? 0;
}

function DoneList() {
  const items = finishedToday(useKanso());
  const focus = useFocusToday();
  return (
    <>
      {focus >= 60 && <p className="text-sm text-muted">{formatMinutes(focus)} in finished focus sessions.</p>}
      {items.length === 0 ? (
        <Empty>Nothing is ticked off today. If you finished something, tick it in the next step.</Empty>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {items.map((i) => (
            <li key={i.id} className="flex items-baseline gap-2">
              <Icon name="check" className="size-4 translate-y-0.5 text-accent" />
              <span className="min-w-0 flex-1 break-words">{i.text}</span>
              {i.actual !== undefined && (
                <span className="shrink-0 text-xs text-muted">
                  {i.actual} min{i.planned !== undefined && `, planned ${i.planned}`}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function LeftList() {
  const data = useKanso();
  const { update } = data;
  const [message, setMessage] = useState('');
  const left = leftToday(data);
  const planned = new Set(left.map((b) => b.taskId));
  const priorities = todaysTopThree(data).filter((i) => i.taskId && !i.done && !planned.has(i.taskId) && data.tasks.some((t) => t.id === i.taskId && !t.completed));

  const move = (ids: string[]) => {
    const stay = leftToday(moveToTomorrow(data, ids)).filter((b) => ids.includes(b.id)).length;
    setMessage(stay ? "Tomorrow's plan has no room for that." : '');
    void update((d) => moveToTomorrow(d, ids));
  };

  return (
    <>
      <ThoughtList />
      {left.length + priorities.length === 0 ? (
        <Empty>Nothing from today's plan is left over.</Empty>
      ) : (
        <>
          <p className="text-sm text-muted">Move it to tomorrow, or take it off the plan. It stays in your tasks.</p>
          <ul className="flex flex-col gap-2 text-sm">
            {left.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-1">
                <span className="min-w-40 flex-1 break-words">{b.text}</span>
                <Button size="sm" onClick={() => update((d) => toggleBox(d, b.id))} aria-label={`Mark "${b.text}" done`}>
                  Done
                </Button>
                <Button size="sm" onClick={() => move([b.id])} aria-label={`Move "${b.text}" to tomorrow`}>
                  Tomorrow
                </Button>
                {b.taskId && (
                  <Button size="sm" variant="ghost" onClick={() => update((d) => removeBox(d, b.id))} aria-label={`Take "${b.text}" off the plan`}>
                    Later
                  </Button>
                )}
              </li>
            ))}
            {priorities.map((i) => (
              <li key={i.taskId} className="flex flex-wrap items-center gap-1">
                <span className="min-w-40 flex-1 break-words">
                  {i.text} <span className="text-xs text-muted">(top 3)</span>
                </span>
                <Button size="sm" onClick={() => update((d) => toggleTask(d, i.taskId!))} aria-label={`Mark "${i.text}" done`}>
                  Done
                </Button>
              </li>
            ))}
          </ul>
          {left.length > 1 && (
            <Button size="sm" className="self-start" onClick={() => move(left.map((b) => b.id))}>
              Move all to tomorrow
            </Button>
          )}
        </>
      )}
      <p role="status" className="text-xs text-red-600 empty:hidden dark:text-red-400">
        {message}
      </p>
    </>
  );
}

function TomorrowForm({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  const data = useKanso();
  const listId = useId();
  const all = candidates(data);
  const free = values.findIndex((v) => !v.trim());
  const offers = all.filter((c) => !values.includes(c.text)).slice(0, 6);
  const set = (index: number, text: string) => onChange(values.map((v, i) => (i === index ? text : v)));
  return (
    <>
      <p className="text-sm text-muted">What would make tomorrow a good day? Start with the most important one.</p>
      {values.map((v, i) => (
        <input
          key={i}
          className={inputClass}
          value={v}
          onChange={(e) => set(i, e.target.value)}
          placeholder={['Most important', 'Second', 'Third'][i]}
          aria-label={`Tomorrow's priority ${i + 1}`}
          list={listId}
          maxLength={200}
        />
      ))}
      <datalist id={listId}>
        {all.map((c) => (
          <option key={c.text} value={c.text} />
        ))}
      </datalist>
      {free >= 0 && offers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {offers.map((c) => (
            <Button key={c.text} size="sm" className="max-w-full" onClick={() => set(free, c.text)} aria-label={`Add "${c.text}"`}>
              <span className="truncate">+ {c.text}</span>
            </Button>
          ))}
        </div>
      )}
    </>
  );
}

function Closed({ onClose }: { onClose: () => void }) {
  const data = useKanso();
  const count = finishedToday(data).length;
  const [first] = tomorrowsTopThree(data);
  return (
    <Dialog title="Finish your day" onClose={onClose}>
      <h3 className="text-lg font-semibold">Today is closed</h3>
      <p className="text-sm">
        {count > 0 && `You finished ${count} ${count === 1 ? 'thing' : 'things'}. `}
        {first?.text ? `Tomorrow starts with: ${first.text}.` : 'Your open tasks are saved for tomorrow.'}
      </p>
      <p className="text-sm text-muted">Everything is written down, so you can leave work here.</p>
      <Button variant="primary" className="self-start" onClick={onClose}>
        Done
      </Button>
    </Dialog>
  );
}
