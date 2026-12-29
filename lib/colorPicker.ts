/**
 * A color picker for sticky notes, used in the popup and in the notes on web pages. The browser's own picker is a
 * separate window in some browsers, and opening one closes the popup, so this one is part of the form.
 * Plain DOM keeps the script on web pages small. Styles are set from here so they work inside both.
 */
import { hexToHsv, hsvToHex, parseHex } from './noteColors';

type Hex = `#${string}`;

/** What the button that opens the picker shows until a color is picked. */
export const RAINBOW = 'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)';

interface Options {
  start: Hex;
  /** Every change, also while the user drags. */
  onInput?: (color: Hex) => void;
  /** The color the user stopped at. */
  onChange?: (color: Hex) => void;
}

/**
 * Calls `close` once the user clicks beside all of `inside`. In a note on a web page, pass its shadow root too: from
 * outside, everything in it looks like one element. Returns a function that stops waiting.
 */
export function onClickOutside(inside: Element[], close: () => void, shadow?: ShadowRoot): () => void {
  let startedOutside = false;
  const watch = (e: Event) => {
    const path = e.composedPath();
    if (shadow && e.currentTarget !== shadow && path.includes(shadow.host)) return;
    const outside = !path.some((el) => inside.includes(el as Element));
    if (e.type === 'pointerdown') startedOutside = outside;
    // Not before the click is over: closing moves what is below, and the click would miss it. A drag that starts in
    // the picker may end beside it.
    else if (startedOutside && outside) {
      stop();
      close();
    }
  };
  const places = shadow ? [window, shadow] : [window];
  const stop = () => places.forEach((place) => ['pointerdown', 'click'].forEach((type) => place.removeEventListener(type, watch, true)));
  places.forEach((place) => ['pointerdown', 'click'].forEach((type) => place.addEventListener(type, watch, true)));
  return stop;
}

const clamp = (value: number, max = 1) => Math.min(max, Math.max(0, value));

