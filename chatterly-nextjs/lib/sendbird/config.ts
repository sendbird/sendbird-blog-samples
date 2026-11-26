// source: knowledge/curated/js/setup.md ("App ID", `next` row: NEXT_PUBLIC_SENDBIRD_APP_ID in .env.local)
// source: https://nextjs.org/docs/app/guides/environment-variables ("Bundling Environment Variables for the Browser")
//
// The Sendbird App ID is not a secret. Next.js loads NEXT_PUBLIC_SENDBIRD_APP_ID from .env.local and
// inlines it into the browser bundle when the app is built or `next dev` starts, so restart the dev
// server after changing it. The Route Handlers read the same variable on the server. Tokens never go
// into a NEXT_PUBLIC_ variable.
export const SENDBIRD_APP_ID: string = (process.env.NEXT_PUBLIC_SENDBIRD_APP_ID ?? '').trim();
