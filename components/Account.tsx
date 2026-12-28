import { useState } from 'react';
import { Icon } from '@/components/Icon';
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

/** Who is signed in, with a button to log out. Nothing while signed out: Kanso asks when it needs an account. */
export function Account() {
  const user = useUser();
  if (!user) return null;
  return (
    <div className="mx-3 flex flex-col gap-2 border-t border-border py-3 text-sm max-sm:mx-2">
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
      <Button size="sm" onClick={() => send({ type: 'sign-out' })} title="Kanso keeps working. Copying and exporting ask you to sign in again.">
        <Icon name="logout" />
        <span className="max-sm:sr-only">Log out</span>
      </Button>
    </div>
  );
}
