"use client";

// Chat widget on every page: the signed-in user's product conversations and the open one,
// updated in real time. Built on the Sendbird Chat SDK (no UIKit).
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/local-caching/using-message-collection/message-collection
//   (MessageCollection initialize / handlers / loadPrevious / dispose; on onHugeGapDetected,
//   dispose the collection and create a new one)
// source: node_modules/@sendbird/chat/lib/__definition.d.ts (installed 4.22.17) — GroupChannelCollection
//   loadMore (:5380), channels (:5370), hasMore, setGroupChannelCollectionHandler, dispose (:5527);
//   MessageCollection setMessageCollectionHandler (:2588), onHugeGapDetected (:1054), hasPrevious,
//   loadPrevious, MessageCollectionInitPolicy (:2622); GroupChannel markAsRead (:2152),
//   unreadMessageCount (:1699), members (:1691), lastMessage (:1940)
// source: .sendbird-client/cache/chat/api-surface.md (class GroupChannel: lastMessage, members,
//   unreadMessageCount, markAsRead, sendUserMessage)
import Link from "next/link";
import { type FormEvent, type UIEvent, useCallback, useEffect, useRef, useState } from "react";

import {
  type GroupChannel,
  type GroupChannelCollection,
  MessageCollectionInitPolicy,
  type MessageCollection,
} from "@sendbird/chat/groupChannel";
import type { BaseMessage } from "@sendbird/chat/message";

import { parseProductChatData } from "@/lib/chat/config";

import {
  getSendbird,
  setChatOpen,
  showConversation,
  startChat,
  stopChat,
  useChatState,
} from "./chat-client";
import {
  createChannelListCollection,
  createMessageListCollection,
  mergeMessages,
  messageRow,
  removeMessages,
} from "./messages";

type ChatUser = { id: string; name: string };

export function ChatWidget({ user }: { user: ChatUser }) {
  const chat = useChatState();
  const [unreadTotal, setUnreadTotal] = useState(0);

  // Connect once for this user; the layout keeps this component mounted across pages.
  // Unmounting (the user logged out) closes the connection.
  useEffect(() => {
    startChat(user.id);
    return () => {
      void stopChat();
    };
  }, [user.id]);

  const connected = chat.status === "connected" && chat.userId === user.id;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2">
      <section
        aria-label="Chat"
        className={`${chat.open ? "flex" : "hidden"} h-[32rem] max-h-[80vh] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl`}
      >
        <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-2">
          <h2 className="font-semibold">Messages</h2>
          <button
            type="button"
            onClick={() => setChatOpen(false)}
            className="text-sm text-zinc-500 hover:text-zinc-800"
            aria-label="Close chat"
          >
            ✕
          </button>
        </header>

        {chat.status === "connecting" && <p className="p-4 text-sm text-zinc-500">Connecting…</p>}
        {chat.status === "error" && (
          <p role="alert" className="p-4 text-sm text-red-700">
            {chat.error}
          </p>
        )}

        {connected && (
          <div className="relative min-h-0 flex-1">
            <ChannelList
              myUserId={user.id}
              hidden={!!chat.activeChannel}
              onUnreadTotal={setUnreadTotal}
            />
            {chat.activeChannel && (
              <Conversation
                key={chat.activeChannel.url}
                channel={chat.activeChannel}
                myUserId={user.id}
                visible={chat.open}
              />
            )}
          </div>
        )}
      </section>

      <button
        type="button"
        data-testid="sb_open_channels"
        onClick={() => setChatOpen(!chat.open)}
        className="relative rounded-full bg-emerald-700 px-5 py-3 font-medium text-white shadow-lg hover:bg-emerald-800"
      >
        {chat.open ? "Hide chat" : "Chat"}
        {connected && unreadTotal > 0 && (
          <span
            aria-label={`${unreadTotal} unread`}
            className="absolute -top-1 -right-1 min-w-5 rounded-full bg-red-600 px-1.5 text-center text-xs leading-5"
          >
            {unreadTotal > 99 ? "99+" : unreadTotal}
          </span>
        )}
      </button>
    </div>
  );
}

function otherMember(channel: GroupChannel, myUserId: string) {
  const other = channel.members.find((member) => member.userId !== myUserId);
  return other ? other.nickname || other.userId : "";
}

