import { useSyncExternalStore } from 'react';
import { NARROW_SCREEN_QUERY } from './uikit-config';

// Media queries as external stores: React reads the current match while rendering and re-renders when
// it changes, and the listener is removed when the component unmounts.
function mediaQueryStore(query: string) {
  return {
    subscribe(onChange: () => void): () => void {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    getSnapshot(): boolean {
      return window.matchMedia(query).matches;
    },
  };
}

const narrowScreen = mediaQueryStore(NARROW_SCREEN_QUERY);
const darkScheme = mediaQueryStore('(prefers-color-scheme: dark)');

function noMatchOnServer(): boolean {
  return false;
}

/** True on phones: the layout shows one pane at a time. */
export function useNarrowScreen(): boolean {
  return useSyncExternalStore(narrowScreen.subscribe, narrowScreen.getSnapshot, noMatchOnServer);
}

/** The device's light or dark setting, for UIKit's theme. */
export function useSystemTheme(): 'light' | 'dark' {
  return useSyncExternalStore(darkScheme.subscribe, darkScheme.getSnapshot, noMatchOnServer) ? 'dark' : 'light';
}
