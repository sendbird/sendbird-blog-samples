// source: @sendbird/chat 4.22.13 shipped type declarations (lib/__definition.d.ts,
// verified 2026-09-29) — GroupChannel.createMessageCollection, MessageCollection
// (initialize/onCacheResult/onApiResult/setMessageCollectionHandler/loadPrevious/
// loadNext/hasPrevious/hasNext), BaseMessage.messageId (:853), MessagePrototype.createdAt (:2823),
// SendableMessage.reqId (:4218), MessagePrototype.isUserMessage/isFileMessage/
// isMultipleFilesMessage/isAdminMessage (:2842/:2847/:2852/:2857), BaseMessage.message (:884),
// SendableMessage.sender (:4217), User.userId/nickname (:5182/:5185), GroupChannel.sendUserMessage
// (:2103), MessageRequestHandler onPending/onFailed/onSucceeded (:2882/:2889/:2896),
// FailedMessageHandler (:1627). Re-checked against the installed @sendbird/chat 4.22.17
// (BaseMessageCollectionParams prevResultLimit/nextResultLimit :1064-1065, onHugeGapDetected :1054,
// GroupChannelFilter customTypesFilter :5698, GroupChannelCollection.dispose :5527).
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/local-caching/using-message-collection/message-collection
// source: https://github.com/sendbird/sendbird-chat-sample-react/blob/main/src/samples/BasicGroupChannelSample.js
// the onCacheResult/onApiResult array order is not documented, so every batch is
// sorted by createdAt here instead of rendered as it arrives.
// (Spliced from the plugin's templates/js/react/chat GroupChannelList.tsx and GroupChannelMessages.tsx.)
import {
  type GroupChannel,
  GroupChannelFilter,
  GroupChannelListOrder,
  type SendbirdGroupChat,
} from "@sendbird/chat/groupChannel";
import { type BaseMessage, SendingStatus } from "@sendbird/chat/message";

import { PRODUCT_CHAT_CUSTOM_TYPE } from "@/lib/chat/config";

// The signed-in user's product conversations, newest activity first.
export function createChannelListCollection(sb: SendbirdGroupChat) {
  const filter = new GroupChannelFilter();
  filter.customTypesFilter = [PRODUCT_CHAT_CUSTOM_TYPE];
  return sb.groupChannel.createGroupChannelCollection({
    filter,
    order: GroupChannelListOrder.LATEST_LAST_MESSAGE,
    limit: 20,
  });
}

// Loads from `startingPoint` (now = the latest messages) back in time; older pages come
// from loadPrevious().
export function createMessageListCollection(channel: GroupChannel, startingPoint = Date.now()) {
  return channel.createMessageCollection({
    startingPoint,
    prevResultLimit: 30,
    nextResultLimit: 30,
  });
}

// The request ID of a user, file, or multiple-files message ('' for an admin message).
export function requestIdOf(message: BaseMessage): string {
  return message.isUserMessage() || message.isFileMessage() || message.isMultipleFilesMessage() ? message.reqId : "";
}

// A pending message and its sent copy share reqId; other messages match by messageId.
export function sameMessage(a: BaseMessage, b: BaseMessage): boolean {
  const ra = requestIdOf(a);
  const rb = requestIdOf(b);
  if (ra && rb) return ra === rb;
  return a.messageId === b.messageId;
}

// The React `key` for a message row; stays the same when the sent copy replaces the pending one.
export function messageKey(message: BaseMessage): string {
  const reqId = requestIdOf(message);
  return reqId ? `req-${reqId}` : `id-${message.messageId}`;
}

// What one message row shows, read through the declared types.
export function messageRow(message: BaseMessage, myUserId: string | undefined) {
  const sendable = message.isUserMessage() || message.isFileMessage() || message.isMultipleFilesMessage();
  const sender = sendable ? message.sender : null;
  return {
    key: messageKey(message),
    text: message.message,
    senderName: sender ? sender.nickname || sender.userId : "",
    mine: !!sender && sender.userId === myUserId,
    isAdmin: message.isAdminMessage(),
    pending: sendable && message.sendingStatus === SendingStatus.PENDING,
    failed: sendable && message.sendingStatus === SendingStatus.FAILED,
  };
}

// Every batch goes through here: replace matching rows, then oldest first.
export function mergeMessages(current: BaseMessage[], incoming: BaseMessage[]): BaseMessage[] {
  const kept = current.filter((m) => !incoming.some((n) => sameMessage(m, n)));
  return [...kept, ...incoming].sort((a, b) => a.createdAt - b.createdAt);
}

export function removeMessages(current: BaseMessage[], removed: BaseMessage[]): BaseMessage[] {
  return current.filter((m) => !removed.some((d) => sameMessage(m, d)));
}