function ChannelList({
  myUserId,
  hidden,
  onUnreadTotal,
}: {
  myUserId: string;
  hidden: boolean;
  onUnreadTotal: (total: number) => void;
}) {
  const [channels, setChannels] = useState<GroupChannel[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const collectionRef = useRef<GroupChannelCollection | null>(null);
  const loadingRef = useRef(false);
  const listRef = useRef<HTMLUListElement | null>(null);

  // One live collection while connected: new conversations and new messages arrive through
  // its handler, so sellers see new questions without reloading.
  useEffect(() => {
    const collection = createChannelListCollection(getSendbird());
    collectionRef.current = collection;
    let disposed = false;
    const sync = () => {
      if (disposed) return;
      const list = [...collection.channels];
      setChannels(list);
      setHasMore(collection.hasMore);
      onUnreadTotal(list.reduce((sum, channel) => sum + channel.unreadMessageCount, 0));
    };
    collection.setGroupChannelCollectionHandler({
      onChannelsAdded: sync,
      onChannelsUpdated: sync,
      onChannelsDeleted: sync,
    });
    loadingRef.current = true;
    collection
      .loadMore()
      .then(sync)
      .catch(() => {
        if (!disposed) setError("Could not load conversations.");
      })
      .finally(() => {
        loadingRef.current = false;
        if (!disposed) setLoaded(true);
      });
    return () => {
      disposed = true;
      collection.dispose();
      collectionRef.current = null;
    };
  }, [onUnreadTotal]);

  const loadMore = useCallback(async () => {
    const collection = collectionRef.current;
    if (!collection || loadingRef.current || !collection.hasMore) return;
    loadingRef.current = true;
    try {
      await collection.loadMore();
      if (collectionRef.current === collection) {
        setChannels([...collection.channels]);
        setHasMore(collection.hasMore);
      }
    } catch {
      setError("Could not load more conversations.");
    } finally {
      loadingRef.current = false;
    }
  }, []);

  // Load the next page when the user scrolls near the end of the list.
  const onScroll = (event: UIEvent<HTMLUListElement>) => {
    const el = event.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 48) void loadMore();
  };

  // If a page does not fill the list, there is nothing to scroll: load the next page now.
  useEffect(() => {
    const el = listRef.current;
    if (!hidden && el && hasMore && el.scrollHeight <= el.clientHeight) void loadMore();
  }, [channels, hasMore, hidden, loadMore]);

  return (
    <ul
      ref={listRef}
      data-testid="sb_channel_list"
      aria-label="Conversations"
      onScroll={onScroll}
      className={`${hidden ? "hidden" : ""} h-full divide-y divide-zinc-100 overflow-y-auto`}
    >
      {error && (
        <li role="alert" className="p-4 text-sm text-red-700">
          {error}
        </li>
      )}
      {loaded && channels.length === 0 && !error && (
        <li className="p-4 text-sm text-zinc-500">No conversations yet. Ask a seller about a product.</li>
      )}
      {channels.map((channel) => {
        const product = parseProductChatData(channel.data);
        const role = product?.sellerId === myUserId ? "Buyer" : "Seller";
        return (
          <li key={channel.url}>
            <button
              type="button"
              data-testid="sb_channel_item"
              onClick={() => showConversation(channel)}
              className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-zinc-50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{channel.name}</span>
                <span className="block truncate text-xs text-zinc-500">
                  {role}: {otherMember(channel, myUserId)}
                </span>
                <span className="block truncate text-sm text-zinc-600">{channel.lastMessage?.message ?? ""}</span>
              </span>
              {channel.unreadMessageCount > 0 && (
                <span className="rounded-full bg-emerald-700 px-2 text-xs leading-5 text-white">
                  {channel.unreadMessageCount}
                </span>
              )}
            </button>
          </li>
        );
      })}
      {hasMore && <li className="p-3 text-center text-xs text-zinc-400">Loading more…</li>}
    </ul>
  );
}

function Conversation({ channel, myUserId, visible }: { channel: GroupChannel; myUserId: string; visible: boolean }) {
  // Bumped when the SDK reports a huge gap: the message pane remounts from the latest messages.
  const [epoch, setEpoch] = useState(0);
  const onHugeGap = useCallback(() => setEpoch((value) => value + 1), []);
  const product = parseProductChatData(channel.data);

  return (
    <div className="absolute inset-0 flex flex-col bg-white">
      <div className="flex items-center gap-2 border-b border-zinc-200 px-3 py-2">
        <button
          type="button"
          onClick={() => showConversation(null)}
          className="text-sm text-emerald-700 hover:underline"
        >
          ← All
        </button>
        <div className="min-w-0 flex-1">
          {product ? (
            <Link href={`/products/${product.productId}`} className="block truncate font-medium hover:underline">
              {channel.name}
            </Link>
          ) : (
            <span className="block truncate font-medium">{channel.name}</span>
          )}
          <span className="block truncate text-xs text-zinc-500">with {otherMember(channel, myUserId)}</span>
        </div>
      </div>
      <MessagePane
        key={epoch}
        channel={channel}
        myUserId={myUserId}
        visible={visible}
        reopenedAfterGap={epoch > 0}
        onHugeGap={onHugeGap}
      />
    </div>
  );
}

