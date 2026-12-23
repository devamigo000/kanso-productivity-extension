import { useEffect, useRef, useState, type ReactNode } from 'react';
import { pickData, useKanso } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { Button, Card, inputClass } from '@/components/ui';
import { normalizeDomain, originsFor } from '@/lib/domains';
import { addWorkspace, deleteWorkspace, updateWorkspace, WORKSPACE_COLORS } from '@/lib/data';
import { download, exportJson, exportMarkdown, parseImport } from '@/lib/export';
import { saveData } from '@/lib/storage';
import type { KansoData } from '@/lib/types';
import { StrictChallenge, useLockedUntil } from '@/components/StrictChallenge';
import { formatWhen } from '@/lib/when';
import { PauseSettings, ReportSettings, ScheduleSettings } from './blocking';
import { releaseAccess } from '@/lib/access';
import { RoutineEditor } from '@/components/Routines';
import { DOCS_URL } from '@/lib/links';
import {
  AccountSettings,
  AutoArchiveSettings,
  BudgetSettings,
  FeedSettings,
  Section,
  SnippetSettings,
  SyncSettings,
  Toggle,
} from './sections';
import { SoundSettings } from './sounds';

export default function App() {
  useApplyTheme();
  const ready = useKanso((s) => s.ready);
  const lockEnd = useLockedUntil();
  const [unlocked, setUnlocked] = useState(false);
  const locked = lockEnd !== null && !unlocked;

  // Ask again the next time strict mode is protecting something.
  useEffect(() => {
    if (lockEnd === null) setUnlocked(false);
  }, [lockEnd]);

  useEffect(() => {
    if (ready && location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }, [ready]);

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Kanso settings</h1>
        <p className="mt-1 text-sm text-muted">Your tabs, tasks and notes are stored on this device. Only your Google sign-in uses Kanso's account server.</p>
        <p className="mt-2 text-sm">
          <a href={DOCS_URL} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
            How to use Kanso
          </a>
        </p>
      </header>
      {ready && (
        <main className="flex flex-col gap-8">
          <AccountSettings />
          <Section id="appearance" title="Appearance">
            <div className="flex items-center justify-between">
              <span className="text-sm">Theme</span>
              <ThemeSwitcher />
            </div>
          </Section>
          {locked && (
            <Card className="p-4">
              <p className="mb-3 text-sm">Your focus, blocking and import settings are locked until {formatWhen(lockEnd)}.</p>
              <StrictChallenge action="change them now" onPass={() => setUnlocked(true)} />
            </Card>
          )}
          <Lockable locked={locked}>
            <FocusSettings />
            <BlocklistSettings />
            <ScheduleSettings />
            <PauseSettings />
            <BudgetSettings />
          </Lockable>
          <Section
            id="routines"
            title="Work routines"
            description="Open your websites and saved tabs and start a focus session in one click, from the popup, the dashboard or the command palette. Tabs that are already open aren't opened twice."
          >
            <RoutineEditor />
          </Section>
          <SoundSettings />
          <ReportSettings />
          <FeedSettings />
          <WorkspaceSettings />
          <AutoArchiveSettings />
          <SnippetSettings />
          <SyncSettings />
          <DataSettings locked={locked} />
        </main>
      )}
    </div>
  );
}

/** Turns off every control inside while strict mode is protecting a session or schedule. */
function Lockable({ locked, children }: { locked: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={locked} className={`flex min-w-0 flex-col gap-8 ${locked ? 'opacity-60' : ''}`}>
      {children}
    </fieldset>
  );
}

