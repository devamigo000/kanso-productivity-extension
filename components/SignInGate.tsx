import { useState, type ReactNode } from 'react';
import { authConfigured } from '@/lib/auth';
import { send } from '@/lib/messages';
import { useApplyTheme } from '@/lib/theme';
import { inPopup } from '@/lib/files';
import type { IconName } from '@/lib/icons';
import { PRIVACY_URL, TERMS_URL } from '@/lib/links';
import { usePopupSize } from '@/lib/usePopupSize';
import { useUser } from '@/lib/useUser';
import { Credits } from './Credits';
import { Icon } from './Icon';

/** Shows its children only when signed in. Google is the only way in, for new and returning users. */
export function SignInGate({ children }: { children: ReactNode }) {
  const user = useUser();
  const size = usePopupSize();
  if (user) return children;
  return (
    <div className={`flex bg-bg text-fg max-sm:flex-col ${inPopup() ? '' : 'min-h-screen'}`} style={inPopup() ? size : undefined}>
      {user === null && (
        <>
          <Welcome />
          <SignIn />
        </>
      )}
    </div>
  );
}

const PARTS: { icon: IconName; text: string }[] = [
  { icon: 'timer', text: 'Focus while distracting sites stay blocked' },
  { icon: 'today', text: 'Give each task a time in your day' },
  { icon: 'layers', text: 'Close your tabs now and get them back later' },
  { icon: 'note', text: 'Keep notes on the pages they belong to' },
];

/** What Kanso is, beside the sign-in button. The ring is Kanso's logo, drawn as a focus session about to start. */
function Welcome() {
  return (
    <section
      aria-label="About Kanso"
      className="relative flex w-[46%] shrink-0 flex-col justify-center gap-6 overflow-hidden bg-linear-to-br from-[#0f766e] to-[#0b4a46] px-8 py-6 text-white max-sm:w-full max-sm:gap-4 max-sm:px-6 [@media(max-width:639px)_and_(max-height:560px)]:hidden"
    >
      <div className="relative mx-auto size-44 max-sm:size-28">
        <svg viewBox="0 0 200 200" fill="none" strokeLinecap="round" aria-hidden="true" className="size-full">
          <circle cx="100" cy="100" r="86" stroke="currentColor" strokeWidth="2" className="opacity-20" />
          <circle cx="100" cy="100" r="86" stroke="currentColor" strokeWidth="13" pathLength="100" strokeDasharray="84 100" transform="rotate(-20 100 100)" className="enso" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
          <span className="text-4xl font-light tabular-nums max-sm:text-2xl">25:00</span>
          <span className="text-xs text-white/85 max-sm:sr-only">Ready to focus</span>
        </div>
      </div>
      <h2 className="text-balance text-center text-xl font-bold leading-snug tracking-tight max-sm:text-lg">One calm place for your workday</h2>
      <ul className="mx-auto flex flex-col gap-3 text-sm max-sm:hidden">
        {PARTS.map((p) => (
          <li key={p.icon} className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Icon name={p.icon} className="size-[18px]" />
            </span>
            <span className="text-balance">{p.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SignIn() {
  useApplyTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setError('');
    const result = await send({ type: 'sign-in' }).catch((e) => ({ ok: false as const, error: String(e) }));
    setBusy(false);
    if (!result.ok) setError(result.error);
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col items-center overflow-y-auto px-8 pb-4 pt-5 max-sm:px-6">
      <div className="my-auto flex w-full max-w-xs flex-col">
        <img src="/icon/96.png" alt="" className="mb-4 size-12" />
        <h1 className="text-2xl font-bold tracking-tight">Sign in to Kanso</h1>
        <p className="mt-2 text-sm text-muted">New here? Your account is created the first time you continue with Google.</p>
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
      </div>
      <Credits />
    </main>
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
