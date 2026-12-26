/** What belongs to no other tab: backups and help. */
import { useRef, useState } from 'react';
import { Button, Section } from '@/components/ui';
import { download, exportJson, exportMarkdown, parseImport } from '@/lib/export';
import { inPopup, openFileWindow } from '@/lib/files';
import { DOCS_URL } from '@/lib/links';
import { saveData } from '@/lib/storage';
import { pickData, useKanso } from '@/lib/store';
import type { KansoData } from '@/lib/types';
import { useSettingsLock } from './Locked';

export function DataSettings() {
  const data = pickData(useKanso());
  const stamp = new Date().toISOString().slice(0, 10);
  return (
    <Section
      id="data"
      title="Your data"
      description="Your tabs, tasks and notes are stored on this device. Export a backup, or import one to move your data to another browser."
    >
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => download(`kanso-backup-${stamp}.json`, exportJson(data), 'application/json')}>Export JSON</Button>
        <Button onClick={() => download(`kanso-${stamp}.md`, exportMarkdown(data), 'text/markdown')}>Export Markdown</Button>
        <ImportData />
      </div>
    </Section>
  );
}

/** Replaces everything in Kanso with a backup, after showing what is in it. */
export function ImportData() {
  const locked = useSettingsLock() !== null;
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<KansoData | null>(null);
  const [message, setMessage] = useState('');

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
    <>
      <Button disabled={locked} onClick={() => (inPopup() ? openFileWindow('import') : fileRef.current?.click())}>
        Import JSON…
      </Button>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file" onChange={(e) => onFile(e.target.files?.[0])} />
      {locked && <p className="basis-full text-xs text-muted">Importing is locked while strict mode is on and sites are blocked.</p>}
      {pending && (
        <div className="basis-full rounded-md border border-border bg-surface-2 p-3 text-sm">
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
      {message && (
        <p role="status" className="basis-full text-sm text-muted">
          {message}
        </p>
      )}
    </>
  );
}

export function HelpSettings() {
  return (
    <Section title="Help">
      <a href={DOCS_URL} target="_blank" rel="noreferrer" className="text-sm text-accent underline underline-offset-2">
        How to use Kanso
      </a>
    </Section>
  );
}
