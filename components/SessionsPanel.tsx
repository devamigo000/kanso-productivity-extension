import { useState } from 'react';
import { useKanso } from '@/lib/store';
import { defaultWorkspace, moveSession, removeSession } from '@/lib/data';
import { send } from '@/lib/messages';
import type { Session, Workspace } from '@/lib/types';
import { Icon } from './Icon';
import { SnoozedTabs, TabTools } from './TabTools';
import { Button, Card, Empty, SectionTitle, inputClass } from './ui';

export function SessionsPanel() {
  const workspaces = useKanso((s) => s.workspaces);
  const corral = useKanso((s) => s.corralTabs);
  const autoArchive = useKanso((s) => s.settings.autoArchiveHours);
  const [title, setTitle] = useState('');
  const settings = useKanso((s) => s.settings);
  /** Follows the default until the user picks one here. */
  const [picked, setWorkspaceId] = useState('');
  const workspaceId = workspaces.some((w) => w.id === picked) ? picked : defaultWorkspace({ workspaces, settings });
  const [filter, setFilter] = useState<string>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const collapse = async () => {
    setBusy(true);
    setError('');
    const win = await browser.windows.getCurrent();
    const res = await send({ type: 'collapse-window', windowId: win.id!, workspaceId, title });
    setBusy(false);
    if (!res.ok) setError(res.error);
    else setTitle('');
  };

  const shown = filter === 'all' ? workspaces : workspaces.filter((w) => w.id === filter);
  const total = shown.reduce((n, w) => n + w.sessions.length, 0);

  return (
    <div>
      <Card className="flex flex-col gap-2">
        <input
          className={inputClass}
          placeholder="Session name (optional)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !busy && collapse()}
          aria-label="Session name"
        />
        <div className="flex gap-2">
          <select
            className={`${inputClass} flex-1`}
            value={workspaceId}
            onChange={(e) => setWorkspaceId(e.target.value)}
            aria-label="Save to workspace"
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <Button variant="primary" onClick={collapse} disabled={busy}>
            {busy ? 'Saving…' : 'Save & close tabs'}
          </Button>
        </div>
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </Card>
      <TabTools />
      <SnoozedTabs />

      <SectionTitle
        action={
          <select
            className="rounded border border-field bg-surface px-1 py-0.5 text-xs"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter by workspace"
          >
            <option value="all">All workspaces</option>
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        }
      >
        Saved sessions
      </SectionTitle>

      {total === 0 ? (
        <Empty>No saved sessions yet. Save this window's tabs to free up memory.</Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {shown.flatMap((ws) => ws.sessions.map((s) => <SessionRow key={s.id} session={s} ws={ws} workspaces={workspaces} />))}
        </div>
      )}

      {(corral.length > 0 || autoArchive) && <Corral />}
    </div>
  );
}

function Corral() {
  const corral = useKanso((s) => s.corralTabs);
  const hours = useKanso((s) => s.settings.autoArchiveHours);
  const update = useKanso((s) => s.update);
  const [open, setOpen] = useState(false);

  const restore = async (index: number) => {
    const tab = corral[index];
    if (!tab) return;
    await browser.tabs.create({ url: tab.url, active: false });
    await update((d) => ({ ...d, corralTabs: d.corralTabs.filter((_, i) => i !== index) }));
  };

  return (
    <>
      <SectionTitle
        action={
          corral.length > 0 && (
            <button type="button" className="text-xs text-muted hover:text-fg" onClick={() => update((d) => ({ ...d, corralTabs: [] }))}>
              Clear all
            </button>
          )
        }
      >
        Corral ({corral.length})
      </SectionTitle>
      {corral.length === 0 ? (
        <Empty>Tabs unused for {hours} {hours === 1 ? 'hour' : 'hours'} will appear here.</Empty>
      ) : (
        <Card className="p-1">
          <ul className={open ? '' : 'max-h-44 overflow-hidden'}>
            {corral.map((t, i) => (
              <li key={`${t.url}-${t.archivedAt}-${i}`} className="group flex items-center gap-2 rounded px-2 py-1 hover:bg-surface-2">
                {t.favIconUrl ? <img src={t.favIconUrl} alt="" className="h-3.5 w-3.5 shrink-0" /> : <span className="h-3.5 w-3.5 shrink-0 rounded-sm bg-surface-2" />}
                <button type="button" onClick={() => restore(i)} className="min-w-0 flex-1 truncate text-left text-xs" title={`Restore ${t.url}`}>
                  {t.title}
                </button>
                <span className="shrink-0 text-xs text-muted">{t.archivedAt ? new Date(t.archivedAt).toLocaleDateString() : ''}</span>
              </li>
            ))}
          </ul>
          {corral.length > 7 && (
            <button type="button" className="w-full py-1 text-xs text-accent hover:underline" onClick={() => setOpen(!open)}>
              {open ? 'Show less' : `Show all ${corral.length}`}
            </button>
          )}
        </Card>
      )}
    </>
  );
}

function SessionRow({ session, ws, workspaces }: { session: Session; ws: Workspace; workspaces: Workspace[] }) {
  const update = useKanso((s) => s.update);
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const restore = async (target: 'current' | 'new') => {
    const win = await browser.windows.getCurrent();
    await send({ type: 'restore-session', sessionId: session.id, target, windowId: win.id });
  };

  return (
    <Card className="p-0">
      <button
        type="button"
        className="flex w-full items-center gap-2 px-3 py-2 text-left"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ws.color }} title={ws.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{session.title}</span>
          <span className="block text-xs text-muted">
            {session.tabs.length} tabs · {ws.name} · {new Date(session.createdAt).toLocaleDateString()}
          </span>
        </span>
        <Icon name="chevron" className={`size-4 text-muted transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>

      {open && (
        <div className="border-t border-border px-3 py-2">
          <ul className="mb-2 max-h-40 overflow-y-auto">
            {session.tabs.map((t, i) => (
              <li key={i}>
                <a
                  href={t.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded px-1 py-0.5 text-xs hover:bg-surface-2"
                  title={t.url}
                >
                  {t.favIconUrl ? (
                    <img src={t.favIconUrl} alt="" className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <span className="h-3.5 w-3.5 shrink-0 rounded-sm bg-surface-2" />
                  )}
                  <span className="truncate">{t.title}</span>
                </a>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="primary" onClick={() => restore('current')}>
              Restore here
            </Button>
            <Button size="sm" onClick={() => restore('new')}>
              New window
            </Button>
            <select
              className="rounded border border-field bg-surface px-1 py-1 text-xs"
              value={ws.id}
              onChange={(e) => update((d) => moveSession(d, session.id, e.target.value))}
              aria-label="Move to workspace"
            >
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant={confirmDelete ? 'danger' : 'ghost'}
              className="ml-auto"
              onClick={() => (confirmDelete ? update((d) => removeSession(d, session.id)) : setConfirmDelete(true))}
              onBlur={() => setConfirmDelete(false)}
            >
              {confirmDelete ? 'Confirm delete' : 'Delete'}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
