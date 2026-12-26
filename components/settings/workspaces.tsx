import { useState } from 'react';
import { Button, inputClass, Section } from '@/components/ui';
import { addWorkspace, deleteWorkspace, updateWorkspace, WORKSPACE_COLORS } from '@/lib/data';
import { useKanso } from '@/lib/store';

export function WorkspaceSettings() {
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
          <li key={w.id} className="flex flex-wrap items-center gap-2">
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
              className={`${inputClass.replace('w-full', '')} min-w-28 flex-1`}
              defaultValue={w.name}
              onBlur={(e) => e.target.value.trim() && update((d) => updateWorkspace(d, w.id, { name: e.target.value.trim() }))}
              aria-label="Workspace name"
            />
            <label className="flex shrink-0 items-center gap-1 text-xs text-muted" title="Show in Today">
              <input
                type="checkbox"
                checked={!!w.pinned}
                onChange={(e) => update((d) => updateWorkspace(d, w.id, { pinned: e.target.checked }))}
                className="accent-[var(--k-accent)]"
              />
              Pin to Today
            </label>
            <span className="shrink-0 text-right text-xs text-muted">{w.sessions.length} {w.sessions.length === 1 ? 'session' : 'sessions'}</span>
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
