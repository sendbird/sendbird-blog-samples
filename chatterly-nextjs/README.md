# Chatterly: a WhatsApp-style messenger with Next.js and Sendbird UIKit

Chatterly is a mobile-friendly messenger on the Next.js App Router and Sendbird UIKit for React: one-to-one and group chats with read receipts, typing indicators, voice messages, and reactions, in light and dark mode.

The Sendbird API token stays on the server. When a user signs in, a Next.js Route Handler (`app/api/sendbird/token/route.ts`) issues a Sendbird session token for that user only, and the browser passes it to `SendbirdProvider` as `accessToken`.

This folder holds the code from the post "Build a WhatsApp-Style Messenger in Next.js with Claude Code and Sendbird UIKit". Claude Code wrote this app with the [Sendbird CLI and Client plugin](https://sendbird.com/sendbird-cli-plugin) from the two requests at the end of this file. The app code is exactly as Claude Code left it. Only this README, `.env.example`, and the `.gitignore` line that keeps `.env.example` tracked were added by hand.

## Run it

You need Node.js 20.19+, 22.13+, or 24+ and a Sendbird application. Run the commands below in this folder (`chatterly-nextjs/`).

1. Copy `.env.example` to `.env.local` and fill in the three values.
2. Install and start the app:

   ```bash
   npm ci
   npm run dev
   ```

3. Open http://localhost:3000 and sign in with any user ID. To chat as a second user, sign in from another browser or a private window, because the windows of one browser profile share the session cookie.

| Variable | What it is |
| --- | --- |
| `NEXT_PUBLIC_SENDBIRD_APP_ID` | Your Sendbird application ID. It is built into the browser code, so set it before `npm run build`. |
| `SENDBIRD_API_TOKEN` | A Sendbird API token. Only `lib/server/sendbird-platform.ts` reads it. Never give it the `NEXT_PUBLIC_` prefix. |
| `CHATTERLY_SESSION_SECRET` | A random value of at least 32 characters that signs the demo session cookie, for example the output of `openssl rand -base64 32`. If it is shorter, the server returns 500 (`server_not_configured`). |

Reactions show up only when they are enabled in your application's settings. Voice messages need microphone permission, and browsers allow the microphone only on `localhost` or HTTPS.

## How the token flows

1. The user signs in. `app/api/auth/sign-in/route.ts` creates the Sendbird user if it doesn't exist and sets a signed session cookie.
2. Right after sign-in, and whenever the page is opened again, the browser calls `POST /api/sendbird/token` (`lib/client/session.ts`). The Route Handler reads the user only from the signed cookie and issues that user's session token through the Platform API.
3. When the token expires, `onSessionTokenRequired` on the `SessionHandler` returned by `configureSession` (`components/chatterly/SignedInChat.tsx`) gets a new token from the same Route Handler.

## Before you deploy

Chatterly is a demo. Before real users sign in:

1. Replace the demo sign-in with real authentication. `app/api/auth/sign-in/route.ts` trusts whatever user ID is entered.
2. Invalidate the app session on your server at sign-out. For sign-out across devices, use the Platform API to [revoke all Sendbird session tokens](https://sendbird.com/docs/chat/platform-api/v3/user/managing-session-tokens/revoke-all-session-tokens) for that user. The server keeps no record of the demo session cookie, and every token request renews it for 7 days, so a cookie copied before sign-out keeps getting tokens. [sendbird/sendbird-uikit-nextjs-sample](https://github.com/sendbird/sendbird-uikit-nextjs-sample), a human-reviewed sample with the same structure (sign-in, token Route Handler, UIKit), [revokes the tokens at sign-out](https://github.com/sendbird/sendbird-uikit-nextjs-sample/blob/main/app/login/actions.ts).
3. Keep `SENDBIRD_API_TOKEN` on the server only.
4. Choose a session token lifetime that fits your app. Tokens last 24 hours (`SESSION_TOKEN_TTL_MS` in `lib/server/sendbird-platform.ts`), and a token already issued stays usable until it expires, even after sign-out.
5. Block connections without a token. Once every client of your Sendbird application connects with a token, change the token policy to "Token required" in the application's security settings, or run `sendbird app auth-policy set --guest-user-policy 2 --yes` with the Sendbird CLI. The CLI changes the application it has selected, so first run `sendbird app get` and check that its `app_id` matches `NEXT_PUBLIC_SENDBIRD_APP_ID`. While tokenless access is allowed, anyone who knows the App ID can connect without going through this Route Handler.

## How it was built

Claude Code ran in a new `create-next-app` project (TypeScript, Tailwind, App Router) with the [Sendbird plugins](https://github.com/sendbird/sendbird-plugins) installed. It received these two requests, in this order.

Build request:

```text
Add a mobile-friendly WhatsApp-style messenger to this Next.js app with Sendbird UIKit for React (call it Chatterly, no WhatsApp branding): one-to-one and group chats with read receipts, typing indicators, voice messages, and reactions. Add a simple sign-in, and issue the signed-in user's Sendbird session token from a Route Handler so the API token never reaches the browser. My Sendbird API token is in .env.local as SENDBIRD_API_TOKEN. Then use the Sendbird CLI to check whether my Sendbird application still lets users connect without a token, and confirm the route gives a token only to the signed-in user.
```

Design request:

```text
Restyle Chatterly so it looks and feels like WhatsApp, in both light and dark mode: a green header, a plain chat background that is beige in light mode, light green outgoing bubbles, and check marks that turn blue when a message is read. Keep the name Chatterly, use your own shades instead of WhatsApp's exact colors, and don't use WhatsApp's logo. Only change the look; keep the chat behavior as it is and don't use the Sendbird CLI.
```

Chatterly is a demonstration app inspired by a mobile-messaging pattern. It is not affiliated with WhatsApp and does not use WhatsApp's logo.
