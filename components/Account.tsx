import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { StrictChallenge, useLockedUntil } from '@/components/StrictChallenge';
import { Button } from '@/components/ui';
import type { AuthUser } from '@/lib/auth';
import { send } from '@/lib/messages';
import { useUser } from '@/lib/useUser';

/** Google profile picture, or the first letter of the name when there is none or it can't load. */
function Avatar({ user }: { user: AuthUser }) {
  const [failedUrl, setFailedUrl] = useState('');
  if (user.picture && user.picture !== failedUrl) {
    return (
      <img
        src={user.picture}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(user.picture!)}
        className="h-8 w-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold uppercase text-accent-fg"
    >
      {[...user.name][0]}
    </span>
  );
}

/** Who is signed in, with a button to log out. */
export function Account() {
  const user = useUser();
  const locked = useLockedUntil() !== null;
  const [confirming, setConfirming] = useState(false);
  const logOut = () => send({ type: 'sign-out' });
  if (!user) return null;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center gap-2 max-sm:justify-center">
        <Avatar user={user} />
        <div className="min-w-0 flex-1 leading-tight max-sm:sr-only">
          <p className="truncate font-medium" title={user.name}>
            {user.name}
          </p>
          {user.name !== user.email && (
            <p className="truncate text-xs text-muted" title={user.email}>
              {user.email}
            </p>
          )}
        </div>
      </div>
      <Button size="sm" onClick={() => (locked ? setConfirming(true) : logOut())} title="Locks Kanso. Your data stays on this device for when you sign back in.">
        <Icon name="logout" />
        <span className="max-sm:sr-only">Log out</span>
      </Button>
      {/* Logging out turns blocking off, so strict mode covers it too. */}
      {locked && confirming && (
        <Dialog title="Log out" onClose={() => setConfirming(false)}>
          <StrictChallenge action="log out" onPass={logOut} onCancel={() => setConfirming(false)} />
        </Dialog>
      )}
    </div>
  );
}
