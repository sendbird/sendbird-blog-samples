import Link from "next/link";
import { connection } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";

import { ChatWithSellerButton } from "./ChatWithSellerButton";

// The chat action on a product page. Reads the session cookie, so it renders per request
// inside a <Suspense> boundary while the rest of the page stays prerendered.
export async function ProductChatAction({ productId, sellerId }: { productId: string; sellerId: string }) {
  // The session check compares the cookie's expiry with the current time: request time only.
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-6 text-sm text-zinc-600">
        <Link href="/login" className="font-medium text-emerald-700 hover:underline">
          Log in
        </Link>{" "}
        to chat with the seller about this item.
      </p>
    );
  }
  if (user.id === sellerId) {
    return <p className="mt-6 text-sm text-zinc-500">This is your listing.</p>;
  }
  return <ChatWithSellerButton productId={productId} />;
}
