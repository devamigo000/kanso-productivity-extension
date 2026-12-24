/** Keeps what the user types into Kanso's cards and palette on a web page away from that page. */

const TYPING = ['keydown', 'keyup', 'keypress', 'beforeinput', 'input', 'paste', 'copy', 'cut', 'compositionstart', 'compositionupdate', 'compositionend'];

/**
 * Typing events cross a closed shadow root: the page can't see the text box, but its listeners get the keys and text.
 * This stops each one on its way in and repeats it inside the shadow root only. A page that listens on `window` before
 * Kanso's script starts still gets them, which nothing in the page can prevent.
 * Returns a function that stops guarding.
 */
export function guardTyping(host: HTMLElement, shadow: ShadowRoot): () => void {
  const guard = (e: Event) => {
    if (e.target !== host) return;
    e.stopImmediatePropagation();
    // Only the user may type here, not the page.
    if (!e.isTrusted) return;
    // Not composed, so the copy never leaves the shadow root.
    const copy = new (e.constructor as new (type: string, init: object) => Event)(e.type, copyOf(e));
    if (!(shadow.activeElement ?? shadow).dispatchEvent(copy)) e.preventDefault();
  };
  for (const type of TYPING) window.addEventListener(type, guard, true);
  return () => {
    for (const type of TYPING) window.removeEventListener(type, guard, true);
  };
}

function copyOf(e: Event): object {
  const init: Record<string, unknown> = {};
  // An event's details are getters on its prototype chain, and have the names its constructor takes.
  for (const key in e) init[key] = (e as unknown as Record<string, unknown>)[key];
  return { ...init, bubbles: e.bubbles, cancelable: e.cancelable, composed: false };
}
