import Link from "next/link";
import { connection } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";

import { ChatWidget } from "./ChatWidget";

// Reads the session cookie, so it renders per request inside a <Suspense> boundary in the
// root layout. Logged-out visitors get a login prompt and never load a chat connection.
export async function ChatWidgetSlot() {
  // The session check compares the cookie's expiry with the current time: request time only.
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="fixed right-4 bottom-4 z-50">
        <Link
          href="/login"
          data-testid="sb_chat_login_prompt"
          className="block rounded-full bg-white px-5 py-3 text-sm font-medium text-emerald-700 shadow-lg ring-1 ring-zinc-200 hover:bg-zinc-50"
        >
          Log in to chat with sellers
        </Link>
      </div>
    );
  }
  return <ChatWidget user={{ id: user.id, name: user.name }} />;
}
