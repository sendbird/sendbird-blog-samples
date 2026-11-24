// Values handed to SendbirdProvider and GroupChannelList. They are module constants on purpose: the
// provider re-applies colorSet whenever the object identity changes.
//
// source: https://sendbird.com/docs/chat/uikit/v3/react/theme-and-style-resources/color-resources (colorSet: UIKit CSS variable names)
// source: https://sendbird.com/docs/chat/uikit/v3/react/features/voice-message (uikitOptions.groupChannel.enableVoiceMessage)
// source: https://sendbird.com/docs/chat/uikit/v3/react/features/typing-indicator (groupChannel.enableTypingIndicator, typingIndicatorTypes; groupChannelList.enableTypingIndicator)
// source: https://sendbird.com/docs/chat/uikit/v3/react/features/delivery-receipt (groupChannelList.enableMessageReceiptStatus)
// source: https://sendbird.com/docs/chat/uikit/v3/react/features/reactions (reactions; needs the application's reaction setting)
// source: node_modules/@sendbird/uikit-react/types/lib/Sendbird/types.d.ts (SendbirdProviderProps: colorSet, stringSet, breakpoint, uikitOptions)
// source: node_modules/@sendbird/uikit-tools/dist/types/uikitConfiguration/types.d.ts (enableReactions, enableVoiceMessage, typingIndicatorTypes: Set<'text' | 'bubble'>, enableMessageReceiptStatus)
// source: node_modules/@sendbird/uikit-react/types/modules/GroupChannelList/context/GroupChannelListProvider.d.ts (channelListQueryParams)
import type { SendbirdProviderProps } from '@sendbird/uikit-react/SendbirdProvider';
import type { GroupChannelListProps } from '@sendbird/uikit-react/GroupChannelList';

// Phone layout at this width and below: one pane at a time. UIKit turns on its mobile mode (the
// conversation header's back button, touch menus) when `(max-width: 767px)` matches; the layout's
// two-pane breakpoint (Tailwind `md:`, 768px and up) starts right above it.
// source: https://github.com/sendbird/sendbird-uikit-react/blob/v3.20.1/src/lib/MediaQueryContext.tsx#L42-L70
export const CHATTERLY_BREAKPOINT = '767px';
export const NARROW_SCREEN_QUERY = `(max-width: ${CHATTERLY_BREAKPOINT})`;

// Chatterly's palette: indigo for the brand (buttons, your own message bubbles) and coral for
// accents (read receipts, default avatars). Light and dark variants, so both themes match.
export const CHATTERLY_COLOR_SET: SendbirdProviderProps['colorSet'] = {
  '--sendbird-light-primary-500': '#25308a',
  '--sendbird-light-primary-400': '#3442b5',
  '--sendbird-light-primary-300': '#4353d6',
  '--sendbird-light-primary-200': '#a9b1f7',
  '--sendbird-light-primary-100': '#e3e6ff',
  '--sendbird-light-secondary-500': '#96301b',
  '--sendbird-light-secondary-400': '#c54227',
  '--sendbird-light-secondary-300': '#e8573a',
  '--sendbird-light-secondary-200': '#ffa98f',
  '--sendbird-light-secondary-100': '#ffe3da',
  '--sendbird-dark-primary-500': '#25308a',
  '--sendbird-dark-primary-400': '#3442b5',
  '--sendbird-dark-primary-300': '#6672e8',
  '--sendbird-dark-primary-200': '#8f99ff',
  '--sendbird-dark-primary-100': '#c9ceff',
  '--sendbird-dark-secondary-500': '#96301b',
  '--sendbird-dark-secondary-400': '#c54227',
  '--sendbird-dark-secondary-300': '#e8573a',
  '--sendbird-dark-secondary-200': '#ff8a6e',
  '--sendbird-dark-secondary-100': '#ffc7b8',
};

export const CHATTERLY_STRING_SET: SendbirdProviderProps['stringSet'] = {
  MESSAGE_INPUT__PLACE_HOLDER: 'Message',
};

// Code values win over the UIKit settings in the Sendbird Dashboard.
// source: node_modules/@sendbird/uikit-tools/dist/esm/uikitConfiguration/internal/updators/updateGroupChannelConfigs.js (remote value first, then the local one)
export const CHATTERLY_UIKIT_OPTIONS: SendbirdProviderProps['uikitOptions'] = {
  groupChannel: {
    // Typing indicators in the conversation: "… is typing" by the input and a bubble in the message list.
    enableTypingIndicator: true,
    typingIndicatorTypes: new Set<'text' | 'bubble'>(['text', 'bubble']),
    // Emoji reactions on messages (UIKit's default is on; set here so it is visible).
    enableReactions: true,
    // The microphone button and voice message playback (UIKit's default is off).
    enableVoiceMessage: true,
  },
  groupChannelList: {
    // "… is typing" and read or delivered ticks in the chat list (both off by default).
    enableTypingIndicator: true,
    enableMessageReceiptStatus: true,
  },
};

// Show a chat as soon as it is created, before anyone has written in it (UIKit's default hides empty chats).
// source: node_modules/@sendbird/uikit-tools/dist/esm/constants/sbuConstants.js (defaultIncludeEmpty: false)
export const CHANNEL_LIST_QUERY_PARAMS: GroupChannelListProps['channelListQueryParams'] = { includeEmpty: true };
