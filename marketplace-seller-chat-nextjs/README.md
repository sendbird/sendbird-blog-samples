# Marketplace seller chat: buyer-to-seller chat in Next.js with Claude Code and the Sendbird Chat SDK

A buyer opens a product page and asks the seller a question. The seller gets it in a chat widget on whatever page they are on, in real time. The app is a Next.js App Router marketplace that already has a login, and the chat is built on the Sendbird Chat SDK (`@sendbird/chat`) with a custom Tailwind UI, not UIKit.

The Sendbird API token stays on the server. The Next.js server decides who the user is from the login cookie, issues that user's Sendbird session token from a Route Handler (`app/api/chat/token/route.ts`), and creates and checks each product conversation itself (`app/api/chat/conversations/route.ts`). The browser never sends a user ID that the server trusts.

This folder holds the code from the Sendbird blog post on adding seller chat to a Next.js marketplace with Claude Code. It has two apps:

| Folder | What it is |
| --- | --- |
| [`1-start`](1-start) | The starting app: a product list, product pages, and a demo login. No chat. |
| [`2-finished`](2-finished) | `1-start` after Claude Code ran the request at the end of this file, with the [Sendbird plugins](https://tools.docs.sendbird.com/plugins/cli) installed. |

The code in both apps is exactly as it was before and after that run. Only this README was added by hand. Each app also keeps the starting app's own `README.md`; Claude Code did not edit it, so the copy in `2-finished` still says there is no chat yet.

## Run it

You need Node.js 20.19+, 22.13+, or 24+ and a Sendbird application with no real users, because trying the app creates test users and conversations in it.

### Run the finished app

Run the commands below in `2-finished/`. This path does not need Claude Code or the Sendbird plugins.

1. Copy `.env.example` to `.env.local` and fill in the three values.
2. Install and start the app:

   ```bash
   npm ci
   npm run dev
   ```

3. Open http://localhost:3000, choose **Log in**, and pick the buyer Alex. Open a product sold by Mina and choose **Chat with seller**. To answer as Mina, log in as Mina from another browser or a private window, because the windows of one browser profile share the login cookie.

| Variable | What it is |
| --- | --- |
| `SESSION_SECRET` | A long random string that signs the demo login cookie, for example the output of `openssl rand -base64 32`. |
| `NEXT_PUBLIC_SENDBIRD_APP_ID` | Your Sendbird application ID (Sendbird Dashboard > Settings > Application > General). It is built into the browser code, so set it before `npm run build`. |
| `SENDBIRD_API_TOKEN` | A Sendbird API token. Only `lib/chat/platform.ts` reads it. Never give it the `NEXT_PUBLIC_` prefix. A [secondary API token](https://sendbird.com/docs/chat/platform-api/v3/prepare-to-use-api) is safer than the master token, because the master token can't be revoked or changed. |

### Build it yourself with Claude Code

Run the commands below in `1-start/`.

1. Copy `.env.example` to `.env.local` and set `SESSION_SECRET` to a long random string. Then add a `SENDBIRD_API_TOKEN=` line with your API token. Put the token in the file yourself; don't paste it into the Claude Code chat.
2. Run `npm install` and `npm run dev`, and check that you can log in as Alex.
3. Sendbird CLI needs Node.js 22.23.4+ or 24.22.1+, and the Client plugin needs `bash` and `jq`. Install the Sendbird CLI and plugins, then start a new Claude Code session in `1-start/`:

   ```bash
   npm install -g @sendbird/cli
   claude plugin marketplace add sendbird/sendbird-plugins
   claude plugin install sendbird-cli@sendbird
   claude plugin install sendbird-client@sendbird
   ```

4. Run `/sendbird-cli:sendbird-setup` to sign in to Sendbird and choose your application. See the [Sendbird CLI Quickstart](https://tools.docs.sendbird.com/readme/quickstart) and the [plugin setup guide](https://tools.docs.sendbird.com/plugins/cli) for details. The `sendbird-client` plugin takes the App ID from the application you chose and writes it to `.env.local`.
5. Paste the request from [How it was built](#how-it-was-built).

Choosing an application creates `sendbird.json` in the project folder. It holds your App ID and organization ID and is not in `.gitignore`, so leave it out if you publish your copy.

Results can differ from run to run: the file names and structure Claude Code picks may not match `2-finished`. Check the result against the token flow below and review it before you deploy.

## How the token flows

1. The logged-in browser calls `POST /api/chat/token` with an empty body. Only the login cookie goes with it.
2. The Route Handler reads the user with `getCurrentUser()` (`lib/auth/session.ts`), which reads the signed cookie.
3. The server creates the Sendbird user if it doesn't exist yet and issues a session token through the Platform API (`lib/chat/platform.ts`). Tokens last one hour (`SESSION_TOKEN_TTL_MS`).
4. The browser connects with `connect(userId, token)` (`components/chat/chat-client.ts`). When the token expires, `onSessionTokenRequired` on the `SessionHandler` gets a new one from the same route. At logout the browser calls `disconnect()`.
5. To open a conversation, the browser calls `POST /api/chat/conversations` with only the product ID. The buyer comes from the cookie and the seller from the product data.
6. The server finds or creates the channel, checks that it belongs to that product, buyer, and seller, and returns its URL. There is one conversation per product and buyer.

## Before you deploy

This is a demo. Before real users log in:

1. Replace the demo login with real authentication. `app/api/auth/login/route.ts` logs in any of the four demo users without a password. Point the request's `getCurrentUser()` at your own auth library.
2. Keep `SENDBIRD_API_TOKEN` on the server only.
3. Block connections without a token. In the Sendbird Dashboard, go to Settings > Application > Security > [Access token permission](https://sendbird.com/docs/chat/sdk/v4/javascript/application/authenticating-a-user/authentication) and stop users without a token from logging in. While connections without a token are allowed, anyone who knows the App ID can connect as another user ID without going through this app's Route Handler. Before you change it, make sure every client of the application connects with a session token.
4. Block channel creation from the SDK. Conversation URLs are derived from the product ID and the buyer ID, so a user who can create channels from the SDK can create a channel at another buyer's URL first. The server then finds a channel that fails its checks, and that buyer gets a 409 for that product every time. Turn off both **Allow creating open channels** and **Allow creating group channels** in the Sendbird Dashboard under Settings > Application > Security > Access control list ([channel overview](https://sendbird.com/docs/chat/sdk/v4/javascript/channel/overview-channel)). Open channels matter too because they can take a conversation URL first, even though this app does not use them. The Platform API that this app's server uses can still create channels. If the setting is unavailable for your application, contact Sendbird Support. If you host a public demo, check this setting on the demo's application too.
5. Review the generated code. In particular, check that the two Route Handlers never take a user ID from the request body.
6. Fix a known issue in the generated conversation list. While the chat widget is closed, the list has no height, so the effect in `components/chat/ChatWidget.tsx` that fills a short list keeps loading pages until every conversation is loaded. Users with many conversations make those requests on every page load. Load the next page only while the widget is open and the list has a height.
7. Fix a known issue when opening conversations. If a user opens the chat on one product and then on another before the first request finishes, the first response can arrive last and replace the conversation shown. In `openProductConversation()` in `components/chat/chat-client.ts`, show the channel only for the most recent request.
8. Decide what logout should end. Logging out disconnects the chat in the current tab only. Other tabs stay connected, and session tokens already issued stay valid until they expire one hour after issue.

## How it was built

Claude Code ran in `1-start` on 2026-11-25 with `sendbird-cli` 0.6.1 and `sendbird-client` 1.0.7 installed, and received the request below. The agent ran for 16 minutes, not counting setup and installs.

- In this run, the App ID was given as an environment variable, so the Sendbird CLI sign-in and application choice were skipped. The path where the plugin takes the App ID from the application chosen in the CLI was checked in a separate run on 2026-11-26.
- Claude Code added 12 files and changed 6. It reported that `npm run build` passed, `npm run lint` had no errors, and its two-user check (`scripts/chat-two-user-check.mjs`) passed 16 of 16 steps.
- Two cases were checked only by reading the code, not by running them: coming back after being offline so long that the SDK reports a huge gap, and logging out while the chat is still connecting.

Request:

```text
This is a Next.js (App Router) marketplace app with a product list (`/`), product detail pages (`/products/[id]`), and a demo login. Products and their sellers are mock data in `lib/market/products.ts` (each product has a `sellerId`). The signed-in user comes from `getCurrentUser()` in `lib/auth/session.ts`.

Add Sendbird Chat so buyers can ask sellers about a product:

- A "Chat with seller" button on the product detail page opens a 1:1 conversation between the signed-in buyer and that product's seller, about that product. Asking about the same product again opens the same conversation. Each conversation belongs to one product and one buyer: the server must never return a conversation that belongs to another product or buyer.
- A chat widget on every page shows the signed-in user's conversations and the open conversation, with messages arriving in real time. Sellers see buyers' new questions in their widget without reloading.
- The connection stays open while the user moves between pages, and closes when the user logs out. If the user logs out while the chat is still connecting (for example, while the session token request is pending), the chat must not connect afterwards.
- If the user was offline so long that the SDK cannot fill in the missed messages (it reports a huge gap), reopen the conversation from the latest messages so nothing is silently missing, and let the user still load the older messages. The conversation list loads more conversations as the user scrolls.
- When a seller looks at their own product, do not offer to chat. Logged-out visitors see a prompt to log in instead of the chat. Logged-out visitors must not call the chat token endpoint.

Security rules:

- Users connect with session tokens that our Next.js server issues through the Sendbird Platform API, not with the user ID alone.
- Server code decides who the caller is with `getCurrentUser()`. Never trust a user ID sent from the browser, including when creating a conversation.
- The server reads the Platform API token from `SENDBIRD_API_TOKEN` in `.env.local`, which is already set. The API token must never reach the browser.

Use the Sendbird Chat SDK (`@sendbird/chat`) with our own chat UI built with Tailwind, not UIKit. Do not enable the SDK's local caching.

Name the server routes `POST /api/chat/token` (issues the session token) and `POST /api/chat/conversations` (opens the product conversation).

When the code is done, build the app, run the project's linter if it has one and fix every error, and run a check that two test users can exchange messages.
```
