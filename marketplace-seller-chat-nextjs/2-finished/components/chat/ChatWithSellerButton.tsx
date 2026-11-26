"use client";

import { useState } from "react";

import { openProductConversation, useChatState } from "./chat-client";

// Opens the signed-in buyer's conversation about this product in the chat widget. Only the
// product ID goes to the server; the server works out the buyer and the seller.
export function ChatWithSellerButton({ productId }: { productId: string }) {
  const chat = useChatState();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    setOpening(true);
    setError(null);
    try {
      await openProductConversation(productId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the conversation.");
    } finally {
      setOpening(false);
    }
  };

  const busy = opening || chat.status === "connecting";
  return (
    <div className="mt-6">
      <button
        type="button"
        data-testid="sb_chat_with_seller"
        onClick={() => void onClick()}
        disabled={busy || chat.status === "error"}
        className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:bg-zinc-300"
      >
        {opening ? "Opening…" : chat.status === "connecting" ? "Connecting chat…" : "Chat with seller"}
      </button>
      {(error ?? (chat.status === "error" ? chat.error : null)) && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error ?? chat.error}
        </p>
      )}
    </div>
  );
}
