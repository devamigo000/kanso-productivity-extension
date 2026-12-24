// Runs before the page is drawn, so the chosen theme doesn't flash.
try {
  const theme = localStorage.getItem('kanso-site-theme');
  if (['light', 'dark', 'oled'].includes(theme)) document.documentElement.dataset.theme = theme;
} catch {}
