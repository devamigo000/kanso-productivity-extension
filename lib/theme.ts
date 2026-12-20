import { useEffect } from 'react';
import type { Theme } from './types';
import { useKanso } from './store';

function resolve(theme: Theme): 'light' | 'dark' | 'oled' {
  if (theme !== 'system') return theme;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Keeps <html data-theme> in step with the user's theme setting. */
export function useApplyTheme() {
  const theme = useKanso((s) => s.settings.theme);
  useEffect(() => {
    const apply = () => (document.documentElement.dataset.theme = resolve(theme));
    apply();
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}
