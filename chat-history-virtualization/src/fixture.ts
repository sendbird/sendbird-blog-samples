import type { BaseMessage } from '@sendbird/chat/message';
import type { Collection, HistoryChannel } from './collection';

type Initialize = ReturnType<Collection['initialize']>;
type ApiCallback = Parameters<Initialize['onApiResult']>[0];

function syntheticMessage(id: number): BaseMessage {
  return {
    messageId: id,
    message: `Message ${id}${id % 3 === 0 ? ' · A longer line exercises rows that wrap on narrow screens.' : ''}`,
    createdAt: Date.UTC(2026, 9, 1) + id * 60_000,
    isUserMessage: () => true,
  } as unknown as BaseMessage;
}

export function fixtureChannel(
  onLifecycle: (event: 'created' | 'disposed') => void,
  simulateLoadErrors = false,
): HistoryChannel {
  let failInitial = simulateLoadErrors;
  let failOlder = simulateLoadErrors;
  return {
    createMessageCollection() {
      onLifecycle('created');
      let oldest = 1001;
      let disposed = false;
      const api: BaseMessage[] = Array.from({ length: 1000 }, (_, index) => syntheticMessage(index + oldest));
      return {
        initialize() {
          const handler: Initialize = {
            onCacheResult() { return handler; },
            onApiResult(cb: ApiCallback) {
              setTimeout(() => {
                if (disposed) return;
                if (failInitial) {
                  failInitial = false;
                  cb(new Error('Synthetic initial history load failure'), null);
                } else {
                  cb(null, api);
                }
              }, 20);
              return handler;
            },
          };
          return handler;
        },
        get hasPrevious() { return oldest > 961; },
        async loadPrevious() {
          await new Promise((resolve) => setTimeout(resolve, 50));
          if (failOlder) {
            failOlder = false;
            throw new Error('Synthetic older page failure');
          }
          oldest -= 20;
          return Array.from({ length: 20 }, (_, index) => syntheticMessage(oldest + index))
            .concat(syntheticMessage(oldest + 20)); // Page overlap exercises stable ID de-duplication.
        },
        dispose() { disposed = true; onLifecycle('disposed'); },
      };
    },
  };
}