export function createColorPicker({ start, onInput, onChange }: Options): HTMLElement {
  let hsv = hexToHsv(start);
  let color = start;
  let settled = start;

  const div = (style: Partial<CSSStyleDeclaration>) => {
    const el = document.createElement('div');
    Object.assign(el.style, style);
    return el;
  };
  const makeThumb = () =>
    div({
      position: 'absolute', width: '16px', height: '16px', margin: '-8px 0 0 -8px', boxSizing: 'border-box', borderRadius: '50%',
      border: '2px solid #fff', boxShadow: '0 0 0 1px rgb(0 0 0 / .6)', pointerEvents: 'none',
    });
  const area = (label: string, style: Partial<CSSStyleDeclaration>) => {
    const el = div({ position: 'relative', borderRadius: '6px', cursor: 'crosshair', touchAction: 'none', ...style });
    el.tabIndex = 0;
    el.setAttribute('role', 'slider');
    el.setAttribute('aria-label', label);
    return el;
  };

  const shade = area('Shade. Left and right change how strong the color is, up and down how bright', { height: '110px' });
  const hue = area('Hue', {
    height: '16px', background: 'linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00)',
  });
  shade.setAttribute('aria-valuemin', '0');
  shade.setAttribute('aria-valuemax', '100');
  hue.setAttribute('aria-valuemin', '0');
  hue.setAttribute('aria-valuemax', '360');
  const [shadeThumb, hueThumb] = [makeThumb(), makeThumb()];
  hueThumb.style.top = '50%';
  shade.append(shadeThumb);
  hue.append(hueThumb);

  const sample = div({ width: '24px', height: '24px', flex: 'none', boxSizing: 'border-box', borderRadius: '6px', border: '1px solid rgb(127 127 127 / .7)' });
  const code = document.createElement('input');
  code.type = 'text';
  code.maxLength = 7;
  code.spellcheck = false;
  code.autocomplete = 'off';
  code.setAttribute('aria-label', 'Color code');
  Object.assign(code.style, {
    boxSizing: 'border-box', width: '88px', height: '24px', padding: '0 6px', font: '12px ui-monospace, Consolas, monospace',
    color: 'inherit', background: 'transparent', border: '1px solid currentColor', borderRadius: '4px',
  });
  const row = div({ display: 'flex', alignItems: 'center', gap: '6px' });
  row.append(sample, code);

  const show = () => {
    code.removeAttribute('aria-invalid');
    code.style.outline = '';
    const pure = hsvToHex({ h: hsv.h, s: 1, v: 1 });
    shade.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${pure})`;
    shadeThumb.style.left = `${hsv.s * 100}%`;
    shadeThumb.style.top = `${(1 - hsv.v) * 100}%`;
    shadeThumb.style.background = sample.style.background = color;
    hueThumb.style.left = `${(hsv.h / 360) * 100}%`;
    hueThumb.style.background = pure;
    const [strength, brightness] = [Math.round(hsv.s * 100), Math.round(hsv.v * 100)];
    shade.setAttribute('aria-valuenow', String(strength));
    shade.setAttribute('aria-valuetext', `Strength ${strength}%, brightness ${brightness}%, ${color}`);
    hue.setAttribute('aria-valuenow', String(Math.round(hsv.h)));
    hue.setAttribute('aria-valuetext', `${Math.round(hsv.h)} degrees, ${color}`);
  };
  /** The hue is kept apart from the color, because grey, black and white have none. */
  const set = (next: Partial<typeof hsv>) => {
    hsv = { ...hsv, ...next };
    color = hsvToHex(hsv);
    code.value = color;
    show();
    onInput?.(color);
  };
  const settle = () => {
    if (color === settled) return;
    settled = color;
    onChange?.(color);
  };

  const draggable = (el: HTMLElement, move: (x: number, y: number) => void) => {
    const to = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      move(clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height));
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      to(e);
    });
    el.addEventListener('pointermove', (e) => el.hasPointerCapture(e.pointerId) && to(e));
    el.addEventListener('lostpointercapture', settle);
    // Holding a key changes the color many times, but it is saved once.
    el.addEventListener('keyup', settle);
    el.addEventListener('blur', settle);
  };
  draggable(shade, (x, y) => set({ s: x, v: 1 - y }));
  draggable(hue, (x) => set({ h: x * 360 }));

  const keys = (el: HTMLElement, moves: (step: number) => Record<string, () => void>) =>
    el.addEventListener('keydown', (e) => {
      const move = moves(e.shiftKey ? 10 : 1)[e.key];
      if (!move) return;
      e.preventDefault();
      move();
    });
  keys(shade, (step) => ({
    ArrowRight: () => set({ s: clamp(hsv.s + step / 100) }),
    ArrowLeft: () => set({ s: clamp(hsv.s - step / 100) }),
    ArrowUp: () => set({ v: clamp(hsv.v + step / 100) }),
    ArrowDown: () => set({ v: clamp(hsv.v - step / 100) }),
  }));
  keys(hue, (step) => {
    const by = (degrees: number) => () => set({ h: clamp(hsv.h + degrees, 360) });
    return { ArrowRight: by(step), ArrowUp: by(step), ArrowLeft: by(-step), ArrowDown: by(-step), Home: by(-360), End: by(360) };
  });

  code.addEventListener('input', () => {
    // A short code may be the start of a long one, so it waits until the user is done.
    const typed = code.value.trim().replace('#', '').length === 6 ? parseHex(code.value) : null;
    if (typed) apply(typed);
  });
  code.addEventListener('change', () => {
    const typed = parseHex(code.value);
    if (typed) {
      apply(typed);
      code.value = typed;
    } else {
      code.setAttribute('aria-invalid', 'true');
      code.style.outline = '2px solid #dc2626';
    }
  });
  function apply(typed: Hex) {
    const next = hexToHsv(typed);
    hsv = next.s ? next : { ...next, h: hsv.h };
    color = typed;
    show();
    onInput?.(color);
    settle();
  }

  code.value = color;
  show();
  const picker = div({ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', maxWidth: '256px', padding: '8px', boxSizing: 'border-box' });
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Pick any color');
  picker.append(shade, hue, row);
  return picker;
}
