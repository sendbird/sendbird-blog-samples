'use client';

import dynamic from 'next/dynamic';
import { SplashScreen } from './SplashScreen';

// Sendbird UIKit runs only in the browser, so Chatterly's chat code is loaded on the client only:
// the server renders the splash screen, and the Sendbird SDK is never imported or initialized during
// server rendering. `ssr: false` is allowed only in a Client Component like this one.
// source: node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md ("Skipping SSR")
// source: knowledge/curated/js/cross-cutting/troubleshooting.md ("Next.js: … during server rendering")
const ChatterlyApp = dynamic(() => import('./ChatterlyApp'), {
  ssr: false,
  loading: () => <SplashScreen />,
});

export function ChatterlyLoader() {
  return <ChatterlyApp />;
}