function FocusSettings() {
  const { focusConfig, update } = useKanso();
  const fields: { key: 'workMinutes' | 'shortBreakMinutes' | 'longBreakMinutes'; label: string }[] = [
    { key: 'workMinutes', label: 'Focus' },
    { key: 'shortBreakMinutes', label: 'Short break' },
    { key: 'longBreakMinutes', label: 'Long break' },
  ];
  return (
    <Section id="focus" title="Focus timer" description="Lengths in minutes. A long break comes after every fourth focus session.">
      <div className="grid grid-cols-3 gap-3">
        {fields.map((f) => (
          <label key={f.key} className="text-sm">
            <span className="mb-1 block text-muted">{f.label}</span>
            <input
              type="number"
              min={1}
              max={180}
              className={inputClass}
              value={focusConfig[f.key]}
              onChange={(e) => {
                const n = Math.min(180, Math.max(1, Math.round(Number(e.target.value) || 1)));
                void update((d) => ({ ...d, focusConfig: { ...d.focusConfig, [f.key]: n } }));
              }}
            />
          </label>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
        <span>Strict mode</span>
        <Toggle
          checked={focusConfig.strictMode}
          onChange={(strictMode) => update((d) => ({ ...d, focusConfig: { ...d.focusConfig, strictMode } }))}
          label="Strict mode"
        />
      </div>
      <p className="mt-1 text-xs text-muted">
        While a focus session or schedule is blocking sites, you have to type a sentence to stop it early, change these settings or log out. It can't stop you from
        turning Kanso off in your browser.
      </p>
    </Section>
  );
}

function BlocklistSettings() {
  const { focusConfig, update } = useKanso();
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [granted, setGranted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    Promise.all(
      focusConfig.blocklist.map(async (d) => [d, await browser.permissions.contains({ origins: originsFor(d) })] as const),
    ).then((pairs) => setGranted(Object.fromEntries(pairs)));
  }, [focusConfig.blocklist]);

  const add = async () => {
    const domain = normalizeDomain(input);
    if (!domain) return setError('Enter a site like youtube.com');
    setError('');
    setInput('');
    if (!focusConfig.blocklist.includes(domain)) {
      await update((d) => ({ ...d, focusConfig: { ...d.focusConfig, blocklist: [...d.focusConfig.blocklist, domain] } }));
    }
    await requestAccess(domain);
  };

  const requestAccess = async (domain: string) => {
    const ok = await browser.permissions.request({ origins: originsFor(domain) }).catch(() => false);
    setGranted((g) => ({ ...g, [domain]: ok }));
    // Rebuild rules so this site switches from "blocked" to the friendlier redirect.
    if (ok) await update((d) => ({ ...d }));
  };

  const remove = async (domain: string) => {
    await update((d) => ({
      ...d,
      focusConfig: { ...d.focusConfig, blocklist: d.focusConfig.blocklist.filter((x) => x !== domain) },
    }));
    await releaseAccess(domain);
  };

  return (
    <Section
      id="blocking"
      title="Blocked sites"
      description="These sites are blocked while a focus session or a schedule is running. Subdomains are included."
    >
      <div className="flex gap-2">
        <input
          className={inputClass}
          placeholder="youtube.com"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          aria-label="Site to block"
        />
        <Button variant="primary" onClick={add}>
          Add
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
      <ul className="mt-3 divide-y divide-border">
        {focusConfig.blocklist.length === 0 && <li className="py-2 text-sm text-muted">No sites yet.</li>}
        {focusConfig.blocklist.map((d) => (
          <li key={d} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">{d}</span>
            {granted[d] === false && (
              <button
                type="button"
                className="text-xs text-accent hover:underline"
                onClick={() => requestAccess(d)}
                title="Without access, Chrome shows its own error page instead of Kanso's focus page"
              >
                Allow focus page
              </button>
            )}
            <Button size="sm" variant="ghost" onClick={() => remove(d)} aria-label={`Remove ${d}`}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function WorkspaceSettings() {
  const { workspaces, update } = useKanso();
  const [name, setName] = useState('');

  const add = async () => {
    if (!name.trim()) return;
    const color = WORKSPACE_COLORS[workspaces.length % WORKSPACE_COLORS.length] ?? '#64748b';
    await update((d) => addWorkspace(d, name.trim(), color));
    setName('');
  };

  return (
    <Section id="workspaces" title="Workspaces" description="Group saved sessions by project. Deleting a workspace moves its sessions to the first one.">
      <ul className="flex flex-col gap-2">
        {workspaces.map((w) => (
          <li key={w.id} className="flex items-center gap-2">
            <select
              value={w.color}
              onChange={(e) => update((d) => updateWorkspace(d, w.id, { color: e.target.value }))}
              className="h-7 w-10 cursor-pointer appearance-none rounded border border-field text-transparent"
              style={{ background: w.color }}
              aria-label={`Color for ${w.name}`}
            >
              {WORKSPACE_COLORS.map((c) => (
                <option key={c} value={c} style={{ background: c, color: '#fff' }}>
                  {c}
                </option>
              ))}
            </select>
            <input
              className={inputClass}
              defaultValue={w.name}
              onBlur={(e) => e.target.value.trim() && update((d) => updateWorkspace(d, w.id, { name: e.target.value.trim() }))}
              aria-label="Workspace name"
            />
            <label className="flex shrink-0 items-center gap-1 text-xs text-muted" title="Show on dashboard">
              <input
                type="checkbox"
                checked={!!w.pinned}
                onChange={(e) => update((d) => updateWorkspace(d, w.id, { pinned: e.target.checked }))}
                className="accent-[var(--k-accent)]"
              />
              Pin
            </label>
            <span className="w-20 shrink-0 text-right text-xs text-muted">{w.sessions.length} {w.sessions.length === 1 ? 'session' : 'sessions'}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={workspaces.length <= 1}
              onClick={() => update((d) => deleteWorkspace(d, w.id))}
              aria-label={`Delete ${w.name}`}
            >
              Delete
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input
          className={inputClass}
          placeholder="New workspace, e.g. Research"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          aria-label="New workspace name"
        />
        <Button variant="primary" onClick={add}>
          Add
        </Button>
      </div>
    </Section>
  );
}

function DataSettings({ locked }: { locked: boolean }) {
  const state = useKanso();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<KansoData | null>(null);
  const [message, setMessage] = useState('');

  const data: KansoData = pickData(state);
  const stamp = new Date().toISOString().slice(0, 10);

  const onFile = async (file: File | undefined) => {
    setMessage('');
    setPending(null);
    if (!file) return;
    try {
      setPending(parseImport(await file.text()));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not read that file.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const confirmImport = async () => {
    if (!pending) return;
    await saveData(pending);
    setPending(null);
    setMessage('Import complete.');
  };

  const sessionCount = (d: KansoData) => d.workspaces.reduce((n, w) => n + w.sessions.length, 0);

  return (
    <Section id="data" title="Your data" description="Export a backup or move your data to another browser.">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => download(`kanso-backup-${stamp}.json`, exportJson(data), 'application/json')}>Export JSON</Button>
        <Button onClick={() => download(`kanso-${stamp}.md`, exportMarkdown(data), 'text/markdown')}>Export Markdown</Button>
        <Button disabled={locked} onClick={() => fileRef.current?.click()}>Import JSON…</Button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      {pending && (
        <div className="mt-3 rounded-md border border-border bg-surface-2 p-3 text-sm">
          <p>
            This file has {pending.workspaces.length} workspaces, {sessionCount(pending)} sessions, {pending.tasks.length} tasks and{' '}
            {pending.notes.length} notes. Importing <strong>replaces</strong> everything currently in Kanso.
          </p>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" disabled={locked} onClick={confirmImport}>
              Replace my data
            </Button>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {message && <p className="mt-2 text-sm text-muted">{message}</p>}
    </Section>
  );
}
