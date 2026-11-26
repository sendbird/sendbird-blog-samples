'use client';

import { useState, type FormEvent } from 'react';
import { NICKNAME_MAX_LENGTH, USER_ID_MAX_LENGTH, USER_ID_RULE_TEXT, normalizeUserId } from '@/lib/auth/rules';
import { signIn } from '@/lib/client/session';
import { SENDBIRD_APP_ID } from '@/lib/sendbird/config';
import { ChatterlyLogo } from './ChatterlyLogo';

// The first screen a signed-out visitor sees. The user ID field starts empty; nobody is signed in
// automatically. The server checks the same rules again (lib/auth/rules.ts).
export function SignInScreen({ notice }: { notice?: string }) {
  const [userId, setUserId] = useState('');
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const appIdMissing = SENDBIRD_APP_ID === '';
  const userIdOk = normalizeUserId(userId) !== null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userIdOk || busy) return;
    setError('');
    setBusy(true);
    try {
      await signIn(userId.trim(), nickname.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center bg-surface px-4 py-10 text-ink">
      {/* A green band across the top, the same green as the chat headers. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[40dvh] bg-header" />
      <div className="relative w-full max-w-sm rounded-3xl bg-panel p-8 shadow-xl shadow-black/10 ring-1 ring-line">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <ChatterlyLogo size={64} />
          <h1 className="text-2xl font-semibold tracking-tight">Chatterly</h1>
          <p className="text-sm text-muted">Chats and groups with the people you know.</p>
        </div>

        {appIdMissing && (
          <p className="mb-4 rounded-xl bg-accent/10 px-3 py-2 text-sm text-accent" role="alert" data-testid="sb_app_id_missing">
            No Sendbird App ID is set. Add NEXT_PUBLIC_SENDBIRD_APP_ID to .env.local and restart the dev server.
          </p>
        )}
        {notice && (
          <p className="mb-4 rounded-xl bg-brand/10 px-3 py-2 text-sm text-ink" role="status">
            {notice}
          </p>
        )}

        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="user" className="text-sm font-medium">
              User ID
            </label>
            <input
              id="user"
              name="userId"
              data-testid="sb_login_user_id"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={USER_ID_MAX_LENGTH}
              required
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              aria-describedby="user-help"
              className="h-12 rounded-xl border border-line bg-surface px-4 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
            />
            <p id="user-help" className="text-xs text-muted">
              {USER_ID_RULE_TEXT}. The people you chat with use it to find you.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nickname" className="text-sm font-medium">
              Display name <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="nickname"
              name="nickname"
              autoComplete="nickname"
              maxLength={NICKNAME_MAX_LENGTH}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="h-12 rounded-xl border border-line bg-surface px-4 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
            />
          </div>

          <button
            type="submit"
            data-testid="sb_login_button"
            disabled={appIdMissing || busy || !userIdOk}
            className="mt-2 h-12 rounded-xl bg-brand text-base font-semibold text-on-brand transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {error && (
          <p className="mt-4 rounded-xl bg-accent/10 px-3 py-2 text-sm text-accent" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
