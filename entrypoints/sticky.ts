/**
 * Shows the user's sticky notes on the pages they belong to, as cards in the corner or where the user moved them. The
 * background worker injects it only on pages that have notes and whose site the user gave access to. Plain DOM keeps it
 * small. The cards sit in a closed shadow root, so the page can't read the notes, and their text is never treated as HTML.
 */
import { ICONS, type IconName } from '@/lib/icons';
import { checklistItem, checklistProgress, toggleChecklist } from '@/lib/checklist';
import { NOTES_CHANGED, send, type Message, type NotesHere } from '@/lib/messages';
import { guardTyping } from '@/lib/shadowInput';
import { offersTime, videoKey, youtubeId, type TakenTime, type TimeLink } from '@/lib/noteVideos';
import { createColorPicker, onClickOutside, RAINBOW } from '@/lib/colorPicker';
import { isPicked, NOTE_COLOR_KEYS, NOTE_COLORS, noteColor, noteLook, pickerStart, type NoteColor } from '@/lib/noteColors';
import { addVideoLine, formatVideoTime, pageVideo, parseVideoTime, VIDEO_TICK_MS, VIDEO_TIME } from '@/lib/video';

const HOST_ID = 'kanso-sticky-host';
/** The note being written, before it is saved. */
const NEW = 'new';

const CSS = `
:host { all: initial; }
.root {
  --fg: #1c1917; --muted: #57534e; --accent: #0f766e;
  font: 14px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: var(--fg);
}
.root[data-dark] { --fg: #fafaf9; --muted: #d6d3d1; --accent: #5eead4; }
.stack {
  position: fixed; top: 16px; right: 16px; z-index: 2147483646; width: 280px; max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px); overflow-y: auto; display: flex; flex-direction: column; gap: 8px; align-items: flex-end;
}
.stack:empty { display: none; }
.card { box-sizing: border-box; color: var(--fg); background: var(--bg); border: 1px solid var(--border); border-radius: 8px; box-shadow: 0 4px 14px rgb(0 0 0 / .18); }
.moved { position: fixed; z-index: 2147483646; width: 280px; max-width: calc(100vw - 32px); }
.note { width: 100%; padding: 8px 12px 10px; }
.note.moved { width: 280px; }
.shade { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgb(0 0 0 / .5); }
.shade .note { width: 640px; max-width: 100%; padding: 16px 20px 20px; font-size: 17px; line-height: 1.6; }
.shade .bar { cursor: default; font-size: 12px; }
.shade .body { max-height: 65vh; }
.shade .quote { max-height: 45vh; }
.open { cursor: pointer; }
.bar { display: flex; align-items: center; gap: 2px; font-size: 11px; color: var(--muted); cursor: grab; touch-action: none; user-select: none; }
.bar span { flex: 1; white-space: nowrap; }
.time { white-space: nowrap; font-variant-numeric: tabular-nums; }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: 1px; margin-top: 4px; }
button { font: inherit; font-size: 12px; color: var(--muted); background: none; border: 0; border-radius: 4px; min-width: 24px; min-height: 24px; padding: 2px 4px; cursor: pointer; }
.icon { pointer-events: none; width: 14px; height: 14px; vertical-align: -2px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.icon.filled { fill: currentColor; }
button:hover { color: var(--fg); }
button:focus-visible, textarea:focus-visible, input:focus-visible, [role=slider]:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.grip { padding: 2px 4px 2px 0; cursor: grab; }
.pill { width: auto; max-width: 100%; padding: 5px 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg); }
.pill.moved { width: auto; max-width: 280px; }
.body { margin: 4px -3px 0; padding: 0 3px; max-height: 40vh; overflow-y: auto; }
.text { margin: 0; min-height: .6em; white-space: pre-wrap; overflow-wrap: anywhere; }
.quote { margin-top: 4px; font-style: italic; border-left: 2px solid var(--accent); padding-left: 8px; max-height: 20vh; overflow-y: auto; }
.item { display: flex; align-items: flex-start; gap: 6px; overflow-wrap: anywhere; }
.item input { margin: 3px 0 0; accent-color: var(--accent); }
.item span { min-width: 0; }
.done { color: var(--muted); text-decoration: line-through; }
.link .icon { width: 11px; height: 11px; margin-left: 2px; vertical-align: -1px; }
.link { padding: 0 2px; font-size: inherit; color: var(--accent); text-decoration: underline; }
.swatch { width: 18px; height: 18px; min-width: 0; min-height: 0; margin: 3px 2.5px; padding: 0; border: 1px solid; border-radius: 50%; }
.any { border-color: var(--muted); }
.swatch[aria-pressed=true], .any.chosen { outline: 2px solid var(--accent); outline-offset: 1px; }
.gap { flex: 1; }
textarea { box-sizing: border-box; width: 100%; min-height: 90px; margin-top: 4px; font: inherit; color: var(--fg); background: transparent; border: 1px solid var(--border); border-radius: 4px; padding: 6px; resize: vertical; }
@media print { .root { display: none; } }
`;

