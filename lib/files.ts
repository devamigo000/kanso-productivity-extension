/**
 * Browsers can close the popup when a file picker takes the focus, and the chosen file would be lost.
 * So the popup opens a small window for it; other pages pick the file themselves.
 */
export const inPopup = () => location.pathname === '/popup.html';

export async function openFileWindow(form: 'import' | 'sounds'): Promise<void> {
  await browser.windows.create({ url: browser.runtime.getURL(`/quick.html#${form}`), type: 'popup', width: 460, height: 380, focused: true });
}
