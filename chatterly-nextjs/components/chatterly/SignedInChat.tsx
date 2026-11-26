'use client';

// source: https://sendbird.com/docs/chat/uikit/v3/react/essentials/handlers ("Session handlers": configureSession + accessToken on SendbirdProvider)
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.19.1/src/lib/Sendbird/types.ts#L47 (ConfigureSessionTypes; SendbirdProviderProps accessToken/configureSession at lines 205, 208)
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.19.1/src/lib/Sendbird/context/hooks/useSendbird.tsx#L234-L241 (setSessionHandler before sdk.connect(userId, accessToken))
// source: knowledge/curated/js/products/auth.md ("Token refresh — SessionHandler (set before connect)")
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.20.1/src/lib/Sendbird/context/hooks/useSendbird.tsx#L345-L366 (installed 3.20.1: configureSession(sdk) is set, then sdk.connect(userId, accessToken); nickname is applied after connect at L306-L316)
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.20.1/src/lib/Sendbird/context/SendbirdProvider.tsx#L113-L138 (connects again only when appId or userId changes; disconnects on unmount)
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/application/authenticating-a-user/authentication ("Set a session handler", "Disconnect from the Sendbird server")
// source: node_modules/@sendbird/uikit-react/types/lib/Sendbird/types.d.ts (SendbirdProviderProps, SBUEventHandlers.connection.onFailed, SdkStore)
// source: .sendbird-client/cache/chat/api-surface.md (@sendbird/chat 4.22.17: SessionHandler, SendbirdErrorCode, disconnect, setSessionHandler)
// Template: templates/js/react/uikit/SignedInChat.tsx (Sendbird Client plugin), type-checked against the pinned and latest packages.
//
// SendbirdProvider for a user who connects with a session token. It is rendered after Chatterly's
// sign-in with the token the server issued for this user. The token is a secret: it comes from
// /api/sendbird/token and is never hard-coded or logged.
import { useEffect, useMemo, useState } from 'react';
import { SendbirdErrorCode, SessionHandler } from '@sendbird/chat';
import { SendbirdProvider, type SendbirdProviderProps } from '@sendbird/uikit-react/SendbirdProvider';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';
import '@sendbird/uikit-react/dist/index.css';
import './chatterly-uikit.css';
import { fetchSessionTokenFor, setSignOutWork, signOut } from '@/lib/client/session';
import { SENDBIRD_APP_ID } from '@/lib/sendbird/config';
import { ChatHome } from './ChatHome';
import { useSystemTheme } from './media';
import { CHATTERLY_BREAKPOINT, CHATTERLY_COLOR_SET, CHATTERLY_STRING_SET, CHATTERLY_UIKIT_OPTIONS } from './uikit-config';

// Connect errors that need a new sign-in: the user is deactivated or deleted, or the token is invalid
// or revoked. With local caching on, these four also mean the cached data must be cleared before
// connecting again, which sign-out does (disconnect()).
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/application/authenticating-a-user/authentication ("400300, 400301, 400302, and 400310")
const SIGN_IN_AGAIN = new Set<number>([
  SendbirdErrorCode.USER_AUTH_DEACTIVATED, // 400300
  SendbirdErrorCode.USER_AUTH_DELETED_OR_NOT_FOUND, // 400301
  SendbirdErrorCode.SESSION_TOKEN_EXPIRED, // 400302: the token is not valid for this user
  SendbirdErrorCode.SESSION_REVOKED, // 400310
]);

export type SignedInChatProps = {
  userId: string;
  /** The display name typed at sign-in, if any. UIKit saves it to the Sendbird user after connecting. */
  nickname?: string;
  /** The Sendbird session token the server issued for this user. */
  accessToken: string;
};

export function SignedInChat({ userId, nickname, accessToken }: SignedInChatProps) {
  const theme = useSystemTheme();
  const [connectError, setConnectError] = useState<string | null>(null);

  // SendbirdProvider calls this and sets the handler right before it connects. When the token has
  // expired or was revoked, the SDK asks for a new one: it comes from the same route as the first one,
  // which answers only for the user in the session cookie.
  const configureSession: SendbirdProviderProps['configureSession'] = () => {
    const handler = new SessionHandler();
    handler.onSessionTokenRequired = (resolve, reject) => {
      // resolve(null) gives up the session: this browser is signed out or signed in as someone else.
      fetchSessionTokenFor(userId).then(resolve, reject);
    };
    handler.onSessionClosed = () => {
      void signOut('Your session ended. Sign in again.');
    };
    return handler;
  };

  // The provider calls these for its connect attempts.
  const eventHandlers = useMemo<SendbirdProviderProps['eventHandlers']>(
    () => ({
      connection: {
        onConnected: () => setConnectError(null),
        onFailed: (error) => {
          if (SIGN_IN_AGAIN.has(error.code)) {
            void signOut(`Sign in again (Sendbird error ${error.code}).`);
            return;
          }
          // A delayed connection is retried by the SDK itself; UIKit shows the wait.
          if (error.code === SendbirdErrorCode.DELAYED_CONNECTING) return;
          setConnectError(`Chatterly could not connect to Sendbird (error ${error.code}).`);
        },
      },
    }),
    [],
  );

  // The provider connects again only when appId or userId changes; a new accessToken value alone
  // does not reconnect, so token renewal goes through configureSession.
  return (
    <SendbirdProvider
      appId={SENDBIRD_APP_ID}
      userId={userId}
      accessToken={accessToken}
      configureSession={configureSession}
      nickname={nickname}
      theme={theme}
      colorSet={CHATTERLY_COLOR_SET}
      stringSet={CHATTERLY_STRING_SET}
      breakpoint={CHATTERLY_BREAKPOINT}
      uikitOptions={CHATTERLY_UIKIT_OPTIONS}
      eventHandlers={eventHandlers}
    >
      <SignOutBridge />
      <ChatHome userId={userId} connectError={connectError} />
    </SendbirdProvider>
  );
}

// Sign-out work that needs the connected instance. disconnect() closes the connection and clears this
// user's cached channels and messages; then Chatterly's session handler is replaced with an empty one,
// so none of its callbacks stay on the SDK. A browser holds no push token to unregister.
function SignOutBridge() {
  const { stores } = useSendbirdStateContext();
  const { sdk, initialized } = stores.sdkStore;
  useEffect(() => {
    if (!initialized) return undefined;
    return setSignOutWork(async () => {
      await sdk.disconnect();
      sdk.setSessionHandler(new SessionHandler());
    });
  }, [sdk, initialized]);
  return null;
}
