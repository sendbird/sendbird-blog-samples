import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";
import { ConversationMismatchError, openProductConversation } from "@/lib/chat/platform";
import { getProduct } from "@/lib/market/products";

const NO_STORE = { "Cache-Control": "no-store" };

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: NO_STORE });
}

// Opens the signed-in buyer's conversation about one product. The body carries only
// `productId`; the buyer comes from the session cookie and the seller from the catalog, so a
// user ID sent by the browser is never used.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "not_signed_in");

  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return fail(415, "json_required");
  }
  const body: unknown = await request.json().catch(() => null);
  const productId =
    body && typeof body === "object" && typeof (body as { productId?: unknown }).productId === "string"
      ? (body as { productId: string }).productId
      : null;
  if (!productId) return fail(400, "product_id_required");

  const product = getProduct(productId);
  if (!product) return fail(404, "product_not_found");
  if (product.sellerId === user.id) return fail(400, "own_product");

  try {
    const channelUrl = await openProductConversation(product, user);
    return NextResponse.json({ channelUrl, productId: product.id }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof ConversationMismatchError) return fail(409, "conversation_conflict");
    console.error("chat conversation: Platform API call failed:", error instanceof Error ? error.message : error);
    return fail(502, "chat_unavailable");
  }
}
