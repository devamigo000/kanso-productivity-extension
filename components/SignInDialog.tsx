import { useEffect, useState } from 'react';
import { authConfigured } from '@/lib/auth';
import { inPopup } from '@/lib/files';
import { PRIVACY_URL, TERMS_URL } from '@/lib/links';
import { send } from '@/lib/messages';
import { closeSignIn, finishSignIn, useSignInPanel } from '@/lib/signIn';
import { useUser } from '@/lib/useUser';
import { WAITING_KEY, type Waiting } from '@/lib/waiting';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { Button } from './ui';

const TEXT: Record<Waiting, { title: string; done: string }> = {
  json: { title: 'Sign in to download your backup', done: 'Your backup is in your downloads.' },
  markdown: { title: 'Sign in to download your data', done: 'Your file is in your downloads.' },
  copy: { title: 'Sign in to copy from Kanso', done: 'Copy it again and it goes to your clipboard.' },
};

/** Asks for a Google account when the user copies or downloads. The rest of Kanso needs none. */
export function SignInDialog() {
  const { waiting, finished } = useSignInPanel();
  const user = useUser();
  useEffect(() => {
    if (user) finishSignIn();
  }, [user, waiting]);
  if (!waiting) return null;
  return (
    <Dialog title={finished ? 'Signed in' : 'Sign in'} onClose={closeSignIn}>
      <div className="mx-auto flex w-full max-w-xs flex-col pb-3">
        <img src="/icon/96.png" alt="" className="mb-4 size-12" />
        {finished ? <Finished text={TEXT[waiting].done} /> : <SignIn waiting={waiting} />}
      </div>
    </Dialog>
  );
}

function Finished({ text }: { text: string }) {
  return (
    <div role="status">
      <h3 className="text-xl font-bold tracking-tight">You're signed in</h3>
      <p className="mb-5 mt-2 text-sm text-muted">{text}</p>
      <Button variant="primary" onClick={closeSignIn}>
        Done
      </Button>
    </div>
  );
}

function SignIn({ waiting }: { waiting: Waiting }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setError('');
    // Google's window closes the popup. It opens again afterwards and goes on from here.
    if (inPopup()) await browser.storage.session.set({ [WAITING_KEY]: waiting });
    const result = await send({ type: 'sign-in' }).catch((e) => ({ ok: false as const, error: String(e) }));
    // Still open, so nothing is left for the next time.
    await browser.storage.session.remove(WAITING_KEY);
    setBusy(false);
    if (!result.ok) setError(result.error);
  };

  return (
    <>
      <h3 className="text-balance text-xl font-bold tracking-tight">{TEXT[waiting].title}</h3>
      <p className="mt-2 text-sm text-muted">Everything else in Kanso works without an account. New here? Yours is created the first time you continue with Google.</p>
      <button
        type="button"
        onClick={start}
        disabled={busy || !authConfigured}
        className="mt-5 inline-flex w-full items-center justify-center gap-3 rounded-xl border border-[#747775] bg-white px-4 py-3 text-sm font-medium text-[#1f1f1f] transition hover:bg-[#f7f8f8] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <GoogleLogo />
        {busy ? 'Waiting for Google…' : 'Continue with Google'}
      </button>
      <div role="alert" className="mt-3 text-xs text-red-600 empty:hidden dark:text-red-400">
        {error || (!authConfigured && 'Google sign-in is not set up in this build. See the README.')}
      </div>
      <p className="mt-3 text-balance text-center text-xs text-muted">
        By continuing you agree to the <PageLink href={TERMS_URL}>Terms</PageLink> and <PageLink href={PRIVACY_URL}>Privacy Policy</PageLink>.
      </p>
      <p className="mt-4 flex gap-2.5 rounded-xl bg-surface-2 p-3 text-xs text-muted">
        <Icon name="lock" className="mt-px size-4 text-accent" />
        Your tabs, tasks and notes stay on this device. Only your Google name, email and profile details are used for your account.
      </p>
    </>
  );
}

function PageLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium text-accent underline underline-offset-2">
      {children}
    </a>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