function MessagePane({
  channel,
  myUserId,
  visible,
  reopenedAfterGap,
  onHugeGap,
}: {
  channel: GroupChannel;
  myUserId: string;
  visible: boolean;
  reopenedAfterGap: boolean;
  onHugeGap: () => void;
}) {
  const [messages, setMessages] = useState<BaseMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const collectionRef = useRef<MessageCollection | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);
  const stickToBottomRef = useRef(true);
  const visibleRef = useRef(visible);

  useEffect(() => {
    visibleRef.current = visible;
    if (visible) channel.markAsRead().catch(() => undefined);
  }, [visible, channel]);

  // One message collection per mount, from the latest messages. Without local caching the
  // collection still keeps the list live; when the SDK cannot fill the missed messages it
  // calls onHugeGapDetected, and the parent remounts this pane from the latest messages.
  useEffect(() => {
    const collection = createMessageListCollection(channel);
    collectionRef.current = collection;
    let disposed = false;

    collection.setMessageCollectionHandler({
      onMessagesAdded: (_context, _channel, added) => {
        if (disposed) return;
        setMessages((current) => mergeMessages(current, added));
        if (visibleRef.current) channel.markAsRead().catch(() => undefined);
      },
      onMessagesUpdated: (_context, _channel, updated) => {
        if (!disposed) setMessages((current) => mergeMessages(current, updated));
      },
      onMessagesDeleted: (_context, _channel, _messageIds, deleted) => {
        if (!disposed) setMessages((current) => removeMessages(current, deleted));
      },
      onHugeGapDetected: () => {
        if (!disposed) onHugeGap();
      },
    });

    collection
      .initialize(MessageCollectionInitPolicy.CACHE_AND_REPLACE_BY_API)
      .onCacheResult((_err, cached) => {
        if (!disposed && cached && cached.length > 0) setMessages(mergeMessages([], cached));
      })
      .onApiResult((err, fromApi) => {
        if (disposed) return;
        if (err) setError("Could not load messages.");
        if (fromApi) setMessages(mergeMessages([], fromApi));
        setHasPrevious(collection.hasPrevious);
        setLoading(false);
      });

    return () => {
      disposed = true;
      collection.dispose();
      collectionRef.current = null;
    };
  }, [channel, onHugeGap]);

  // Keep the newest message in view unless the user scrolled up to read older ones.
  useEffect(() => {
    const el = listRef.current;
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const loadOlder = async () => {
    const collection = collectionRef.current;
    if (!collection || loadingOlder || !collection.hasPrevious) return;
    setLoadingOlder(true);
    stickToBottomRef.current = false;
    try {
      const older = await collection.loadPrevious();
      if (collectionRef.current !== collection) return;
      setMessages((current) => mergeMessages(current, older));
      setHasPrevious(collection.hasPrevious);
    } catch {
      setError("Could not load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  };

  const onScroll = (event: UIEvent<HTMLOListElement>) => {
    const el = event.currentTarget;
    stickToBottomRef.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
  };

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    stickToBottomRef.current = true;
    const merge = (message: BaseMessage | null) => {
      if (message && collectionRef.current) setMessages((current) => mergeMessages(current, [message]));
    };
    channel
      .sendUserMessage({ message: text })
      .onPending(merge)
      .onSucceeded(merge)
      .onFailed((_error, message) => {
        merge(message);
        setError("A message could not be sent.");
      });
  };

  return (
    <>
      <ol
        ref={listRef}
        data-testid="sb_message_list"
        aria-label="Messages"
        onScroll={onScroll}
        className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3"
      >
        {reopenedAfterGap && (
          <li className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">
            You were offline for a while, so the conversation was reloaded from the latest messages. Load older
            messages to see what you missed.
          </li>
        )}
        {hasPrevious && (
          <li className="text-center">
            <button
              type="button"
              onClick={() => void loadOlder()}
              disabled={loadingOlder}
              className="text-xs text-emerald-700 hover:underline disabled:text-zinc-400"
            >
              {loadingOlder ? "Loading…" : "Load older messages"}
            </button>
          </li>
        )}
        {loading && <li className="text-sm text-zinc-500">Loading messages…</li>}
        {!loading && messages.length === 0 && (
          <li className="text-sm text-zinc-500">No messages yet. Say hello.</li>
        )}
        {messages.map((message) => {
          const row = messageRow(message, myUserId);
          if (row.isAdmin) {
            return (
              <li key={row.key} className="text-center text-xs text-zinc-500">
                {row.text}
              </li>
            );
          }
          return (
            <li key={row.key} className={`flex flex-col ${row.mine ? "items-end" : "items-start"}`}>
              {!row.mine && <span className="text-xs text-zinc-500">{row.senderName}</span>}
              <span
                className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-sm break-words whitespace-pre-wrap ${
                  row.mine ? "bg-emerald-700 text-white" : "bg-zinc-100 text-zinc-900"
                } ${row.pending ? "opacity-60" : ""}`}
              >
                {row.text}
              </span>
              {row.failed && <span className="text-xs text-red-700">Not sent</span>}
            </li>
          );
        })}
      </ol>
      {error && (
        <p role="alert" className="px-3 pb-1 text-xs text-red-700">
          {error}
        </p>
      )}
      <form onSubmit={send} className="flex gap-2 border-t border-zinc-200 p-2">
        <input
          data-testid="sb_message_input"
          aria-label="Message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Write a message"
          className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
        />
        <button
          type="submit"
          data-testid="sb_send_button"
          disabled={!draft.trim()}
          className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:bg-zinc-300"
        >
          Send
        </button>
      </form>
    </>
  );
}
