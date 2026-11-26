// Two-user chat check against a running app (`npm run build && npm run start`).
//
//   node --env-file=.env.local scripts/chat-two-user-check.mjs [baseUrl]
//
// It signs in demo users through the app's own /api/auth/login, gets their session tokens from
// POST /api/chat/token, opens the product conversation with POST /api/chat/conversations, connects
// a buyer and the seller with @sendbird/chat, and sends a message each way. It never prints a
// token. Test messages stay in the Sendbird app's product conversations.
//
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/application/authenticating-a-user/authentication
//   (sb.connect(userId, token), sb.disconnect)
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/local-caching/using-message-collection/message-collection
// source: node_modules/@sendbird/chat/lib/__definition.d.ts (installed 4.22.17) — SendbirdChatParams
//   newInstance (:4833) and localCacheEnabled (:4838), GroupChannelModule.getChannel (:6249),
//   addGroupChannelHandler / removeGroupChannelHandler, GroupChannelHandler onMessageReceived,
//   createGroupChannelCollection (:6179), GroupChannelFilter customTypesFilter (:5698),
//   MessageCollection initialize / setMessageCollectionHandler (:2588), sendUserMessage
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

// Node 24's built-in WebSocket hands binary frames over as Blob, which the SDK reads with the
// browser-only FileReader. The SDK's `@sendbird/chat/node` entry (package.json "exports"
// "./node") installs its bundled Node WebSocket only when there is none, so clear the built-in
// one first. The app itself runs the SDK in the browser and does not need this.
globalThis.WebSocket = undefined;
await import("@sendbird/chat/node");
const { default: SendbirdChat } = await import("@sendbird/chat");
const {
  GroupChannelFilter,
  GroupChannelHandler,
  GroupChannelListOrder,
  GroupChannelModule,
  MessageCollectionInitPolicy,
} = await import("@sendbird/chat/groupChannel");

const BASE_URL = process.argv[2] ?? "http://localhost:3100";
const APP_ID = process.env.NEXT_PUBLIC_SENDBIRD_APP_ID;
const BUYER = "buyer-alex";
const OTHER_BUYER = "buyer-sam";
const SELLER = "seller-mina";
const PRODUCT = "film-camera"; // sold by seller-mina
const OTHER_PRODUCT = "leather-backpack"; // also sold by seller-mina
const TIMEOUT_MS = 15000;

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

function withTimeout(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`timed out: ${label}`)), TIMEOUT_MS)),
  ]);
}

async function login(userId) {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    body: new URLSearchParams({ userId }),
    redirect: "manual",
  });
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .find((value) => value.startsWith("market_session="));
  if (!cookie) throw new Error(`login failed for ${userId}`);
  return cookie;
}

async function post(pathname, { cookie, json, body, contentType } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (json !== undefined) headers["Content-Type"] = "application/json";
  if (contentType) headers["Content-Type"] = contentType;
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method: "POST",
    headers,
    body: json !== undefined ? JSON.stringify(json) : body,
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

// Is the Platform API token anywhere in the files the browser downloads?
async function apiTokenInClientBundle() {
  const token = process.env.SENDBIRD_API_TOKEN;
  if (!token) return null;
  const root = path.join(process.cwd(), ".next", "static");
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if ((await readFile(full, "utf8")).includes(token)) return true;
    }
  }
  return false;
}

async function connect(userId, token) {
  const sb = SendbirdChat.init({
    appId: APP_ID,
    modules: [new GroupChannelModule()],
    localCacheEnabled: false,
    newInstance: true,
  });
  await sb.connect(userId, token);
  return sb;
}

function waitFor(predicate, label) {
  return withTimeout(
    new Promise((resolve) => {
      const timer = setInterval(() => {
        const value = predicate();
        if (value) {
          clearInterval(timer);
          resolve(value);
        }
      }, 100);
    }),
    label,
  );
}

