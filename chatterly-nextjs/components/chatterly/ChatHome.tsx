'use client';

// Chatterly's chat screens inside SendbirdProvider: the chat list, the conversation, and the chat
// info panel. Phones (767px and narrower) show one pane at a time; the conversation header's back
// button (UIKit mobile mode, set by the provider's breakpoint) returns to the list. Wider screens show
// the list and the conversation side by side.
// source: knowledge/curated/js/products/uikit.md ("Compose your own UI: channel list + conversation")
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.20.0/src/lib/MediaQueryContext.tsx#L4-L60 (breakpoint turns on mobile mode)
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.20.0/src/modules/GroupChannel/components/GroupChannelHeader/GroupChannelHeaderView.tsx#L38-L56 (back button in mobile mode calls onBackClick)
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.20.0/src/modules/GroupChannelList/context/GroupChannelListProvider.tsx#L141-L146 (auto-select unless disableAutoSelect)
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.20.0/src/hooks/useConnectionState.ts (useConnectionState adds and removes its own ConnectionHandler)
// source: node_modules/@sendbird/uikit-react/types/modules/GroupChannelList/context/GroupChannelListProvider.d.ts (onChannelSelect, onChannelCreated, selectedChannelUrl, disableAutoSelect, channelListQueryParams)
// source: node_modules/@sendbird/uikit-react/types/modules/GroupChannelList/components/GroupChannelListUI/index.d.ts (renderHeader, renderPlaceHolderEmptyList)
// source: node_modules/@sendbird/uikit-react/types/modules/GroupChannel/context/types.d.ts (channelUrl, onBackClick, onChatHeaderActionClick)
// source: node_modules/@sendbird/uikit-react/types/modules/ChannelSettings/context/types.d.ts (channelUrl, onCloseClick, onLeaveChannel)
import { useCallback, useState, type ReactNode } from 'react';
import { ConnectionState } from '@sendbird/chat';
import { GroupChannelList } from '@sendbird/uikit-react/GroupChannelList';
import { GroupChannel } from '@sendbird/uikit-react/GroupChannel';
import ChannelSettings from '@sendbird/uikit-react/ChannelSettings';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';
import { useConnectionState } from '@sendbird/uikit-react/hooks/useConnectionState';
import { signOut } from '@/lib/client/session';
import { ChatterlyLogo } from './ChatterlyLogo';
import { NewChatDialog } from './NewChatDialog';
import { useNarrowScreen } from './media';
import { CHANNEL_LIST_QUERY_PARAMS } from './uikit-config';

