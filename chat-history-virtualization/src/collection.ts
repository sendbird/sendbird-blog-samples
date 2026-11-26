import { MessageCollectionInitPolicy, MessageFilter } from '@sendbird/chat/groupChannel';
import type { MessageCollection, MessageCollectionParams } from '@sendbird/chat/groupChannel';
import type { BaseMessage } from '@sendbird/chat/message';

export type Collection = Pick<MessageCollection, 'initialize' | 'hasPrevious' | 'loadPrevious' | 'dispose'>;
export type HistoryChannel = { createMessageCollection(params: MessageCollectionParams): Collection };

export type HistoryRow = { id: number; body: string; time: number };

export function textRows(messages: BaseMessage[]): HistoryRow[] {
  return messages.filter((message) => message.isUserMessage()).map((message) => ({
    id: message.messageId,
    body: message.message,
    time: message.createdAt,
  }));
}

// A connected Sendbird GroupChannel satisfies HistoryChannel using its public API.
export function createHistory(channel: HistoryChannel, previousPageSize: number) {
  const collection = channel.createMessageCollection({
    filter: new MessageFilter(),
    startingPoint: Date.now(),
    prevResultLimit: previousPageSize,
  });
  return {
    initialize(page: (rows: HistoryRow[], hasPrevious: boolean) => void, error: (message: string) => void) {
      collection.initialize(MessageCollectionInitPolicy.CACHE_AND_REPLACE_BY_API)
        .onCacheResult((failure, messages) => {
          if (!failure && messages?.length) page(textRows(messages), false);
        })
        .onApiResult((failure, messages) => {
          if (failure) {
            error('Unable to load chat history');
            return;
          }
          page(textRows(messages ?? []), collection.hasPrevious);
        });
    },
    async older() {
      if (!collection.hasPrevious) return { rows: [], hasPrevious: false };
      const messages = await collection.loadPrevious();
      return { rows: textRows(messages), hasPrevious: collection.hasPrevious };
    },
    dispose() { collection.dispose(); },
  };
}
