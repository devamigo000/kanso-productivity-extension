/**
 * Google sign-in through Supabase Auth (OAuth with PKCE). Kanso is locked until the user signs in.
 * Sign-in, refresh and sign-out run in the background worker, because the popup closes when Google's window opens.
 * The session has its own storage key so exports and sync never include it.
 */
import { DEFAULT_DATA, type KansoData } from './types';

const AUTH_KEY = 'kanso_auth';
const SUPABASE_URL = ((import.meta.env.WXT_SUPABASE_URL as string | undefined) ?? '').replace(/\/+$/, '');
const SUPABASE_KEY = (import.meta.env.WXT_SUPABASE_KEY as string | undefined) ?? '';

/** False in a development build without a .env file. Release builds refuse to build without one. */
export const authConfigured = !!SUPABASE_URL && !!SUPABASE_KEY;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  /** Link to the Google profile picture, if there is one. */
  picture?: string;
}

interface AuthSession {
  refreshToken: string;
  user: AuthUser;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  user: { id: string; email?: string; user_metadata?: { full_name?: string; name?: string; avatar_url?: string } };
}

class AuthError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Supabase error codes that mean this session is gone for good, as opposed to an outage or a bad key. */
const SESSION_ENDED = [
  'refresh_token_not_found',
  'refresh_token_already_used',
  'session_not_found',
  'session_expired',
  'user_banned',
  'user_not_found',
];

async function loadSession(): Promise<AuthSession | null> {
  return ((await browser.storage.local.get(AUTH_KEY))[AUTH_KEY] as AuthSession | undefined) ?? null;
}

export async function loadUser(): Promise<AuthUser | null> {
  return (await loadSession())?.user ?? null;
}

/** Call cb whenever the user signs in or out, in any part of the extension. */
export function onUserChanged(cb: (user: AuthUser | null) => void): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    if (area === 'local' && AUTH_KEY in changes) cb((changes[AUTH_KEY].newValue as AuthSession | undefined)?.user ?? null);
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

/** The same data with every background feature off. Used while signed out; the stored data is untouched. */
export function lockedData(d: KansoData): KansoData {
  return {
    ...d,
    // Sticky notes stay off pages.
    notes: [],
    dayPlan: { date: '', boxes: [] },
    nextPlan: { date: '', boxes: [] },
    focusState: { ...d.focusState, isActive: false, endTime: null },
    focusConfig: {
      ...d.focusConfig,
      dailyBudgets: {},
      schedules: [],
      pauseSites: [],
      feedEradicator: DEFAULT_DATA.focusConfig.feedEradicator,
    },
    settings: { ...d.settings, autoArchiveHours: null, ambientNoise: 'off', snippetsEnabled: false, syncEnabled: false, trackSites: false },
  };
}

async function post(path: string, body: unknown, accessToken?: string): Promise<Response> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      'X-Supabase-Api-Version': '2024-01-01',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: JSON.stringify(body),
  });
  if (res.ok) return res;
  const error = await res.json().catch(() => ({}));
  throw new AuthError(error.message ?? error.msg ?? `Sign-in server error (${res.status})`, error.code ?? error.error_code);
}

async function requestSession(grant: 'pkce' | 'refresh_token', body: unknown): Promise<{ session: AuthSession; accessToken: string }> {
  const res = await post(`token?grant_type=${grant}`, body);
  const { access_token, refresh_token, user } = (await res.json()) as TokenResponse;
  const email = user.email ?? '';
  const { full_name, name, avatar_url } = user.user_metadata ?? {};
  return {
    // Lasts an hour and is only needed to sign out, so it is never stored.
    accessToken: access_token,
    session: {
      refreshToken: refresh_token,
      user: { id: user.id, email, name: full_name || name || email, picture: isGooglePicture(avatar_url) ? avatar_url : undefined },
    },
  };
}

/** Only Google's own picture server, so an account can't make Kanso load something from elsewhere. */
function isGooglePicture(url: string | undefined): boolean {
  return !!url && URL.canParse(url) && new URL(url).protocol === 'https:' && new URL(url).hostname.endsWith('.googleusercontent.com');
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** The user closed Google's window. */
export const SIGN_IN_CANCELLED = 'Sign-in was cancelled.';

let signingIn: Promise<void> | null = null;

/** Open Google's sign-in window. New users get an account, returning users get theirs back. */
export function signIn(): Promise<void> {
  signingIn ??= doSignIn().finally(() => (signingIn = null));
  return signingIn;
}

async function doSignIn() {
  if (!authConfigured) throw new Error('Google sign-in is not set up in this build.');
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const url = new URL(`${SUPABASE_URL}/auth/v1/authorize`);
  url.search = new URLSearchParams({
    provider: 'google',
    redirect_to: browser.identity.getRedirectURL(),
    code_challenge: challenge,
    code_challenge_method: 's256',
    prompt: 'select_account',
  }).toString();

  const redirect = await browser.identity.launchWebAuthFlow({ url: url.href, interactive: true }).catch((e) => {
    const reason = e instanceof Error ? e.message : String(e);
    // Chrome and Firefox report a closed window this way.
    if (/did not approve|cancelled|denied/i.test(reason)) throw new Error(SIGN_IN_CANCELLED);
    throw new Error(`Could not open Google sign-in: ${reason}`);
  });
  const params = new URL(redirect ?? '').searchParams;
  const code = params.get('code');
  if (!code) throw new Error(params.get('error_description') ?? 'Google sign-in did not finish. Try again.');
  const { session } = await requestSession('pkce', { auth_code: code, code_verifier: verifier });
  await browser.storage.local.set({ [AUTH_KEY]: session });
}

export async function signOut(): Promise<void> {
  const session = await loadSession();
  await browser.storage.local.remove(AUTH_KEY);
  if (!session) return;
  // Best effort: the user is signed out here even if they are offline. The server needs a fresh token to end the session.
  await requestSession('refresh_token', { refresh_token: session.refreshToken })
    .then(({ accessToken }) => post('logout?scope=local', {}, accessToken))
    .catch(() => {});
}

/** Renew the session, and sign out if the account or session no longer exists. Stays signed in when offline. */
export async function refreshSession(): Promise<void> {
  const session = await loadSession();
  if (!session || !authConfigured) return;
  try {
    const { session: next } = await requestSession('refresh_token', { refresh_token: session.refreshToken });
    // Skip if the user signed out or switched accounts while this was running.
    if ((await loadSession())?.refreshToken === session.refreshToken) await browser.storage.local.set({ [AUTH_KEY]: next });
  } catch (e) {
    if (!(e instanceof AuthError) || !SESSION_ENDED.includes(e.code ?? '')) return;
    if ((await loadSession())?.refreshToken === session.refreshToken) await browser.storage.local.remove(AUTH_KEY);
  }
}
