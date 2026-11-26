# Virtualize Sendbird chat history

This final app loads older history while keeping the same visible message in place. The Chat SDK provides history and React Virtuoso renders the app's message list. The sample covers text history and collection disposal.

## Build along

Follow the [Sendbird Client Plugin setup](https://tools.docs.sendbird.com/plugins/client). In an existing React app with a custom chat UI, try this prompt:

> Keep our existing React framework and authentication. Use the public Sendbird Chat SDK message collection to load earlier history. Render our text rows with React Virtuoso, use stable IDs, discard overlaps, and keep the same visible message in place after an earlier page is inserted. Dispose the collection when the view unmounts. Verify with local messages at desktop and mobile widths.

[ConnectedHistory](src/connected.tsx) accepts an authenticated client-side `GroupChannel`. [The adapter](src/collection.ts) uses the public message collection APIs. [The view](src/history-view.tsx) keeps the scroller bounded and adjusts `firstItemIndex` by the number of rows it actually adds. Keep session tokens and refresh in your app's existing login boundary. In Next.js App Router, load this view on the client and pass the authenticated channel from your app's client-side chat code.

## Run the final app

Use Node.js 22.12 or later. The local demo uses a synthetic channel and runs without an app ID, account, or credentials. From this folder:

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite. Start with 1,000 synthetic messages, select **Jump to latest**, then scroll to an earlier message. Select **Load older messages** twice to reach 1,020 and 1,040 messages. The fixture overlaps one ID per page so you can verify deduplication. Closing the history disposes its collection.

| Dependency | Version |
| --- | --- |
| `@sendbird/chat` | 4.22.17 |
| `react-virtuoso` | 2.19.1 |
| `react` and `react-dom` | 19.3.1 |
| Vite / TypeScript / Playwright | 8.3.8 / 7.0.2 / 1.65.1 |

## Verify

```sh
npm run build
npm run browser:install
npm run smoke
```

The production-build Chromium smoke test runs at 1280 px and 390 px. It checks both overlapping fixture pages, the reading anchor after a prepend, the mounted DOM row count, and disposal and reopening. Row counts measure mounted DOM nodes.

## Before you deploy

To verify the connected path, use an authorized non-production Sendbird app and a group channel seeded with synthetic text history. Sign in using your app’s existing authentication and pass the authenticated channel to `ConnectedHistory`. Keep privileged API credentials on the server. Check chronological order and duplicate IDs across successive pages and confirm the same visible row stays in place at both widths.

The demo and automated checks use synthetic data. The connected path, live message changes, file messages, and physical-device accessibility need app-level verification.

[Chat SDK message collection](https://sendbird.com/docs/chat/sdk/v4/javascript/local-caching/using-message-collection/message-collection) · [React Virtuoso prepend example](https://github.com/petyosi/react-virtuoso/blob/main/packages/react-virtuoso/examples/auto-prepend-items.tsx)
