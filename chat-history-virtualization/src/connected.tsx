import type { GroupChannel } from '@sendbird/chat/groupChannel';
import { HistoryView } from './history-view';

// Keep this client component mounted only after the app has an authenticated GroupChannel.
export function ConnectedHistory({ channel }: { channel: GroupChannel }) {
  return <HistoryView key={channel.url} channel={channel} />;
}
