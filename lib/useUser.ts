import { useEffect, useState } from 'react';
import { loadUser, onUserChanged, type AuthUser } from './auth';

/** The signed-in user, null when signed out, undefined while loading. */
export function useUser(): AuthUser | null | undefined {
  const [user, setUser] = useState<AuthUser | null>();
  useEffect(() => {
    const stop = onUserChanged(setUser);
    loadUser().then(setUser);
    return stop;
  }, []);
  return user;
}
