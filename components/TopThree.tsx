import { useKanso } from '@/lib/store';
import { setPriority, todaysTopThree, togglePriority } from '@/lib/plan';
import { byImportance } from '@/lib/data';
import { dragItem } from './DayPlan';
import { Icon } from './Icon';
import { Button, Card } from './ui';

const PLACEHOLDERS = ['Most important thing today', 'Second priority', 'Third priority'];

export function TopThree() {
  const data = useKanso();
  const items = todaysTopThree(data);

  const free = items.findIndex((i) => !i.text);
  const taskOf = (taskId?: string) => data.tasks.find((t) => t.id === taskId);
  const important = byImportance(data.tasks.filter((t) => t.important && !t.completed && !items.some((i) => i.taskId === t.id || i.text === t.text)));

  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Today's top 3</h2>
      <ol className="flex flex-col gap-2">
        {items.map((it, i) => (
          <li key={i} className="flex flex-wrap items-center gap-x-3">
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
              className={`min-w-0 flex-1 border-b border-transparent bg-transparent py-1 text-lg outline-none placeholder:text-muted focus:border-accent ${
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
                <Icon name="grip" />
              </span>
            )}
            {!it.done && taskOf(it.taskId)?.why && <p className="basis-full break-words pl-7 text-xs text-muted">{taskOf(it.taskId)!.why}</p>}
          </li>
        ))}
      </ol>
      {free >= 0 && important.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <h3 className="mb-2 text-xs text-muted">Important, and not in your top 3</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {important.slice(0, 3).map((t) => (
              <li key={t.id} className="flex items-start gap-2">
                <span className="min-w-0 flex-1 break-words">
                  {t.text}
                  {t.why && <span className="block text-xs text-muted">{t.why}</span>}
                </span>
                <Button size="sm" onClick={() => data.update((d) => setPriority(d, free, { text: t.text, done: false, taskId: t.id }))} aria-label={`Add "${t.text}" to today's top 3`}>
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