export function ChatHome({ userId, connectError }: { userId: string; connectError: string | null }) {
  const { stores } = useSendbirdStateContext();
  // True once the provider has connected this user; the UIKit screens mount after that.
  const ready = stores.sdkStore.initialized;
  const narrow = useNarrowScreen();
  const [channelUrl, setChannelUrl] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const openChannel = useCallback((url: string | null) => {
    setChannelUrl(url);
    setInfoOpen(false);
  }, []);
  const closeNewChat = useCallback(() => setNewChatOpen(false), []);
  const onCreated = useCallback(
    (url: string) => {
      setNewChatOpen(false);
      openChannel(url);
    },
    [openChannel],
  );
  const onSignOut = useCallback(() => {
    setSigningOut(true);
    void signOut();
  }, []);

  const header = (
    <ChatListHeader
      userId={userId}
      status={ready ? <LiveConnectionStatus /> : <ConnectionStatusText state={connectError ? ConnectionState.CLOSED : ConnectionState.CONNECTING} />}
      onNewChat={() => setNewChatOpen(true)}
      onSignOut={onSignOut}
      disabled={!ready || signingOut}
    />
  );

  return (
    <div className="chatterly-shell flex h-dvh w-full overflow-hidden bg-surface text-ink">
      <section
        data-testid="sb_channel_list"
        aria-label="Chats"
        className={`${channelUrl ? 'hidden md:flex' : 'flex'} h-full w-full min-w-0 flex-col border-line bg-panel md:w-[360px] md:shrink-0 md:border-r`}
      >
        {connectError && (
          <div className="flex items-center gap-3 bg-accent/10 px-4 py-2 text-sm text-accent" role="alert">
            <span className="flex-1">{connectError}</span>
            <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        )}
        {ready ? (
          <div className="min-h-0 flex-1">
            <GroupChannelList
              selectedChannelUrl={channelUrl ?? undefined}
              // On a phone the list opens first: auto-selecting a chat would hide the list right after
              // sign-in and again after every back tap.
              disableAutoSelect={narrow}
              onChannelSelect={(channel) => openChannel(channel?.url ?? null)}
              onChannelCreated={(channel) => openChannel(channel.url)}
              channelListQueryParams={CHANNEL_LIST_QUERY_PARAMS}
              renderHeader={() => header}
              renderPlaceHolderEmptyList={() => <EmptyChatList onNewChat={() => setNewChatOpen(true)} />}
            />
          </div>
        ) : (
          <>
            <div className="h-16 shrink-0">{header}</div>
            <p className="px-4 py-6 text-sm text-muted">{connectError ? 'Not connected.' : 'Connecting to Sendbird…'}</p>
          </>
        )}
      </section>

      <main className={`${channelUrl ? 'flex' : 'hidden md:flex'} h-full min-w-0 flex-1 flex-col`}>
        {ready && channelUrl ? (
          <GroupChannel
            channelUrl={channelUrl}
            onBackClick={() => openChannel(null)}
            onChatHeaderActionClick={() => setInfoOpen(true)}
          />
        ) : (
          <NoChatSelected onNewChat={ready ? () => setNewChatOpen(true) : undefined} />
        )}
      </main>

      {ready && channelUrl && infoOpen && (
        <aside
          aria-label="Chat info"
          className="fixed inset-0 z-[150] bg-panel md:static md:z-auto md:h-full md:w-[320px] md:shrink-0 md:border-l md:border-line"
        >
          <ChannelSettings
            channelUrl={channelUrl}
            onCloseClick={() => setInfoOpen(false)}
            onLeaveChannel={() => openChannel(null)}
          />
        </aside>
      )}

      {newChatOpen && <NewChatDialog currentUserId={userId} onClose={closeNewChat} onCreated={onCreated} />}

      {signingOut && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-surface/90 text-sm text-muted" role="status">
          Signing out…
        </div>
      )}
    </div>
  );
}

function ChatListHeader({
  userId,
  status,
  onNewChat,
  onSignOut,
  disabled,
}: {
  userId: string;
  status: ReactNode;
  onNewChat: () => void;
  onSignOut: () => void;
  disabled: boolean;
}) {
  return (
    <header className="flex h-16 w-full items-center gap-3 bg-header px-4 text-on-header">
      <ChatterlyLogo size={36} tone="header" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-semibold leading-tight">Chatterly</p>
        <p className="truncate text-xs text-on-header-muted">
          {userId} · {status}
        </p>
      </div>
      <button
        type="button"
        onClick={onNewChat}
        disabled={disabled}
        aria-label="New chat"
        title="New chat"
        className="flex h-10 w-10 items-center justify-center rounded-full text-on-header transition hover:bg-on-header/15 disabled:opacity-40"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>
      <button
        type="button"
        data-testid="sb_logout_button"
        onClick={onSignOut}
        className="rounded-full px-3 py-2 text-sm font-medium text-on-header-muted transition hover:bg-on-header/15 hover:text-on-header"
      >
        Sign out
      </button>
    </header>
  );
}

// Mounted only after the provider connected, so the hook starts from the connected instance's state.
function LiveConnectionStatus() {
  return <ConnectionStatusText state={useConnectionState()} />;
}

function ConnectionStatusText({ state }: { state: ConnectionState }) {
  const text = state === ConnectionState.OPEN ? 'Online' : state === ConnectionState.CONNECTING ? 'Connecting…' : 'Offline';
  return (
    <span role="status" data-testid="sb_connection_status" data-state={state}>
      {text}
    </span>
  );
}

function EmptyChatList({ onNewChat }: { onNewChat: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-sm text-muted">
      <p>No chats yet.</p>
      <button type="button" onClick={onNewChat} className="rounded-full bg-brand px-4 py-2 font-semibold text-on-brand hover:bg-brand-strong">
        Start a chat
      </button>
    </div>
  );
}

function NoChatSelected({ onNewChat }: { onNewChat?: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 border-line px-6 text-center text-muted">
      <ChatterlyLogo size={72} />
      <p className="max-w-xs text-sm">Pick a chat on the left, or start a new one-to-one or group chat.</p>
      {onNewChat && (
        <button type="button" onClick={onNewChat} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-strong">
          New chat
        </button>
      )}
    </div>
  );
}
