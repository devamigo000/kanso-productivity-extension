/** The Today tab: priorities, what to do now, the day plan and its settings. */
import { send } from '@/lib/messages';
import { themeOn } from '@/lib/plan';
import { useKanso } from '@/lib/store';
import { DayThemes, PlanStartField } from './DayPlan';
import { PlanNow } from './PlanNow';
import { ShutdownCard, ShutdownReminder } from './Shutdown';
import { TopThree } from './TopThree';
import { Button, Card, Section, SectionTitle } from './ui';

export function TodayOverview() {
  const theme = themeOn({ settings: useKanso((s) => s.settings) }, new Date());
  return (
    <>
      {theme && (
        <p className="text-sm">
          Today's theme: <strong>{theme}</strong>
        </p>
      )}
      <TopThree />
      <PlanNow />
      <ShutdownCard />
      <PinnedWorkspaces />
    </>
  );
}


export function TodaySettings() {
  return (
    <>
      <Section title="When a block starts" description="What Kanso does when a block of your day plan begins.">
        <PlanStartField />
      </Section>
      <Section title="Day themes" description="Give a weekday one kind of work, so you switch less. Leave a day empty for no theme.">
        <DayThemes />
      </Section>
      <Section title="Finish your day" description="A reminder to close the workday. It waits until a running focus session is over.">
        <ShutdownReminder />
      </Section>
    </>
  );
}

function PinnedWorkspaces() {
  const workspaces = useKanso((s) => s.workspaces).filter((w) => w.pinned);
  if (!workspaces.length) return null;
  const open = async (sessionId: string) => {
    const win = await browser.windows.getCurrent();
    await send({ type: 'restore-session', sessionId, target: 'current', windowId: win.id });
  };
  return (
    <div>
      <SectionTitle>Pinned workspaces</SectionTitle>
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        {workspaces.map((w) => (
          <Card key={w.id}>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-medium">
              <span className="size-2.5 rounded-full" style={{ background: w.color }} />
              {w.name}
            </h3>
            {w.sessions.length === 0 && <p className="text-xs text-muted">No sessions yet.</p>}
            <ul className="flex flex-col gap-1">
              {w.sessions.slice(0, 5).map((s) => (
                <li key={s.id} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{s.title}</span>
                  <span className="shrink-0 text-xs text-muted">{s.tabs.length} tabs</span>
                  <Button size="sm" variant="ghost" onClick={() => open(s.id)} aria-label={`Open ${s.title}`}>
                    Open
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
