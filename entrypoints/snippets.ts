/**
 * Text snippet expander. Registered at runtime on all sites once the user turns snippets on.
 * Type a trigger like /sig in any text field and it expands in place.
 */
import { SETTINGS_CHANGED, type Message, type SnippetsHere } from '@/lib/messages';
import { fillPlaceholders, matchTrigger, needsClipboard } from '@/lib/snippets';
import type { Snippet } from '@/lib/types';

export default defineUnlistedScript(() => {
  const w = window as unknown as { __kansoSnippets?: boolean };
  if (w.__kansoSnippets) return;
  w.__kansoSnippets = true;

  let snippets: Snippet[] = [];
  // Asks for the snippets alone: this runs inside other people's pages, which must never get near the rest of the data.
  const load = async () => {
    const here = (await browser.runtime.sendMessage({ type: 'snippets-here' } satisfies Message).catch(() => null)) as SnippetsHere | null;
    // An error answer, as when signed out, has none.
    snippets = here?.snippets ?? [];
  };
  void load();
  browser.runtime.onMessage.addListener((msg: { type?: string }) => {
    if (msg?.type === SETTINGS_CHANGED) void load();
  });

  const readClipboard = async () =>
    ((await browser.runtime.sendMessage({ type: 'read-clipboard' }).catch(() => '')) as string) ?? '';

  document.addEventListener(
    'input',
    async (e) => {
      if (!snippets.length) return;
      const ie = e as InputEvent;
      if (ie.inputType && !ie.inputType.startsWith('insert')) return;
      const target = e.target as HTMLElement;

      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        if (target instanceof HTMLInputElement && !['text', 'search', 'email', 'url', ''].includes(target.type)) return;
        const end = target.selectionStart ?? 0;
        if (end !== target.selectionEnd) return;
        const snippet = matchTrigger(target.value.slice(0, end), snippets);
        if (!snippet) return;
        const text = fillPlaceholders(snippet.content, needsClipboard(snippet.content) ? await readClipboard() : '');
        target.focus();
        target.setSelectionRange(end - snippet.trigger.length, end);
        // insertText keeps undo history and notifies frameworks like React.
        if (!document.execCommand('insertText', false, text)) {
          target.setRangeText(text, end - snippet.trigger.length, end, 'end');
          target.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return;
      }

      if (target.isContentEditable) {
        const sel = document.getSelection();
        if (!sel || !sel.isCollapsed || !sel.anchorNode || sel.anchorNode.nodeType !== Node.TEXT_NODE) return;
        const node = sel.anchorNode as Text;
        const offset = sel.anchorOffset;
        const snippet = matchTrigger(node.data.slice(0, offset), snippets);
        if (!snippet) return;
        const text = fillPlaceholders(snippet.content, needsClipboard(snippet.content) ? await readClipboard() : '');
        const range = document.createRange();
        range.setStart(node, offset - snippet.trigger.length);
        range.setEnd(node, offset);
        sel.removeAllRanges();
        sel.addRange(range);
        if (!document.execCommand('insertText', false, text)) {
          range.deleteContents();
          range.insertNode(document.createTextNode(text));
          sel.collapseToEnd();
        }
      }
    },
    true,
  );
});
