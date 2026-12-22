import { Account } from '@/components/Account';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useKanso } from '@/lib/store';
import { Button, Card, inputClass } from '@/components/ui';
import { normalizeDomain } from '@/lib/domains';
import { ALL_SITES } from '@/lib/feeds';
import { FEED_SITE_KEYS, FEED_SITES, partHidden, type FeedSite } from '@/lib/feedSites';
import { formatMinutes, loadUsage, USAGE_KEY, type Usage } from '@/lib/usage';
import { NoisePlayer } from '@/lib/noiseGen';
import { validTrigger } from '@/lib/snippets';
import { newId } from '@/lib/id';
import type { Noise } from '@/lib/types';

export function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6">
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="mb-3 mt-0.5 text-sm text-muted">{description}</p>}
      <Card className={`p-4 ${description ? '' : 'mt-3'}`}>{children}</Card>
    </section>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-accent' : 'bg-border'}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
    </button>
  );
}

export function AutoArchiveSettings() {
  const { settings, corralTabs, update } = useKanso();
  const options = [null, 1, 2, 4, 8, 12, 24];
  return (
    <Section
      id="corral"
      title="Auto-archive idle tabs"
      description="Tabs you haven't opened for a while move to the Corral in the Sessions tab, where you can restore them. Pinned, playing and active tabs are never archived."
    >
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="archive-hours" className="text-sm">
          Archive tabs unused for
        </label>
        <select
          id="archive-hours"
          className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
          value={settings.autoArchiveHours ?? ''}
          onChange={(e) =>
            update((d) => ({ ...d, settings: { ...d.settings, autoArchiveHours: e.target.value ? Number(e.target.value) : null } }))
          }
        >
          {options.map((h) => (
            <option key={h ?? 'off'} value={h ?? ''}>
              {h === null ? 'Off' : `${h} ${h === 1 ? 'hour' : 'hours'}`}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-2 text-xs text-muted">{corralTabs.length} tabs in the Corral.</p>
    </Section>
  );
}

export function BudgetSettings() {
  const { focusConfig, update } = useKanso();
  const [domain, setDomain] = useState('');
  const [minutes, setMinutes] = useState(20);
  const [error, setError] = useState('');
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    loadUsage().then(setUsage);
    const listener = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && USAGE_KEY in changes) loadUsage().then(setUsage);
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, []);

  const setBudget = (d: string, mins: number | null) =>
    update((data) => {
      const dailyBudgets = { ...data.focusConfig.dailyBudgets };
      if (mins === null) delete dailyBudgets[d];
      else dailyBudgets[d] = mins;
      return { ...data, focusConfig: { ...data.focusConfig, dailyBudgets } };
    });

  const add = async () => {
    const d = normalizeDomain(domain);
    if (!d) return setError('Enter a site like youtube.com');
    setError('');
    setDomain('');
    await setBudget(d, Math.min(720, Math.max(1, Math.round(minutes))));
  };

  const entries = Object.entries(focusConfig.dailyBudgets);
  return (
    <Section
      id="budgets"
      title="Daily time limits"
      description="Limit how long you spend on a site each day. You get a warning 5 minutes before the limit, then the site is blocked until midnight."
    >
      <div className="flex gap-2">
        <input className={inputClass} placeholder="youtube.com" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Site" />
        <label className="flex shrink-0 items-center gap-1 text-sm text-muted">
          <input
            type="number"
            min={1}
            max={720}
            className={`${inputClass.replace('w-full', '')} w-20`}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value) || 1)}
            aria-label="Minutes per day"
          />
          min/day
        </label>
        <Button variant="primary" onClick={add}>
          Add
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
      <ul className="mt-3 divide-y divide-border">
        {entries.length === 0 && <li className="py-2 text-sm text-muted">No limits yet.</li>}
        {entries.map(([d, mins]) => {
          const used = usage?.seconds[d] ?? 0;
          const pct = Math.min(100, (used / (mins * 60)) * 100);
          return (
            <li key={d} className="py-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="flex-1">{d}</span>
                <span className="text-xs text-muted">
                  {formatMinutes(used)} of {mins}m today
                </span>
                <Button size="sm" variant="ghost" onClick={() => setBudget(d, null)} aria-label={`Remove limit for ${d}`}>
                  Remove
                </Button>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${d} usage`}>
                <div className={`h-full ${pct >= 100 ? 'bg-red-500' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function FeedSettings() {
  const { focusConfig, update } = useKanso();
  const [granted, setGranted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    Promise.all(
      FEED_SITE_KEYS.map(async (k) => [k, await browser.permissions.contains({ origins: FEED_SITES[k].origins })] as const),
    ).then((p) => setGranted(Object.fromEntries(p)));
  }, [focusConfig.feedEradicator]);

  const toggle = async (key: FeedSite, on: boolean) => {
    if (on) {
      const ok = await browser.permissions.request({ origins: FEED_SITES[key].origins }).catch(() => false);
      if (!ok) return;
    }
    await update((d) => ({
      ...d,
      focusConfig: { ...d.focusConfig, feedEradicator: { ...d.focusConfig.feedEradicator, [key]: on } },
    }));
  };

  const setPart = (site: FeedSite, part: string, hide: boolean) =>
    update((d) => ({
      ...d,
      focusConfig: { ...d.focusConfig, feedParts: { ...d.focusConfig.feedParts, [`${site}.${part}`]: hide } },
    }));

  return (
    <Section
      id="feeds"
      title="Hide distracting feeds"
      description="Turn on a site, then choose what to hide on it. Search and messages keep working. Kanso asks for access to each site you turn on. Reload that site's open tabs the first time."
    >
      <ul className="flex flex-col gap-3">
        {FEED_SITE_KEYS.map((k) => (
          <li key={k} className="text-sm">
            <div className="flex items-center justify-between">
              <span>
                {FEED_SITES[k].label}
                {focusConfig.feedEradicator[k] && granted[k] === false && (
                  <span className="ml-2 text-xs text-red-600 dark:text-red-400">needs site access</span>
                )}
              </span>
              <Toggle checked={focusConfig.feedEradicator[k]} onChange={(v) => toggle(k, v)} label={`Hide ${FEED_SITES[k].label} feeds`} />
            </div>
            {focusConfig.feedEradicator[k] && (
              <fieldset className="mt-2 flex flex-col gap-1.5 border-l-2 border-border pl-3">
                <legend className="sr-only">What to hide on {FEED_SITES[k].label}</legend>
                {Object.entries(FEED_SITES[k].parts).map(([part, { label }]) => (
                  <label key={part} className="flex items-center gap-2 text-muted">
                    <input
                      type="checkbox"
                      className="accent-accent"
                      checked={partHidden(focusConfig.feedParts, k, part)}
                      onChange={(e) => setPart(k, part, e.target.checked)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

const NOISES: { value: Noise; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'white', label: 'White noise' },
  { value: 'pink', label: 'Pink noise' },
  { value: 'brown', label: 'Brown noise' },
];

export function NoiseSettings() {
  const { settings, update } = useKanso();
  const player = useRef<NoisePlayer | null>(null);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => () => player.current?.stop(), []);
  useEffect(() => {
    if (previewing) player.current?.play(settings.ambientNoise === 'off' ? 'pink' : settings.ambientNoise, settings.noiseVolume);
  }, [settings.ambientNoise, settings.noiseVolume, previewing]);

  const preview = () => {
    player.current ??= new NoisePlayer();
    if (previewing) {
      player.current.stop();
      setPreviewing(false);
    } else {
      player.current.play(settings.ambientNoise === 'off' ? 'pink' : settings.ambientNoise, settings.noiseVolume);
      setPreviewing(true);
    }
  };

  return (
    <Section id="noise" title="Focus sounds" description="Background noise that plays during focus sessions. Generated on your device, nothing is streamed.">
      <div className="flex flex-wrap items-center gap-3">
        <select
          className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
          value={settings.ambientNoise}
          onChange={(e) => update((d) => ({ ...d, settings: { ...d.settings, ambientNoise: e.target.value as Noise } }))}
          aria-label="Focus sound"
        >
          {NOISES.map((n) => (
            <option key={n.value} value={n.value}>
              {n.label}
            </option>
          ))}
        </select>
        <label className="flex flex-1 items-center gap-2 text-sm text-muted">
          Volume
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={settings.noiseVolume}
            onChange={(e) => update((d) => ({ ...d, settings: { ...d.settings, noiseVolume: Number(e.target.value) } }))}
            className="flex-1 accent-[var(--k-accent)]"
            aria-label="Volume"
          />
        </label>
        <Button size="sm" onClick={preview}>
          {previewing ? 'Stop preview' : 'Preview'}
        </Button>
      </div>
    </Section>
  );
}

export function SnippetSettings() {
  const { snippets, settings, update } = useKanso();
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [hasClipboard, setHasClipboard] = useState(false);
  const [trigger, setTrigger] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  const check = () => {
    browser.permissions.contains({ origins: ALL_SITES }).then(setHasAccess);
    browser.permissions.contains({ permissions: ['clipboardRead'] }).then(setHasClipboard);
  };
  useEffect(check, []);

  const enable = async (on: boolean) => {
    if (on && !hasAccess) {
      const ok = await browser.permissions.request({ origins: ALL_SITES }).catch(() => false);
      check();
      if (!ok) return;
    }
    await update((d) => ({ ...d, settings: { ...d.settings, snippetsEnabled: on } }));
  };

  const allowClipboard = async () => {
    await browser.permissions.request({ permissions: ['clipboardRead'] }).catch(() => false);
    check();
  };

  const add = async () => {
    const t = trigger.trim();
    if (!validTrigger(t)) return setError('Triggers are 2–32 characters with no spaces, like /sig');
    if (snippets.some((s) => s.trigger === t)) return setError('That trigger is already used');
    if (!content.trim()) return setError('Add the text to expand to');
    setError('');
    await update((d) => ({ ...d, snippets: [...d.snippets, { id: newId(), trigger: t, content }] }));
    setTrigger('');
    setContent('');
  };

  const edit = (id: string, patch: { trigger?: string; content?: string }) =>
    update((d) => ({ ...d, snippets: d.snippets.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

  return (
    <Section
      id="snippets"
      title="Text snippets"
      description="Type a trigger in any text box and it expands into your template. Placeholders: {{date}}, {{time}} and {{clipboard}}."
    >
      <div className="flex items-center justify-between text-sm">
        <span>Expand snippets on all websites</span>
        <Toggle checked={settings.snippetsEnabled && !!hasAccess} onChange={enable} label="Enable snippets" />
      </div>
      <p className="mt-1 text-xs text-muted">
        Needs access to all sites so Kanso can watch for triggers as you type. Text you type is never stored or sent anywhere. Applies to pages opened after you turn it on.
      </p>
      {!hasClipboard && (
        <p className="mt-2 text-xs">
          <button type="button" className="text-accent hover:underline" onClick={allowClipboard}>
            Allow clipboard access
          </button>{' '}
          <span className="text-muted">so {'{{clipboard}}'} can insert what you copied.</span>
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-3">
        {snippets.map((s) => (
          <li key={s.id} className="flex gap-2">
            <input
              className={`${inputClass.replace('w-full', '')} w-28 shrink-0 font-mono`}
              defaultValue={s.trigger}
              onBlur={(e) => validTrigger(e.target.value.trim()) && edit(s.id, { trigger: e.target.value.trim() })}
              aria-label="Trigger"
            />
            <textarea
              className={`${inputClass.replace('w-full', '')} min-h-16 min-w-0 flex-1 resize-y`}
              defaultValue={s.content}
              onBlur={(e) => edit(s.id, { content: e.target.value })}
              aria-label={`Text for ${s.trigger}`}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => update((d) => ({ ...d, snippets: d.snippets.filter((x) => x.id !== s.id) }))}
              aria-label={`Delete ${s.trigger}`}
            >
              Delete
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2 border-t border-border pt-4">
        <input
          className={`${inputClass.replace('w-full', '')} w-28 shrink-0 font-mono`}
          placeholder="/email"
          value={trigger}
          onChange={(e) => setTrigger(e.target.value)}
          aria-label="New trigger"
        />
        <textarea
          className={`${inputClass.replace('w-full', '')} min-h-16 min-w-0 flex-1 resize-y`}
          placeholder="Text to insert"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          aria-label="New snippet text"
        />
        <Button variant="primary" onClick={add}>
          Add
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </Section>
  );
}

export function SyncSettings() {
  const { settings, update } = useKanso();
  return (
    <Section
      id="sync"
      title="Sync across browsers"
      description="Sync your theme, timer settings, blocked sites, schedules, pause list, time limits, feed settings and snippets through your browser account. Sessions, tasks and notes stay on this device; use export to move them."
    >
      <div className="flex items-center justify-between text-sm">
        <span>Sync settings and snippets</span>
        <Toggle
          checked={settings.syncEnabled}
          onChange={(v) => update((d) => ({ ...d, settings: { ...d.settings, syncEnabled: v } }))}
          label="Sync settings"
        />
      </div>
    </Section>
  );
}

export function AccountSettings() {
  return (
    <Section id="account" title="Account" description="Logging out locks Kanso. Your data stays on this device for when you sign back in.">
      <Account />
    </Section>
  );
}
