import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { deleteRoutine, saveRoutine } from '@/lib/data';
import { hostOf } from '@/lib/domains';
import { send } from '@/lib/messages';
import { inSite } from '@/lib/notes';
import { newRoutine, normalizeUrl, routineSession } from '@/lib/routines';
import { useKanso } from '@/lib/store';
import type { Routine } from '@/lib/types';
import { Button, Card, Empty, inputClass } from './ui';

function summary(r: Routine, workspace?: string): string {
  return [
    r.urls.length && `${r.urls.length} ${r.urls.length === 1 ? 'website' : 'websites'}`,
    workspace,
    r.focus && `${r.focus.minutes} min focus`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Session storage: a routine being written, because the popup closes with every click beside it. */
const DRAFT_KEY = 'routineDraft';

/** Start, add and change routines. */
export function Routines() {
  const { routines, workspaces, update } = useKanso();
  const [editing, setEditing] = useState<Routine | null>(null);
  const [confirming, setConfirming] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void browser.storage.session.get(DRAFT_KEY).then((s) => s[DRAFT_KEY] && setEditing(s[DRAFT_KEY] as Routine));
  }, []);
  const stopEditing = () => {
    setEditing(null);
    void browser.storage.session.remove(DRAFT_KEY);
  };

  const start = async (id: string) => {
    setBusy(id);
    setError('');
    const win = await browser.windows.getCurrent();
    const result = await send({ type: 'run-routine', id, windowId: win.id });
    setBusy('');
    if (!result.ok) setError(result.error);
  };

  return (
    <>
      {routines.length === 0 && !editing && <Empty>No routines yet. Add one for the websites you open every morning.</Empty>}
      {routines.length > 0 && (
        <ul className="flex flex-col gap-2">
          {routines.map((r) =>
            editing?.id === r.id ? null : (
              <li key={r.id}>
                <Card className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-muted">{summary(r, workspaces.find((w) => w.id === r.workspaceId)?.name)}</span>
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant={confirming === r.id ? 'danger' : 'ghost'}
                    onClick={() => (confirming === r.id ? update((d) => deleteRoutine(d, r.id)) : setConfirming(r.id))}
                    onBlur={() => setConfirming('')}
                    aria-label={confirming === r.id ? `Confirm deleting ${r.name}` : `Delete ${r.name}`}
                  >
                    {confirming === r.id ? 'Confirm delete' : 'Delete'}
                  </Button>
                  <Button variant="primary" disabled={!!busy} onClick={() => start(r.id)} aria-label={`Start ${r.name}`}>
                    <Icon name="play" filled className="size-3.5" />
                    Start
                  </Button>
                </Card>
              </li>
            ),
          )}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {editing ? (
        <RoutineForm key={editing.id} initial={editing} onDone={stopEditing} />
      ) : (
        <Button className="self-start" onClick={() => setEditing(newRoutine())}>
          Add a routine
        </Button>
      )}
    </>
  );
}

function RoutineForm({ initial, onDone }: { initial: Routine; onDone: () => void }) {
  const { workspaces, focusConfig, update } = useKanso();
  const [routine, setRoutine] = useState(initial);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const change = (patch: Partial<Routine>) => setRoutine((r) => ({ ...r, ...patch }));
  const { focus } = routine;
  useEffect(() => void browser.storage.session.set({ [DRAFT_KEY]: routine }), [routine]);
  const sessions = workspaces.find((w) => w.id === routine.workspaceId)?.sessions ?? [];

  const addUrls = (urls: string[]) => setRoutine((r) => ({ ...r, urls: [...new Set([...r.urls, ...urls])] }));
  const addInput = () => {
    const url = normalizeUrl(input);
    if (!url) return setError('Enter a web address like github.com');
    setError('');
    setInput('');
    addUrls([url]);
  };
  const addWindow = async () => {
    const tabs = await browser.tabs.query({ currentWindow: true });
    const urls = tabs.flatMap((t) => (t.url && /^https?:/.test(t.url) && !t.incognito ? [t.url] : []));
    setError(urls.length ? '' : 'This window has no other websites open.');
    addUrls(urls);
  };

  const pageUrls = [...routine.urls, ...(routineSession({ workspaces }, routine)?.tabs.map((t) => t.url) ?? [])];
  const blocked = focusConfig.blocklist.filter((site) => pageUrls.some((u) => inSite(hostOf(u), site)));

  const save = async () => {
    // Keep an address the user typed but didn't add.
    const typed = input.trim() ? normalizeUrl(input) : null;
    if (input.trim() && !typed) return setError('Enter a web address like github.com');
    const urls = typed ? [...new Set([...routine.urls, typed])] : routine.urls;
    if (!routine.name.trim()) return setError('Give the routine a name.');
    if (!urls.length && !routine.workspaceId && !focus) return setError('Add a website, a workspace or a focus session.');
    await update((d) => saveRoutine(d, { ...routine, name: routine.name.trim(), urls }));
    onDone();
  };

  return (
    <Card className="flex flex-col gap-3">
      <label className="text-sm">
        <span className="mb-1 block text-muted">Name</span>
        <input className={inputClass} placeholder="Morning work" value={routine.name} onChange={(e) => change({ name: e.target.value })} maxLength={60} autoFocus />
      </label>

      <div className="text-sm">
        <span className="mb-1 block text-muted">Websites to open</span>
        <ul>
          {routine.urls.map((url) => (
            <li key={url} className="flex items-center gap-2 py-0.5">
              <span className="min-w-0 flex-1 truncate text-xs" title={url}>
                {url}
              </span>
              <Button size="sm" variant="ghost" onClick={() => change({ urls: routine.urls.filter((u) => u !== url) })} aria-label={`Remove ${url}`}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex gap-2">
          <input
            className={inputClass}
            placeholder="github.com"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addInput()}
            aria-label="Website to open"
          />
          <Button onClick={addInput}>Add</Button>
        </div>
        <button type="button" className="mt-1.5 text-xs text-accent hover:underline" onClick={addWindow}>
          Add this window's tabs
        </button>
      </div>

      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <label>
          <span className="mb-1 block text-muted">Workspace</span>
          <select className={inputClass} value={routine.workspaceId ?? ''} onChange={(e) => change({ workspaceId: e.target.value || undefined, sessionId: undefined })}>
            <option value="">None</option>
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        {routine.workspaceId && (
          <label>
            <span className="mb-1 block text-muted">Session to open</span>
            <select className={inputClass} value={routine.sessionId ?? ''} onChange={(e) => change({ sessionId: e.target.value || undefined })}>
              <option value="">Newest one</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="accent-[var(--k-accent)]"
          checked={!!focus}
          onChange={(e) => change({ focus: e.target.checked ? { goal: '', minutes: focusConfig.workMinutes } : undefined })}
        />
        Start a focus session
      </label>
      {focus && (
        <div className="flex gap-2">
          <input
            className={inputClass}
            placeholder="Goal (optional)"
            value={focus.goal}
            onChange={(e) => change({ focus: { ...focus, goal: e.target.value } })}
            maxLength={200}
            aria-label="Focus goal"
          />
          <label className="flex shrink-0 items-center gap-1 text-sm text-muted">
            <input
              type="number"
              min={1}
              max={180}
              className={`${inputClass.replace('w-full', '')} w-20`}
              value={focus.minutes}
              onChange={(e) => change({ focus: { ...focus, minutes: Math.min(180, Math.max(1, Math.round(Number(e.target.value) || 1))) } })}
            />
            minutes
          </label>
        </div>
      )}

      {blocked.length > 0 && (
        <p className="text-xs text-muted">
          <strong className="text-fg">{blocked.join(', ')}</strong> {blocked.length === 1 ? 'is' : 'are'} on your blocked sites list, so {blocked.length === 1 ? 'it' : 'they'}{' '}
          won't open while a focus session or schedule is running.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="primary" onClick={save}>
          Save routine
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}