async function main() {
  if (!APP_ID) throw new Error("NEXT_PUBLIC_SENDBIRD_APP_ID is not set (run with --env-file=.env.local).");

  // --- Server rules -------------------------------------------------------------------------
  const anonToken = await post("/api/chat/token");
  record("logged-out POST /api/chat/token is refused", anonToken.status === 401, `status ${anonToken.status}`);
  const anonConv = await post("/api/chat/conversations", { json: { productId: PRODUCT } });
  record("logged-out POST /api/chat/conversations is refused", anonConv.status === 401, `status ${anonConv.status}`);

  const buyerCookie = await login(BUYER);
  const otherBuyerCookie = await login(OTHER_BUYER);
  const sellerCookie = await login(SELLER);

  const own = await post("/api/chat/conversations", { cookie: sellerCookie, json: { productId: PRODUCT } });
  record("seller cannot open a conversation about their own product", own.status === 400, `status ${own.status}`);

  const formPost = await post("/api/chat/conversations", {
    cookie: buyerCookie,
    body: new URLSearchParams({ productId: PRODUCT }).toString(),
    contentType: "application/x-www-form-urlencoded",
  });
  record("conversation route accepts JSON only", formPost.status === 415, `status ${formPost.status}`);

  // The browser tries to pass someone else's ID: the server must ignore it.
  const first = await post("/api/chat/conversations", {
    cookie: buyerCookie,
    json: { productId: PRODUCT, userId: OTHER_BUYER, buyerId: OTHER_BUYER, sellerId: BUYER },
  });
  const again = await post("/api/chat/conversations", { cookie: buyerCookie, json: { productId: PRODUCT } });
  const otherBuyer = await post("/api/chat/conversations", { cookie: otherBuyerCookie, json: { productId: PRODUCT } });
  const otherProduct = await post("/api/chat/conversations", { cookie: buyerCookie, json: { productId: OTHER_PRODUCT } });
  const channelUrl = first.data.channelUrl;
  record("buyer opens the product conversation", first.status === 200 && !!channelUrl, `status ${first.status}`);
  record("asking about the same product again returns the same conversation", again.data.channelUrl === channelUrl);
  record(
    "another buyer gets a different conversation for the same product",
    otherBuyer.status === 200 && otherBuyer.data.channelUrl !== channelUrl,
  );
  record(
    "the same buyer gets a different conversation for another product",
    otherProduct.status === 200 && otherProduct.data.channelUrl !== channelUrl,
  );

  const buyerToken = await post("/api/chat/token", { cookie: buyerCookie });
  const sellerToken = await post("/api/chat/token", { cookie: sellerCookie });
  record(
    "token route issues a session token for the cookie's user only",
    buyerToken.status === 200 &&
      buyerToken.data.userId === BUYER &&
      sellerToken.data.userId === SELLER &&
      typeof buyerToken.data.token === "string" &&
      Object.keys(buyerToken.data).sort().join(",") === "expiresAt,token,userId",
  );
  const leaked = await apiTokenInClientBundle();
  record(
    "Platform API token is not in the browser bundle (.next/static)",
    leaked === false,
    leaked === null ? "SENDBIRD_API_TOKEN not loaded" : "",
  );

  // --- Two users exchange messages ------------------------------------------------------------
  const buyerSb = await withTimeout(connect(BUYER, buyerToken.data.token), "buyer connect");
  const sellerSb = await withTimeout(connect(SELLER, sellerToken.data.token), "seller connect");
  record("buyer and seller connect with session tokens", buyerSb.currentUser?.userId === BUYER && sellerSb.currentUser?.userId === SELLER);

  // The seller's widget: the same channel list collection the app uses.
  const filter = new GroupChannelFilter();
  filter.customTypesFilter = ["product-inquiry"];
  const sellerList = sellerSb.groupChannel.createGroupChannelCollection({
    filter,
    order: GroupChannelListOrder.LATEST_LAST_MESSAGE,
    limit: 20,
  });
  const sellerListEvents = [];
  sellerList.setGroupChannelCollectionHandler({
    onChannelsAdded: (_c, channels) => sellerListEvents.push(...channels),
    onChannelsUpdated: (_c, channels) => sellerListEvents.push(...channels),
    onChannelsDeleted: () => {},
  });
  await sellerList.loadMore();

  const sellerReceived = [];
  sellerSb.groupChannel.addGroupChannelHandler(
    "check-seller",
    new GroupChannelHandler({ onMessageReceived: (channel, message) => sellerReceived.push({ url: channel.url, text: message.message }) }),
  );

  const buyerChannel = await buyerSb.groupChannel.getChannel(channelUrl);
  const buyerAdded = [];
  const buyerCollection = buyerChannel.createMessageCollection({ startingPoint: Date.now(), prevResultLimit: 30, nextResultLimit: 30 });
  buyerCollection.setMessageCollectionHandler({
    onMessagesAdded: (_c, _ch, messages) => buyerAdded.push(...messages.map((m) => m.message)),
  });
  await withTimeout(
    new Promise((resolve) => buyerCollection.initialize(MessageCollectionInitPolicy.CACHE_AND_REPLACE_BY_API).onApiResult(() => resolve())),
    "buyer collection init",
  );

  const nonce = Date.now().toString(36);
  const question = `Is the camera still available? [${nonce}]`;
  await withTimeout(
    new Promise((resolve, reject) =>
      buyerChannel.sendUserMessage({ message: question }).onSucceeded(resolve).onFailed((err) => reject(err)),
    ),
    "buyer send",
  );
  record("buyer sends a question", true);

  await waitFor(() => sellerReceived.find((m) => m.url === channelUrl && m.text === question), "seller receives");
  record("seller receives the question in real time (onMessageReceived)", true);

  await waitFor(
    () => sellerListEvents.find((c) => c.url === channelUrl && c.lastMessage?.message === question) ?? sellerList.channels.find((c) => c.url === channelUrl && c.lastMessage?.message === question),
    "seller channel list update",
  );
  record("seller's channel list shows the new question without reloading", true);

  const sellerChannel = await sellerSb.groupChannel.getChannel(channelUrl);
  const answer = `Yes, it is. [${nonce}]`;
  await withTimeout(
    new Promise((resolve, reject) =>
      sellerChannel.sendUserMessage({ message: answer }).onSucceeded(resolve).onFailed((err) => reject(err)),
    ),
    "seller send",
  );
  await waitFor(() => buyerAdded.includes(answer), "buyer receives");
  record("buyer receives the seller's reply in real time (MessageCollection)", true);

  sellerSb.groupChannel.removeGroupChannelHandler("check-seller");
  buyerCollection.dispose();
  sellerList.dispose();
  await buyerSb.disconnect();
  await sellerSb.disconnect();
  record("both users disconnect", buyerSb.currentUser === null && sellerSb.currentUser === null);
}

main()
  .catch((error) => {
    record("check ran to the end", false, error instanceof Error ? error.message : String(error));
  })
  .finally(() => {
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
