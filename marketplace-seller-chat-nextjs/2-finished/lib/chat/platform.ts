// Sendbird Platform API calls. Server-only module: it reads SENDBIRD_API_TOKEN, which has no
// NEXT_PUBLIC_ prefix, so Next.js never puts it in the browser bundle. Import it only from
// route handlers and server components.
//
// source: https://sendbird.com/docs/chat/platform-api/v3/prepare-to-use-api (base URL
//   https://api-{application_id}.sendbird.com/v3, headers Content-Type and Api-Token)
// source: https://sendbird.com/docs/chat/platform-api/v3/user/creating-users/create-a-user
//   (POST /v3/users; "user_id" violates unique constraint = 400202)
// source: https://sendbird.com/docs/chat/platform-api/v3/user/managing-session-tokens/issue-a-session-token
//   (POST /v3/users/{user_id}/token, body expires_at in Unix ms, response token + expires_at)
// source: https://sendbird.com/docs/chat/platform-api/v3/channel/creating-a-channel/create-a-group-channel
//   (POST /v3/group_channels; channel_url 4-100 chars of letters, digits, _ and -; 400202 on a duplicate)
// source: https://sendbird.com/docs/chat/platform-api/v3/channel/listing-channels-in-an-application/get-a-group-channel
//   (GET /v3/group_channels/{channel_url}?show_member=true; 400201 when it does not exist)
import { createHash } from "node:crypto";

import type { DemoUser } from "@/lib/auth/users";
import { getDemoUser } from "@/lib/auth/users";
import {
  PRODUCT_CHAT_CUSTOM_TYPE,
  type ProductChatData,
  parseProductChatData,
  SENDBIRD_APP_ID,
} from "@/lib/chat/config";
import type { Product } from "@/lib/market/products";

// Session tokens last one hour; the browser's SessionHandler asks /api/chat/token for a new one.
const SESSION_TOKEN_TTL_MS = 60 * 60 * 1000;

const ERROR_RESOURCE_NOT_FOUND = 400201;
const ERROR_UNIQUE_CONSTRAINT = 400202;

export class PlatformApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: number | undefined,
    message: string,
  ) {
    super(message);
    this.name = "PlatformApiError";
  }
}

// The stored conversation does not match the product and buyer it was asked for.
export class ConversationMismatchError extends Error {
  constructor() {
    super("The conversation does not belong to this product and buyer.");
    this.name = "ConversationMismatchError";
  }
}

function apiBase(): string {
  if (!SENDBIRD_APP_ID) throw new Error("NEXT_PUBLIC_SENDBIRD_APP_ID is not set. Add it to .env.local.");
  return `https://api-${SENDBIRD_APP_ID}.sendbird.com/v3`;
}

function apiToken(): string {
  const token = process.env.SENDBIRD_API_TOKEN;
  if (!token) throw new Error("SENDBIRD_API_TOKEN is not set. Add it to .env.local.");
  return token;
}

async function platformRequest<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json; charset=utf8",
      "Api-Token": apiToken(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await response.json().catch(() => ({}))) as {
    error?: boolean;
    code?: number;
    message?: string;
  };
  if (!response.ok || json.error) {
    // The message comes from Sendbird and never contains the API token.
    throw new PlatformApiError(response.status, json.code, json.message ?? `Platform API ${method} failed`);
  }
  return json as T;
}

// Users already created in this server process, so each user costs one create call at most.
const knownUsers = new Set<string>();

// Creates the Sendbird user for a marketplace user unless it already exists.
export async function ensureSendbirdUser(user: Pick<DemoUser, "id" | "name">): Promise<void> {
  if (knownUsers.has(user.id)) return;
  try {
    await platformRequest("POST", "/users", { user_id: user.id, nickname: user.name, profile_url: "" });
  } catch (error) {
    if (!(error instanceof PlatformApiError && error.code === ERROR_UNIQUE_CONSTRAINT)) throw error;
  }
  knownUsers.add(user.id);
}

export async function issueSessionToken(userId: string): Promise<{ token: string; expiresAt: number }> {
  const result = await platformRequest<{ token: string; expires_at: number }>(
    "POST",
    `/users/${encodeURIComponent(userId)}/token`,
    { expires_at: Date.now() + SESSION_TOKEN_TTL_MS },
  );
  return { token: result.token, expiresAt: result.expires_at };
}

type PlatformGroupChannel = {
  channel_url: string;
  custom_type: string;
  data: string;
  member_count: number;
  members?: { user_id: string }[];
};

// One conversation per product and buyer: the URL is derived from both, so asking again
// finds the same channel and no other product or buyer can map to it.
export function productConversationUrl(productId: string, buyerId: string): string {
  const digest = createHash("sha256").update(`${productId}\u0000${buyerId}`).digest("hex");
  return `product_inquiry_${digest.slice(0, 48)}`;
}

async function getGroupChannel(channelUrl: string): Promise<PlatformGroupChannel | null> {
  try {
    return await platformRequest<PlatformGroupChannel>(
      "GET",
      `/group_channels/${encodeURIComponent(channelUrl)}?show_member=true`,
    );
  } catch (error) {
    if (error instanceof PlatformApiError && error.code === ERROR_RESOURCE_NOT_FOUND) return null;
    throw error;
  }
}

// The channel must say it is about this product and buyer, and have exactly the buyer and
// the product's seller as members.
function assertBelongsTo(channel: PlatformGroupChannel, expected: ProductChatData): void {
  const data = parseProductChatData(channel.data);
  const memberIds = new Set((channel.members ?? []).map((member) => member.user_id));
  const ok =
    channel.custom_type === PRODUCT_CHAT_CUSTOM_TYPE &&
    data !== null &&
    data.productId === expected.productId &&
    data.buyerId === expected.buyerId &&
    data.sellerId === expected.sellerId &&
    memberIds.size === 2 &&
    memberIds.has(expected.buyerId) &&
    memberIds.has(expected.sellerId);
  if (!ok) throw new ConversationMismatchError();
}

// Returns the URL of the buyer's conversation about the product, creating it on first use.
export async function openProductConversation(product: Product, buyer: DemoUser): Promise<string> {
  const expected: ProductChatData = { productId: product.id, buyerId: buyer.id, sellerId: product.sellerId };
  const seller = getDemoUser(product.sellerId) ?? { id: product.sellerId, name: product.sellerName };
  await Promise.all([ensureSendbirdUser(buyer), ensureSendbirdUser(seller)]);

  const channelUrl = productConversationUrl(product.id, buyer.id);
  let channel = await getGroupChannel(channelUrl);
  if (!channel) {
    try {
      channel = await platformRequest<PlatformGroupChannel>("POST", "/group_channels", {
        user_ids: [buyer.id, seller.id],
        channel_url: channelUrl,
        name: product.title,
        custom_type: PRODUCT_CHAT_CUSTOM_TYPE,
        data: JSON.stringify(expected),
        is_distinct: false,
        is_public: false,
      });
    } catch (error) {
      // Two requests raced to create it: read the one that won.
      if (!(error instanceof PlatformApiError && error.code === ERROR_UNIQUE_CONSTRAINT)) throw error;
      channel = await getGroupChannel(channelUrl);
    }
    // The create response may leave members out; read the channel back with them.
    if (channel && !channel.members) channel = await getGroupChannel(channelUrl);
  }
  if (!channel) throw new ConversationMismatchError();
  assertBelongsTo(channel, expected);
  return channel.channel_url;
}
