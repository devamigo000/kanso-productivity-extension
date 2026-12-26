/** Settings for focus sounds: the choice, the user's own links and files, and places to find more. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SoundPicker } from '@/components/SoundPicker';
import { Button, inputClass, Section } from '@/components/ui';
import { hostOf } from '@/lib/domains';
import { inPopup, openFileWindow } from '@/lib/files';
import { newId } from '@/lib/id';
import { SoundPlayer } from '@/lib/soundPlayer';
import { chosenSound, deleteSoundFile, saveSoundFile, soundFileIds, soundUrl } from '@/lib/sounds';
import { useKanso } from '@/lib/store';
import type { KansoData, Sound } from '@/lib/types';

const MAX_MB = 300;

const MORE = [
  { name: 'YouTube', url: 'https://www.youtube.com/results?search_query=focus+music+no+talking', how: 'Copy the address of a video, playlist or live stream and add it as a link.' },
  { name: 'myNoise', url: 'https://mynoise.net', how: 'Mix your own rain, café or forest sound, then add the address of its page.' },
  { name: 'Pixabay', url: 'https://pixabay.com/sound-effects/', how: 'Free recordings to download. Add the file here and it plays without the internet.' },
];

/** Add sounds and choose the newest. */
const addSounds = (added: Sound[]) => (d: KansoData): KansoData => ({
  ...d,
  sounds: [...d.sounds, ...added],
  settings: { ...d.settings, ambientNoise: added.at(-1)!.id },
});

export function SoundSettings() {
  const { settings, sounds, update } = useKanso();
  const player = useRef<SoundPlayer | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [link, setLink] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [onDevice, setOnDevice] = useState<string[] | null>(null);
  const sound = chosenSound({ settings, sounds });
  const soundKey = JSON.stringify(sound);

  useEffect(() => void soundFileIds().then(setOnDevice, () => setOnDevice(null)), [sounds]);
  useEffect(() => () => player.current?.stop(), []);
  useEffect(() => {
    if (!previewing) return player.current?.stop();
    if (!sound || sound.kind === 'page') return setPreviewing(false);
    player.current ??= new SoundPlayer();
    player.current.play(sound, settings.noiseVolume).catch((e: unknown) => {
      // Changing the sound interrupts the one that was loading.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setPreviewing(false);
      setError("This sound can't be played. The file may be missing, or in a format your browser doesn't know.");
    });
  }, [soundKey, settings.noiseVolume, previewing]);

  const addLink = (e: FormEvent) => {
    e.preventDefault();
    const url = soundUrl(link);
    if (!url) return setError('Enter a web address, such as https://www.youtube.com/watch?v=…');
    setError('');
    setLink('');
    setName('');
    void update(addSounds([{ id: newId(), name: name.trim() || `Sound from ${hostOf(url)}`, url }]));
  };

  const remove = async (s: Sound) => {
    await update((d) => ({
      ...d,
      sounds: d.sounds.filter((x) => x.id !== s.id),
      settings: d.settings.ambientNoise === s.id ? { ...d.settings, ambientNoise: 'off' } : d.settings,
    }));
    if (!s.url) await deleteSoundFile(s.id);
  };

  return (
    <Section id="noise" title="Focus sounds" description="Plays while a focus session runs, and stops for breaks. Pick a suggestion, or add any sound you like.">
      <div className="flex flex-wrap items-center gap-3">
        <SoundPicker className="max-w-full" />
        {sound && sound.kind !== 'page' && (
          <>
            <label className="flex flex-1 items-center gap-2 text-sm text-muted">
              Volume
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={settings.noiseVolume}
                onChange={(e) => {
                  const noiseVolume = Number(e.target.value);
                  void update((d) => ({ ...d, settings: { ...d.settings, noiseVolume } }));
                }}
                className="flex-1 accent-[var(--k-accent)]"
                aria-label="Volume"
              />
            </label>
            <Button
              size="sm"
              onClick={() => {
                setError('');
                setPreviewing(!previewing);
              }}
            >
              {previewing ? 'Stop preview' : 'Preview'}
            </Button>
          </>
        )}
        {sound?.kind === 'page' && (
          <Button size="sm" onClick={() => browser.tabs.create({ url: sound.url })}>
            Open to listen
          </Button>
        )}
      </div>
      {sound?.kind === 'page' && (
        <p className="mt-2 text-xs text-muted">
          This opens in a small window when a session starts and closes when it ends. Set the volume there. If it doesn't start by itself, press play once. It opens even if you
          block {hostOf(sound.url)}, but only in that window.
        </p>
      )}

      <h3 className="mb-2 mt-5 text-sm font-medium">Add your own</h3>
      <form onSubmit={addLink} className="flex flex-wrap gap-2">
        <input
          className={`${inputClass} min-w-52 flex-[2]`}
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Link to a video, playlist, radio or audio file"
          aria-label="Link to a sound"
        />
        <input className={`${inputClass} min-w-32 flex-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Name of the sound" maxLength={80} />
        <Button type="submit" disabled={!link.trim()}>
          Add link
        </Button>
      </form>
      <SoundFiles />
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {sounds.length > 0 && (
        <ul className="mt-3 divide-y divide-border">
          {sounds.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-1.5 text-sm">
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              <span className="shrink-0 text-xs text-muted">{s.url ? hostOf(s.url) : onDevice && !onDevice.includes(s.id) ? 'File not on this device' : 'Audio file'}</span>
              <Button size="sm" variant="ghost" onClick={() => remove(s)} aria-label={`Remove ${s.name}`}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-1 mt-5 text-sm font-medium">Find more sounds</h3>
      <ul className="flex flex-col gap-1 text-sm text-muted">
        {MORE.map((m) => (
          <li key={m.name}>
            <a href={m.url} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
              {m.name}
            </a>
            : {m.how}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Adds audio files from the user's device. */
export function SoundFiles() {
  const update = useKanso((s) => s.update);
  const [error, setError] = useState('');
  const [added, setAdded] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const addFiles = async (list: File[]) => {
    setError('');
    setAdded('');
    const saved: Sound[] = [];
    for (const file of list) {
      if (!/^(audio|video)\//.test(file.type)) setError(`${file.name} isn't an audio file.`);
      else if (file.size > MAX_MB * 1024 * 1024) setError(`${file.name} is larger than ${MAX_MB} MB.`);
      else {
        const id = newId();
        try {
          await saveSoundFile(id, file);
          saved.push({ id, name: file.name.replace(/\.[^.]+$/, '') });
        } catch {
          setError(`${file.name} couldn't be saved. Your disk may be full.`);
        }
      }
    }
    if (!saved.length) return;
    await update(addSounds(saved));
    setAdded(`Added ${saved.map((s) => s.name).join(', ')}.`);
  };

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button onClick={() => (inPopup() ? openFileWindow('sounds') : picker.current?.click())}>Add audio files</Button>
        <span className="text-xs text-muted">Files stay on this device and play without the internet.</span>
        <input
          ref={picker}
          type="file"
          accept="audio/*"
          multiple
          hidden
          aria-label="Audio files"
          onChange={(e) => {
            void addFiles([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </div>
      <p role="status" className="mt-2 text-xs text-muted empty:hidden">
        {added}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </>
  );
}
