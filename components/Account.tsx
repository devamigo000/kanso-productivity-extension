import { useState } from 'react';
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
  // Logging out turns blocking off, so strict mode covers it too.
  if (locked && confirming) return <StrictChallenge action="log out" onPass={logOut} onCancel={() => setConfirming(false)} />;
  return (
    <div className="flex items-center gap-3 text-sm">
      <Avatar user={user} />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate font-medium" title={user.name}>
          {user.name}
        </p>
        {user.name !== user.email && (
          <p className="truncate text-xs text-muted" title={user.email}>
            {user.email}
          </p>
        )}
      </div>
      <Button size="sm" onClick={() => (locked ? setConfirming(true) : logOut())}>
        Log out
      </Button>
    </div>
  );
}
