/** Kanso works without an account. Taking content out of it, by copying or downloading, asks the user to sign in first. */
import { create } from 'zustand';
import { loadUser, onUserChanged } from './auth';
import { exportData } from './export';
import { pickData, useKanso } from './store';
import { isWaiting, WAITING_KEY, type Waiting } from './waiting';

interface SignInPanel {
  /** What the panel is open for. */
  waiting: Waiting | null;
  /** Signed in, and the download is done. */
  finished: boolean;
}

export const useSignInPanel = create<SignInPanel>()(() => ({ waiting: null, finished: false }));

export function askToSignIn(waiting: Waiting): void {
  useSignInPanel.setState({ waiting, finished: false });
}

export function closeSignIn(): void {
  useSignInPanel.setState({ waiting: null, finished: false });
}

function run(waiting: Waiting): void {
  // The browser doesn't let a page copy on its own, so the user copies again.
  if (waiting !== 'copy') exportData(pickData(useKanso.getState()), waiting);
}

/** Download now, or after the user signs in. */
export async function ifSignedIn(format: Exclude<Waiting, 'copy'>): Promise<void> {
  if (await loadUser()) run(format);
  else askToSignIn(format);
}

/** Do what the user asked for before signing in. Called when an account appears while the panel is open. */
export function finishSignIn(): void {
  const { waiting, finished } = useSignInPanel.getState();
  if (!waiting || finished) return;
  useSignInPanel.setState({ finished: true });
  run(waiting);
}

/** Go on after Google's window closed the popup, or show the panel when the background worker asked for it. */
export async function resumeSignIn(): Promise<void> {
  const waiting = (await browser.storage.session.get(WAITING_KEY))[WAITING_KEY];
  if (!isWaiting(waiting)) return;
  await browser.storage.session.remove(WAITING_KEY);
  askToSignIn(waiting);
  if (await loadUser()) finishSignIn();
}

/** Ask for an account when text on Kanso's page is copied. Text boxes are left alone, so writing and editing work as usual. */
export function guardCopying(): () => void {
  let signedIn = true;
  const stop = onUserChanged((user) => (signedIn = !!user));
  void loadUser().then((user) => (signedIn = !!user));
  const onCopy = (e: ClipboardEvent) => {
    if (signedIn || (e.target instanceof Element && e.target.closest('input, textarea'))) return;
    if (!getSelection()?.toString()) return;
    e.preventDefault();
    askToSignIn('copy');
  };
  document.addEventListener('copy', onCopy);
  return () => {
    stop();
    document.removeEventListener('copy', onCopy);
  };
}
