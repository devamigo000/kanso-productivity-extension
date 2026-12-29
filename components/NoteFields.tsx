/** The parts of a note form shared by new sticky notes and saved ones. */
import { useEffect, useRef, useState } from 'react';
import { checklistItem, tickItem, toggleChecklist } from '@/lib/checklist';
import { createColorPicker, onClickOutside, RAINBOW } from '@/lib/colorPicker';
import { hostOf } from '@/lib/domains';
import { isPicked, NOTE_COLOR_KEYS, NOTE_COLORS, noteColor, pickerStart, type NoteColor } from '@/lib/noteColors';
import { parsePlaces, sectionOf } from '@/lib/notes';
import type { Note } from '@/lib/types';
import { Icon } from './Icon';
import { moveWithArrows } from './Segmented';
import { Button, inputClass } from './ui';

export type Pin = NonNullable<Note['pin']>;
export type Where = Pick<Note, 'pin' | 'places'>;

interface WhereFieldProps {
  /** The page the note is about, if there is one. */
  url?: string;
  where: Where;
  onChange: (where: Where) => void;
  /**
   * The note is saved already: it can be taken off websites too, and addresses apply once the user confirms them.
   * In a new note they apply as they are typed, with no places while they aren't valid.
   */
  saved?: boolean;
}

/** Where a note shows. */
export function WhereField({ url, where, onChange, saved = false }: WhereFieldProps) {
  const [text, setText] = useState<string | null>(null);
  const places = text === null ? null : parsePlaces(text);
  const edit = (value: string) => {
    setText(value);
    if (!saved) onChange({ pin: 'places', places: parsePlaces(value) ?? [] });
  };
  const pick = (pin: string) => {
    if (pin === 'places') return edit(where.places?.join(', ') ?? (url ? sectionOf(url) : ''));
    setText(null);
    onChange({ pin: (pin || undefined) as Pin | undefined });
  };
  const savePlaces = () => {
    if (!places) return;
    onChange({ pin: 'places', places });
    setText(null);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <select className={saved ? 'max-w-full self-start rounded border border-field bg-surface px-1 py-0.5 text-xs' : inputClass} value={text !== null ? 'places' : (where.pin ?? '')} onChange={(e) => pick(e.target.value)} aria-label="Where to show it">
        {saved && <option value="">Not shown on websites</option>}
        {url && <option value="page">Show on this page</option>}
        {url && <option value="site">Show on all of {hostOf(url)}</option>}
        <option value="places">Show on sites or sections I choose</option>
        <option value="everywhere">Show on every website</option>
      </select>
      {text !== null ? (
        <>
          <input
            className={inputClass}
            value={text}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !saved) return;
              e.preventDefault();
              savePlaces();
            }}
            placeholder="github.com/acme/app, figma.com"
            aria-label="Sites or sections, separated by commas"
            aria-invalid={!!text.trim() && !places}
          />
          <p className="text-xs text-muted">
            {text.trim() && !places
              ? 'Use addresses like github.com/acme/app, separated by commas.'
              : 'Separate addresses with commas. Each one covers the pages below it.'}
          </p>
          {saved && (
            <Button size="sm" className="self-start" onClick={savePlaces} disabled={!places}>
              Use these
            </Button>
          )}
        </>
      ) : (
        where.pin === 'places' && (
          <p className="break-words text-xs text-muted">
            {where.places?.join(', ')}{' '}
            <button type="button" className="text-accent hover:underline" onClick={() => pick('places')}>
              Change
            </button>
          </p>
        )
      )}
    </div>
  );
}

/** The ready-made colors, and a button that opens a picker for any other. */
export function ColorField({ color, onChange }: { color?: NoteColor; onChange: (color: NoteColor) => void }) {
  const [picking, setPicking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  useEffect(() => (picking ? onClickOutside([picker.current!, opener.current!], () => setPicking(false)) : undefined), [picking]);
  const chosen = noteColor(color);
  const picked = isPicked(chosen);
  return (
    <div className={`flex flex-col gap-1.5 ${picking ? 'w-full' : ''}`}>
      <div className="flex gap-1">
        <div className="flex gap-1" role="radiogroup" aria-label="Note color" onKeyDown={moveWithArrows}>
          {NOTE_COLOR_KEYS.map((c, i) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={chosen === c}
              tabIndex={chosen === c || (picked && i === 0) ? 0 : -1}
              aria-label={c}
              title={c}
              onClick={() => {
                setPicking(false);
                onChange(c);
              }}
              className={`size-6 rounded-full border ${chosen === c ? 'ring-2 ring-accent' : ''}`}
              style={{ background: NOTE_COLORS[c].light[0], borderColor: NOTE_COLORS[c].light[1] }}
            />
          ))}
        </div>
        <button
          ref={opener}
          type="button"
          aria-label={picked ? `Your color ${chosen}. Change it` : 'Pick any color'}
          aria-expanded={picking}
          title={picked ? 'Change your color' : 'Pick any color'}
          onClick={() => setPicking(!picking)}
          className={`size-6 rounded-full border border-field ${picked ? 'ring-2 ring-accent' : ''}`}
          style={{ background: picked ? chosen : RAINBOW }}
        />
      </div>
      {picking && (
        <div ref={picker} className="w-64 max-w-full rounded-lg border border-border bg-surface text-fg">
          <ColorPicker start={pickerStart(chosen)} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

function ColorPicker({ start, onChange }: { start: `#${string}`; onChange: (color: NoteColor) => void }) {
  const place = useRef<HTMLDivElement>(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => {
    // Made once: it keeps its own place while the note is saved with each new color.
    const picker = createColorPicker({ start, onChange: (color) => latest.current(color) });
    place.current?.append(picker);
    picker.scrollIntoView({ block: 'nearest' });
    return () => picker.remove();
  }, []);
  return <div ref={place} />;
}

export function ChecklistButton({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  return (
    <Button size="sm" variant="ghost" onClick={() => onChange(toggleChecklist(text))} title="Turn each line into a box to tick">
      <Icon name="checklist" className="size-3.5" /> Checklist
    </Button>
  );
}

/** Lines of a note shown in a list. The larger view has the rest. */
const PREVIEW_LINES = 6;

/** A note's text, with boxes to tick for its checklist items. */
export function NoteText({ content, onChange, large = false }: { content: string; onChange: (content: string) => void; large?: boolean }) {
  const size = large ? 'text-base leading-relaxed' : 'text-sm';
  const lines = content.split('\n');
  if (!lines.some(checklistItem)) return <p className={`whitespace-pre-wrap break-words ${size} ${large ? '' : 'line-clamp-6'}`}>{content}</p>;
  const shown = large ? lines : lines.slice(0, PREVIEW_LINES);
  return (
    <div className={size}>
      {shown.map((line, i) => {
        const item = checklistItem(line);
        return item ? (
          <label key={i} className="flex items-start gap-1.5">
            <input
              type="checkbox"
              checked={item.done}
              onChange={(e) => onChange(tickItem(content, i, item.text, e.target.checked))}
              className="mt-1 accent-[var(--k-accent)]"
            />
            <span className={`min-w-0 break-words ${item.done ? 'text-muted line-through' : ''}`}>{item.text}</span>
          </label>
        ) : (
          <p key={i} className="min-h-3 whitespace-pre-wrap break-words">
            {line}
          </p>
        );
      })}
      {shown.length < lines.length && <p className="text-xs text-muted">{lines.length - shown.length} more</p>}
    </div>
  );
}
