// Values handed to SendbirdProvider and GroupChannelList. They are module constants on purpose: the
// provider re-applies colorSet whenever the object identity changes.
//
// source: https://sendbird.com/docs/chat/uikit/v3/react/theme-and-style-resources/color-resources (colorSet: UIKit CSS variable names; secondary colors the read receipt icons)
// source: https://sendbird.com/docs/chat/uikit/v3/react/theme-and-style-resources/theme-resources (dark theme backgrounds are Background-400 to Background-700)
// source: node_modules/@sendbird/uikit-react/SendbirdProvider.js (installed 3.20.1: DEFAULT_COLOR_SET has --sendbird-dark-background-400 to -700; colorSet is merged over it)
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

// Chatterly's palette for UIKit, the same shades as app/globals.css. Primary (green): buttons, icons,
// links, the send button, unread badges, and the selected chat. Secondary (blue): the check marks of
// read messages (light: secondary-300, dark: secondary-200); UIKit also uses it for broadcast-channel
// and form-message icons, which Chatterly doesn't show. Dark background: green-tinted dark surfaces.
// The headers, the chat background, and the message bubbles are styled in chatterly-uikit.css.
export const CHATTERLY_COLOR_SET: SendbirdProviderProps['colorSet'] = {
  '--sendbird-light-primary-500': '#06402f',
  '--sendbird-light-primary-400': '#0a5641',
  '--sendbird-light-primary-300': '#0e6b52',
  '--sendbird-light-primary-200': '#73c7a4',
  '--sendbird-light-primary-100': '#d9f1e6',
  '--sendbird-light-secondary-500': '#0d4f8f',
  '--sendbird-light-secondary-400': '#1463b0',
  '--sendbird-light-secondary-300': '#1a76cf',
  '--sendbird-light-secondary-200': '#66adf0',
  '--sendbird-light-secondary-100': '#d3e8fc',
  '--sendbird-dark-primary-500': '#0f4a37',
  '--sendbird-dark-primary-400': '#1b6a50',
  '--sendbird-dark-primary-300': '#34b382',
  '--sendbird-dark-primary-200': '#5fd0a2',
  '--sendbird-dark-primary-100': '#c9f2df',
  '--sendbird-dark-secondary-500': '#0f4f8c',
  '--sendbird-dark-secondary-400': '#1b6fbf',
  '--sendbird-dark-secondary-300': '#3a8fe0',
  '--sendbird-dark-secondary-200': '#66b0f4',
  '--sendbird-dark-secondary-100': '#d3e8fc',
  '--sendbird-dark-background-700': '#060c0a',
  '--sendbird-dark-background-600': '#121c19',
  '--sendbird-dark-background-500': '#1d2a26',
  '--sendbird-dark-background-400': '#283833',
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
