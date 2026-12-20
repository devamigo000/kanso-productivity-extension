/**
 * Injected into the active tab when the user presses the palette shortcut.
 * Renders the command palette in a closed shadow root so page styles can't leak in or out.
 */
import ReactDOM from 'react-dom/client';
import { Palette } from '@/components/Palette';
import css from '@/assets/tailwind.css?inline';
import { loadData } from '@/lib/storage';

const HOST_ID = 'kanso-palette-host';

declare global {
  interface Window {
    __kansoPaletteToggle?: () => void;
  }
}

export default defineUnlistedScript(() => {
  // Second press of the shortcut closes it.
  if (window.__kansoPaletteToggle) {
    window.__kansoPaletteToggle();
    return;
  }

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647;';
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = css;
  shadow.append(style);

  const backdrop = document.createElement('div');
  backdrop.className = 'fixed inset-0 flex items-start justify-center bg-black/40 px-4 pt-[12vh]';
  backdrop.style.fontFamily = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  backdrop.style.fontSize = '16px';
  shadow.append(backdrop);

  const root = ReactDOM.createRoot(backdrop);
  const previousFocus = document.activeElement as HTMLElement | null;

  const close = () => {
    root.unmount();
    host.remove();
    window.__kansoPaletteToggle = undefined;
    previousFocus?.focus?.();
  };
  window.__kansoPaletteToggle = close;

  backdrop.addEventListener('mousedown', (e) => {
    if (e.target === backdrop) close();
  });

  loadData().then(({ settings }) => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    backdrop.dataset.theme = settings.theme === 'system' ? (dark ? 'dark' : 'light') : settings.theme;
  });

  document.documentElement.append(host);
  root.render(<Palette onClose={close} />);
});
