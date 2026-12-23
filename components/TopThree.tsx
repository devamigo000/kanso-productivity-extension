import { useKanso } from '@/lib/store';
import { setPriority, todaysTopThree, togglePriority } from '@/lib/plan';
import { dragItem } from './DayPlan';
import { Card } from './ui';

const PLACEHOLDERS = ['Most important thing today', 'Second priority', 'Third priority'];

export function TopThree() {
  const data = useKanso();
  const items = todaysTopThree(data);

  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Today's top 3</h2>
      <ol className="flex flex-col gap-2">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={it.done}
              disabled={!it.text}
              onChange={() => data.update((d) => togglePriority(d, i))}
              className="h-4 w-4 accent-[var(--k-accent)]"
              aria-label={`Mark priority ${i + 1} done`}
            />
            <input
              key={`${i}-${it.text}`}
              defaultValue={it.text}
              placeholder={PLACEHOLDERS[i]}
              onBlur={(e) => {
                const text = e.target.value.trim();
                if (text === it.text) return;
                void data.update((d) => setPriority(d, i, { text, done: false, taskId: d.tasks.find((t) => !t.completed && t.text === text)?.id }));
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              className={`min-w-0 flex-1 border-b border-transparent bg-transparent py-1 text-lg outline-none placeholder:text-muted/60 focus:border-border ${
                it.done ? 'text-muted line-through' : ''
              }`}
              aria-label={`Priority ${i + 1}`}
            />
            {it.text && !it.done && (
              <span
                {...dragItem({ text: it.text, taskId: it.taskId })}
                className="cursor-grab select-none text-muted"
                title="Drag to your day plan"
                aria-hidden="true"
              >
                ⠿
              </span>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
