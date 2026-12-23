/**
 * Shows the user's sticky notes on the page they belong to, as a card in the corner. The background worker injects it
 * only on pages that have notes and whose site the user gave access to. Plain DOM keeps it small. The card sits in a
 * closed shadow root, so the page can't read the notes, and their text is never treated as HTML.
 */
import { NOTES_CHANGED, send, type Message, type NotesHere } from '@/lib/messages';

const HOST_ID = 'kanso-sticky-host';

const CSS = `
:host { all: initial; }
.stack {
  --bg: #fefce8; --fg: #1c1917; --muted: #57534e; --border: #e7d78f; --accent: #0f766e;
  position: fixed; top: 16px; right: 16px; z-index: 2147483646; width: 280px; max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px); overflow-y: auto; display: flex; flex-direction: column; gap: 8px; align-items: flex-end;
  font: 14px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: var(--fg);
}
.stack[data-dark] { --bg: #292524; --fg: #fafaf9; --muted: #d6d3d1; --border: #57534e; --accent: #5eead4; }
.note, .pill { box-sizing: border-box; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; box-shadow: 0 4px 14px rgb(0 0 0 / .18); }
.note { width: 100%; padding: 8px 12px 10px; }
.bar { display: flex; align-items: center; gap: 2px; font-size: 11px; color: var(--muted); }
.bar span { flex: 1; }
button { font: inherit; font-size: 12px; color: var(--muted); background: none; border: 0; border-radius: 4px; padding: 2px 6px; cursor: pointer; }
button:hover { color: var(--fg); }
button:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.pill { max-width: 100%; padding: 5px 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg); }
.text { margin: 4px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 40vh; overflow-y: auto; }
.quote { font-style: italic; border-left: 2px solid var(--accent); padding-left: 8px; }
textarea { box-sizing: border-box; width: 100%; min-height: 90px; margin-top: 4px; font: inherit; color: var(--fg); background: transparent; border: 1px solid var(--border); border-radius: 4px; padding: 6px; resize: vertical; }
@media print { .stack { display: none; } }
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
  const stack = document.createElement('div');
  stack.className = 'stack';
  stack.setAttribute('role', 'complementary');
  stack.setAttribute('aria-label', 'Kanso sticky notes');
  shadow.append(style, stack);
  // Typing in a note must not set off the page's shortcuts.
  for (const type of ['keydown', 'keyup', 'keypress'] as const) stack.addEventListener(type, (e) => e.stopPropagation());

  /** The note being edited. The card isn't redrawn until the user is done with it. */
  let editing: string | null = null;
  let shown: NotesHere['notes'] = [];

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
  const act = async (message: Message) => {
    await send(message).catch(() => {});
    await refresh();
  };

  const draw = () => {
    stack.replaceChildren(
      ...shown.map((n) => {
        if (n.minimized && editing !== n.id) {
          const text = n.content || n.highlightText || '';
          return button(text, 'Open sticky note', () => act({ type: 'minimize-note', id: n.id, minimized: false }), 'pill');
        }
        const note = element('div', 'note');
        const bar = element('div', 'bar');
        bar.append(element('span', '', 'Kanso note'));
        note.append(bar);
        if (n.highlightText) note.append(element('p', 'text quote', n.highlightText));

        if (editing === n.id) {
          const area = element('textarea', '');
          area.value = n.content;
          area.setAttribute('aria-label', 'Note text');
          const stop = () => {
            editing = null;
            void refresh();
          };
          const save = () => {
            const content = area.value.trim();
            editing = null;
            if (content || n.highlightText) void act({ type: 'edit-note', id: n.id, content });
            else void refresh();
          };
          area.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') stop();
            else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
          });
          bar.append(button('Cancel', 'Cancel editing', stop), button('Save', 'Save note', save));
          note.append(area);
          // After it is on the page.
          queueMicrotask(() => area.focus());
          return note;
        }

        if (n.content) note.append(element('p', 'text', n.content));
        const remove = button('✕', 'Delete note', () => {
          if (remove.textContent === '✕') {
            remove.textContent = 'Delete?';
            remove.setAttribute('aria-label', 'Confirm deleting the note');
          } else void act({ type: 'delete-note', id: n.id });
        });
        remove.addEventListener('blur', () => (remove.textContent = '✕'));
        bar.append(
          button('Edit', 'Edit note', () => {
            editing = n.id;
            draw();
          }),
          button('–', 'Minimize note', () => act({ type: 'minimize-note', id: n.id, minimized: true })),
          remove,
        );
        return note;
      }),
    );
  };

  const refresh = async () => {
    if (editing) return;
    const result = (await browser.runtime.sendMessage({ type: 'notes-here' } satisfies Message).catch(() => null)) as NotesHere | null;
    if (editing) return;
    // An error answer, as when signed out, has no notes.
    shown = result?.notes ?? [];
    const dark = result?.theme === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : result?.theme !== 'light';
    stack.toggleAttribute('data-dark', dark);
    draw();
    if (shown.length) document.documentElement.append(host);
    else host.remove();
  };

  browser.runtime.onMessage.addListener((msg: { type?: string }) => {
    if (msg?.type !== NOTES_CHANGED) return;
    // The page moved on, or the note is gone: an edit has nowhere to go.
    editing = null;
    void refresh();
  });
  w.__kansoSticky = { alive: () => !!browser.runtime?.id, refresh };
  void refresh();
});
