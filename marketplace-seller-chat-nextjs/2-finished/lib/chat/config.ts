// Shared by the browser and the server. Nothing secret lives here.
// source: https://nextjs.org/docs/app/guides/environment-variables (NEXT_PUBLIC_ variables are
// inlined into the browser bundle at build time; read them with dot notation only).

// The Sendbird App ID is public. It comes from NEXT_PUBLIC_SENDBIRD_APP_ID in .env.local.
export const SENDBIRD_APP_ID = process.env.NEXT_PUBLIC_SENDBIRD_APP_ID ?? "";

// Every product conversation is a group channel with this custom type.
export const PRODUCT_CHAT_CUSTOM_TYPE = "product-inquiry";

// What the server stores in a product conversation's `data` field.
export type ProductChatData = {
  productId: string;
  buyerId: string;
  sellerId: string;
};

export function parseProductChatData(data: string | null | undefined): ProductChatData | null {
  if (!data) return null;
  try {
    const parsed: unknown = JSON.parse(data);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as ProductChatData).productId === "string" &&
      typeof (parsed as ProductChatData).buyerId === "string" &&
      typeof (parsed as ProductChatData).sellerId === "string"
    ) {
      const { productId, buyerId, sellerId } = parsed as ProductChatData;
      return { productId, buyerId, sellerId };
    }
  } catch {
    // Not JSON: not one of our conversations.
  }
  return null;
}
