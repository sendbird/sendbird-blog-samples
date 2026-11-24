// The one app-wide session store in the browser. The sign-in screen, the session handler, and the
// sign-out button all go through signIn / signOut here, and every screen reads the state with
// useSession().
import { useSyncExternalStore } from 'react';
import { requestSessionToken, requestSignIn, requestSignOut } from './auth-api';

export type SessionState =
  | { status: 'checking' }
  | { status: 'signed-out'; notice?: string }
  | { status: 'signed-in'; userId: string; nickname?: string; accessToken: string };

const CHECKING: SessionState = { status: 'checking' };
let state: SessionState = CHECKING;
const listeners = new Set<() => void>();

function setState(next: SessionState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): SessionState {
  return state;
}

function getServerSnapshot(): SessionState {
  return CHECKING;
}

export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

let restoring: Promise<void> | null = null;

/** On page load: a signed-in browser gets a fresh Sendbird token; otherwise the sign-in screen shows. */
export function restoreSession(): Promise<void> {
  if (state.status !== 'checking') return Promise.resolve();
  restoring ??= (async () => {
    try {
      const result = await requestSessionToken();
      if (state.status !== 'checking') return;
      setState(
        result.kind === 'token'
          ? { status: 'signed-in', userId: result.userId, nickname: result.nickname, accessToken: result.token }
          : { status: 'signed-out' },
      );
    } catch (error) {
      if (state.status === 'checking') setState({ status: 'signed-out', notice: messageOf(error) });
    } finally {
      restoring = null;
    }
  })();
  return restoring;
}

/**
 * Chatterly's sign-in: the server starts the session, then issues the Sendbird session token for it.
 * Rendering the signed-in tree mounts SendbirdProvider, which connects with that user and token.
 */
export async function signIn(userId: string, nickname: string): Promise<void> {
  await requestSignIn(userId, nickname);
  const result = await requestSessionToken();
  if (result.kind !== 'token') {
    throw new Error('The browser did not keep the sign-in cookie. Allow cookies for this site and try again.');
  }
  setState({ status: 'signed-in', userId: result.userId, nickname: result.nickname, accessToken: result.token });
}

/**
 * The Sendbird token for `userId` from the same route the first token came from, for the session
 * handler. null when this browser is signed out or now signed in as someone else: the SDK then
 * closes the session instead of connecting with another user's token.
 */
export async function fetchSessionTokenFor(userId: string): Promise<string | null> {
  const result = await requestSessionToken();
  return result.kind === 'token' && result.userId === userId ? result.token : null;
}

// Sign-out work that needs the connected Sendbird instance (SignOutBridge in SignedInChat.tsx sets it).
type SignOutWork = () => Promise<void>;
let signOutWork: SignOutWork | null = null;

export function setSignOutWork(work: SignOutWork): () => void {
  signOutWork = work;
  return () => {
    if (signOutWork === work) signOutWork = null;
  };
}

let signingOut: Promise<void> | null = null;

/**
 * Chatterly's sign-out: disconnects Sendbird and removes the handlers Chatterly set (the registered
 * sign-out work), then ends the server session (clears the cookie) and shows the sign-in screen.
 */
export function signOut(notice?: string): Promise<void> {
  signingOut ??= (async () => {
    try {
      const work = signOutWork;
      if (work) await work();
    } catch (error) {
      console.warn('[chatterly] Sendbird disconnect failed during sign-out:', messageOf(error));
    }
    try {
      await requestSignOut();
    } catch (error) {
      console.warn('[chatterly] The server could not end the session:', messageOf(error));
    }
    setState({ status: 'signed-out', notice });
    signingOut = null;
  })();
  return signingOut;
}
