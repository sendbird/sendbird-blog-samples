'use client';

import { useEffect } from 'react';
import { restoreSession, useSession } from '@/lib/client/session';
import { SignInScreen } from './SignInScreen';
import { SignedInChat } from './SignedInChat';
import { SplashScreen } from './SplashScreen';

// Chatterly's root on the client. A signed-out visitor sees the sign-in screen; a signed-in one gets
// the chat, connected to Sendbird as that user only.
export default function ChatterlyApp() {
  const session = useSession();

  useEffect(() => {
    void restoreSession();
  }, []);

  if (session.status === 'checking') return <SplashScreen label="Checking your sign-in…" />;
  if (session.status === 'signed-out') return <SignInScreen notice={session.notice} />;
  // key: another user gets a fresh provider, connection, and UIKit state.
  return (
    <SignedInChat
      key={session.userId}
      userId={session.userId}
      nickname={session.nickname}
      accessToken={session.accessToken}
    />
  );
}