interface Card {
  /** False once Kanso was updated or reloaded, which leaves this copy of the script cut off. */
  alive: () => boolean;
  refresh: () => Promise<void>;
}

export default defineUnlistedScript(() => {
  const w = window as unknown as { __kansoSticky?: Card };
  if (w.__kansoSticky?.alive()) {
    void w.__kansoSticky.refresh();
    return;
  }
  document.getElementById(HOST_ID)?.remove();

  const host = document.createElement('div');
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = CSS;
  const root = document.createElement('div');
  root.className = 'root';
  root.setAttribute('role', 'complementary');
  root.setAttribute('aria-label', 'Kanso sticky notes');
  shadow.append(style, root);
  // Typing in a note must not reach the page or set off its shortcuts.
  guardTyping(host, shadow);

  type HereNote = NotesHere['notes'][number];
  /** The note being edited, or NEW. The cards aren't redrawn until the user is done with it. */
  let editing: string | null = null;
  /** The note in the larger view. */
  let large: string | null = null;
  let dragging = false;
  let dark = false;
  let shown: HereNote[] = [];

  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  };
  const button = (text: string, label: string, onClick: () => void, className = '') => {
    const el = element('button', className, text);
    el.type = 'button';
    el.setAttribute('aria-label', label);
    el.title = label;
    el.addEventListener('click', onClick);
    return el;
  };
  const icon = (name: IconName) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', `icon${name === 'play' ? ' filled' : ''}`);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  };
  const act = async (message: Message) => {
    await send(message).catch(() => {});
    await refresh();
  };

  const paint = (card: HTMLElement, color: NoteColor) => {
    const { bg, border, text } = noteLook(color, dark);
    card.style.setProperty('--bg', bg);
    card.style.setProperty('--border', border);
    // Without its own text colors, a card uses those of the theme.
    for (const name of ['fg', 'muted', 'accent'] as const) {
      if (text) card.style.setProperty(`--${name}`, text[name]);
      else card.style.removeProperty(`--${name}`);
    }
  };
  /** Put a card where the user moved it. The window may be another size now, so it always stays in view. */
  const place = (card: HTMLElement, { x, y }: { x: number; y: number }) => {
    card.classList.add('moved');
    card.style.left = `max(0px, calc((100vw - 280px) * ${x}))`;
    card.style.top = `max(0px, min(calc(100vh * ${y}), calc(100vh - 40px)))`;
  };
  /** Bring all of a card that grew into the window. */
  const keepInView = (card: HTMLElement) => {
    if (!card.classList.contains('moved')) return card.scrollIntoView({ block: 'nearest' });
    const { top, bottom } = card.getBoundingClientRect();
    if (bottom > innerHeight) card.style.top = `${Math.max(0, top - (bottom - innerHeight) - 8)}px`;
  };
  const fraction = (value: number, size: number) => (size > 0 ? Math.min(1, Math.max(0, value / size)) : 0);
  const positionOf = (left: number, top: number) => ({ x: fraction(left, innerWidth - 280), y: fraction(top, innerHeight) });

  /** Move a card by dragging its bar, or with the arrow keys on its grip. */
  const movable = (card: HTMLElement, bar: HTMLElement, id: string) => {
    const grip = button('', 'Move note: drag it, or use the arrow keys. Double-click or press Home to put it back in the corner.', () => {}, 'grip');
    grip.append(icon('grip'));
    grip.dataset.key = `grip ${id}`;
    const reset = () => void act({ type: 'move-note', id, position: null });
    bar.prepend(grip);
    bar.addEventListener('dblclick', (e) => {
      if (e.target === bar || e.target === grip || (e.target as Element).tagName === 'SPAN') reset();
    });
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || ((e.target as Element).tagName === 'BUTTON' && e.target !== grip)) return;
      const box = card.getBoundingClientRect();
      const from = { x: e.clientX, y: e.clientY };
      let position: { x: number; y: number } | null = null;
      bar.setPointerCapture(e.pointerId);
      const move = (m: PointerEvent) => {
        const [dx, dy] = [m.clientX - from.x, m.clientY - from.y];
        // A click isn't a move.
        if (!position && Math.hypot(dx, dy) < 4) return;
        dragging = true;
        position = positionOf(box.left + dx, box.top + dy);
        place(card, position);
      };
      const end = () => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', end);
        bar.removeEventListener('pointercancel', end);
        dragging = false;
        if (position) void act({ type: 'move-note', id, position });
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', end);
      bar.addEventListener('pointercancel', end);
    });
    grip.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!step && e.key !== 'Home') return;
      e.preventDefault();
      if (!step) return reset();
      const box = card.getBoundingClientRect();
      const position = positionOf(box.left + step[0]! * 24, box.top + step[1]! * 24);
      place(card, position);
      void act({ type: 'move-note', id, position });
    });
  };

  /** A time is waiting for an advert to end before the video can move. */
  let waiting: ReturnType<typeof setTimeout> | undefined;

  /** Move the page's video, or open the one the time belongs to. Never moves another video. */
  const goTo = (n: HereNote, index: number, seconds: number, link: TimeLink, el: HTMLElement) => {
    clearTimeout(waiting);
    const key = videoKey(link.url);
    const current = pageVideo();
    if (!current || videoKey(current.url) !== key) {
      // Two videos would talk over each other.
      for (const v of document.querySelectorAll('video')) v.pause();
      return void send({ type: 'open-video', id: n.id, index }).catch(() => {});
    }
    if (!current.ad) return void pageVideo(seconds);
    const label = el.textContent;
    el.textContent = `${label} after the ad`;
    const retry = () => {
      const now = pageVideo();
      if (now?.ad && videoKey(now.url) === key) return void (waiting = setTimeout(retry, VIDEO_TICK_MS));
      el.textContent = label;
      if (now && videoKey(now.url) === key) pageVideo(seconds);
    };
    retry();
  };

  /** Add text to an element, with its times as links to their video. `first`: how many times the note has before it. */
  const addText = (el: HTMLElement, text: string, n: HereNote, first: number) => {
    const current = pageVideo();
    let end = 0;
    [...text.matchAll(VIDEO_TIME)].forEach((match, i) => {
      const [time, link] = [match[0], n.times[first + i]];
      if (!link) return;
      const seconds = parseVideoTime(time);
      const here = !!current && videoKey(current.url) === videoKey(link.url);
      // A typed time may be something else, such as the time of a meeting.
      if (link.typed && (here ? !current.ad && current.duration !== null && seconds > current.duration : !youtubeId(link.url))) return;
      const label = here ? `Go to ${time} in this video` : `Open ${link.title ? `"${link.title}"` : 'its video'} at ${time}`;
      const jump = button(time, label, () => goTo(n, first + i, seconds, link, jump), 'link');
      if (!here) jump.append(icon('open'));
      el.append(text.slice(end, match.index), jump);
      end = match.index + time.length;
    });
    el.append(text.slice(end));
    return el;
  };

  const drawBody = (n: HereNote) => {
    const body = element('div', 'body');
    let times = 0;
    n.content.split('\n').forEach((line, i) => {
      const item = checklistItem(line);
      const first = times;
      times += [...line.matchAll(VIDEO_TIME)].length;
      if (!item) return body.append(addText(element('p', 'text'), line, n, first));
      const label = element('label', 'item');
      const box = element('input', '');
      box.type = 'checkbox';
      box.checked = item.done;
      box.dataset.key = `item ${n.id} ${i}`;
      box.addEventListener('change', () => void act({ type: 'tick-note', id: n.id, line: i, text: item.text, done: box.checked }));
      label.append(box, addText(element('span', item.done ? 'done' : ''), item.text, n, first));
      body.append(label);
    });
    return body;
  };

  /** Scroll to a highlight and select it. The browser searches the page, so Kanso never reads it. */
  const findOnPage = (text: string) => {
    const find = (window as unknown as { find: (text: string, matchCase: boolean, backwards: boolean, wrap: boolean) => boolean }).find;
    // The note holds the same text, so it must be out of the way.
    host.style.display = 'none';
    getSelection()?.removeAllRanges();
    // Text over several paragraphs can't be found as one piece, so its first line has to do.
    const found = [text.trim(), text.trim().split('\n')[0]!.trim().slice(0, 80)].some((t) => find.call(window, t, false, false, true));
    host.style.display = '';
    if (found) getSelection()?.anchorNode?.parentElement?.scrollIntoView({ block: 'center' });
    return found;
  };

  const drawEditor = (n: HereNote, note: HTMLElement, bar: HTMLElement) => {
    let color = noteColor(n.color);
    const startedAt = location.href;
    const taken: TakenTime[] = [];
    const area = element('textarea', '');
    area.value = n.content;
    area.placeholder = 'Ctrl+Enter to save';
    area.setAttribute('aria-label', 'Note text');
    const stop = () => {
      closePicker();
      editing = null;
      void refresh();
    };
    const save = () => {
      const content = area.value.trim();
      closePicker();
      editing = null;
      // In a note with no video yet, times the user typed are about the one they are watching.
      const known = taken.length || n.times.some(Boolean) || (n.id === NEW && youtubeId(startedAt));
      const video = pageVideo();
      if (!known && video && !video.ad && youtubeId(video.url)) {
        for (const [time] of content.matchAll(VIDEO_TIME)) {
          if (!n.content.includes(time) && (video.duration === null || parseVideoTime(time) <= video.duration)) taken.push({ time, url: video.url, title: video.title });
        }
      }
      if (n.id === NEW) void (content ? act({ type: 'add-note-here', content, color, taken, url: startedAt }) : refresh());
      else if (content || n.highlightText) void act({ type: 'edit-note', id: n.id, content, color, taken });
      else void refresh();
    };
    area.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') stop();
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
    });
    const tools = element('div', 'tools');
    const swatches = NOTE_COLOR_KEYS.map((key) => {
      const swatch = button('', `Make the note ${key}`, () => {
        closePicker();
        choose(key);
      }, 'swatch');
      swatch.style.background = NOTE_COLORS[key].light[0];
      swatch.style.borderColor = NOTE_COLORS[key].light[1];
      return swatch;
    });
    let picker: HTMLElement | null = null;
    let stopWaiting = () => {};
    const closePicker = () => {
      stopWaiting();
      picker?.remove();
      picker = null;
      any.setAttribute('aria-expanded', 'false');
    };
    const any = button('', 'Pick any color', () => {
      if (picker) return closePicker();
      picker = createColorPicker({ start: pickerStart(color), onInput: choose });
      any.setAttribute('aria-expanded', 'true');
      note.append(picker);
      stopWaiting = onClickOutside([picker, any], closePicker, shadow);
      keepInView(note);
    }, 'swatch any');
    any.setAttribute('aria-expanded', 'false');
    const choose = (next: NoteColor) => {
      color = next;
      paint(note, next);
      NOTE_COLOR_KEYS.forEach((key, i) => swatches[i]!.setAttribute('aria-pressed', String(key === next)));
      any.classList.toggle('chosen', isPicked(next));
      any.style.background = isPicked(next) ? next : RAINBOW;
    };
    choose(color);
    tools.append(...swatches, any, element('span', 'gap'));
    const addTime = button('', "Add a line with the video's time", () => {
      const video = pageVideo();
      if (!offersTime(video) || video.ad) return;
      taken.push({ time: formatVideoTime(video.seconds), url: video.url, title: video.title });
      area.value = addVideoLine(area.value, video.seconds);
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
      area.scrollTop = area.scrollHeight;
    }, 'time');
    const showTime = () => {
      const video = pageVideo();
      const offered = offersTime(video);
      addTime.hidden = !offered;
      addTime.disabled = offered && video.ad;
      if (offered) addTime.replaceChildren(icon('play'), video.ad ? ' Ad playing' : ` Add ${formatVideoTime(video.seconds)}`);
    };
    showTime();
    tools.append(addTime);
    // Runs until the editor is gone. It goes on the page right after this.
    const timer = setInterval(() => (area.isConnected ? showTime() : clearInterval(timer)), VIDEO_TICK_MS);
    const list = button('', 'Turn each line into a box to tick', () => {
      area.value = toggleChecklist(area.value);
      area.focus();
    });
    list.append(icon('checklist'), ' List');
    tools.append(list);
    bar.append(button('Cancel', 'Cancel editing', stop), button('Save', 'Save note', save));
    note.append(area, tools);
    // After it is on the page.
    queueMicrotask(() => {
      keepInView(note);
      area.focus();
    });
  };

  const enlarge = (id: string | null) => {
    const from = large;
    large = id;
    draw();
    const key = id ? 'close' : `open ${from}`;
    [...root.querySelectorAll<HTMLElement>('[data-key]')].find((el) => el.dataset.key === key)?.focus();
  };

  const drawNote = (n: HereNote): HTMLElement => {
    const progress = checklistProgress(n.content);
    const count = progress ? `${progress.done}/${progress.total}` : '';
    if (n.minimized && editing !== n.id && large !== n.id) {
      const lines = n.content.split('\n').map((l) => checklistItem(l) ?? { text: l.trim(), done: false });
      const first = lines.find((l) => l.text && !l.done)?.text ?? lines[0]!.text;
      const text = [count, first || n.highlightText].filter(Boolean).join(' · ');
      return button(text, `Open sticky note: ${text}`, () => act({ type: 'minimize-note', id: n.id, minimized: false }), 'card pill');
    }
    const note = element('div', 'card note');
    const bar = element('div', 'bar');
    bar.append(element('span', '', count ? `Kanso note · ${count}` : 'Kanso note'));
    note.append(bar);
    if (n.highlightText) {
      note.append(element('p', 'text quote', n.highlightText));
      const find = button('Find on page', 'Find the highlight on this page', () => {
        if (!findOnPage(n.highlightText!)) find.textContent = 'Not on this page';
      }, 'link');
      note.append(find);
    }
    if (editing === n.id) {
      drawEditor(n, note, bar);
      return note;
    }
    if (large === n.id) {
      if (n.content) note.append(drawBody(n));
      const close = button('Close', 'Close the larger view', () => enlarge(null));
      close.dataset.key = 'close';
      bar.append(close);
      return note;
    }
    movable(note, bar, n.id);
    if (n.content) note.append(drawBody(n));
    for (const text of note.querySelectorAll<HTMLElement>('.body, .quote')) {
      text.classList.add('open');
      text.title = 'Click to open';
      text.addEventListener('click', (e) => {
        // Boxes and video times in the text do their own thing, and so does selecting it.
        if (!(e.target as Element).closest('button, label') && !getSelection()?.toString()) enlarge(n.id);
      });
    }
    const remove = button('', 'Delete note', () => {
      if (!remove.textContent) {
        remove.textContent = 'Delete?';
        remove.setAttribute('aria-label', 'Confirm deleting the note');
      } else void act({ type: 'delete-note', id: n.id });
    });
    remove.append(icon('close'));
    remove.addEventListener('blur', () => {
      remove.replaceChildren(icon('close'));
      remove.setAttribute('aria-label', 'Delete note');
    });
    const open = button('Open', 'Open in a larger view', () => enlarge(n.id));
    open.dataset.key = `open ${n.id}`;
    const edit = (id: string) => () => {
      editing = id;
      draw();
    };
    bar.append(
      button('+', 'Add another note to this page', edit(NEW)),
      open,
      button('Edit', 'Edit note', edit(n.id)),
      button('–', 'Minimize note', () => act({ type: 'minimize-note', id: n.id, minimized: true })),
      remove,
    );
    return note;
  };

  const draw = () => {
    const focused = (shadow.activeElement as HTMLElement | null)?.dataset.key;
    const stack = element('div', 'stack');
    const moved: HTMLElement[] = [];
    for (const n of editing === NEW ? [...shown, { id: NEW, content: '', times: [] }] : shown) {
      const card = drawNote(n);
      paint(card, noteColor(n.color));
      if (n.id === large && editing !== n.id) {
        const shade = element('div', 'shade');
        shade.addEventListener('click', (e) => e.target === shade && enlarge(null));
        shade.addEventListener('keydown', (e) => e.key === 'Escape' && enlarge(null));
        shade.setAttribute('role', 'dialog');
        shade.setAttribute('aria-modal', 'true');
        shade.setAttribute('aria-label', 'Sticky note');
        shade.append(card);
        moved.push(shade);
      } else if (n.position) {
        place(card, n.position);
        moved.push(card);
      } else stack.append(card);
    }
    root.toggleAttribute('data-dark', dark);
    root.replaceChildren(stack, ...moved);
    // Drawing again must not take the keyboard away from a box or grip in use.
    if (focused) [...root.querySelectorAll<HTMLElement>('[data-key]')].find((el) => el.dataset.key === focused)?.focus();
  };

  /** null when this script was cut off from Kanso. */
  const askNotes = async () => {
    const result = (await browser.runtime.sendMessage({ type: 'notes-here' } satisfies Message).catch(() => null)) as NotesHere | null;
    return result?.notes ? result : null;
  };

  const refresh = async () => {
    if (editing || dragging) return;
    const result = await askNotes();
    if (editing || dragging) return;
    shown = result?.notes ?? [];
    dark = result?.theme === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : result?.theme !== 'light';
    draw();
    if (!shown.length) host.remove();
    // Adding it again would take the keyboard away from it.
    else if (!host.isConnected) document.documentElement.append(host);
  };

  /** The page moved on, or the notes changed. Writing goes on, such as when the next video starts, unless its note is gone. */
  const changed = async () => {
    const id = editing;
    if (id) {
      const here = await askNotes();
      if (editing === id && !(id === NEW ? here && !here.hidden : here?.notes.some((n) => n.id === id))) editing = null;
    }
    await refresh();
  };

  browser.runtime.onMessage.addListener((msg: { type?: string }) => {
    if (msg?.type !== NOTES_CHANGED) return;
    void changed();
  });
  // Times say whether they are in the video on the page, so a new video changes them.
  document.addEventListener('loadedmetadata', () => void (shown.length && refresh()), true);
  w.__kansoSticky = { alive: () => !!browser.runtime?.id, refresh };
  void refresh();
});
