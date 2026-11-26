"use client";

import { type FormEvent, useState } from "react";

import { stopChat } from "@/components/chat/chat-client";

// The logout form. It closes the chat connection first (stopChat disconnects, drops the
// session handler's generation, and cancels a token request or connect still in flight),
// then posts the form to /api/auth/logout as before.
export function LogoutButton() {
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    try {
      // Do not hold the logout for long if the network is slow.
      await Promise.race([stopChat(), new Promise((resolve) => setTimeout(resolve, 2000))]);
    } finally {
      form.submit();
    }
  };

  return (
    <form action="/api/auth/logout" method="post" onSubmit={(event) => void onSubmit(event)}>
      <button type="submit" disabled={pending} className="text-emerald-700 hover:underline">
        Log out
      </button>
    </form>
  );
}
