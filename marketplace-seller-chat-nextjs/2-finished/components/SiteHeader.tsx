import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { LogoutButton } from "@/components/LogoutButton";
import { getCurrentUser } from "@/lib/auth/session";

export function SiteHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold">
          Marketplace
        </Link>
        {/* The session cookie is request data: only this part renders per request. */}
        <Suspense fallback={<span className="text-sm text-zinc-400">…</span>}>
          <AccountMenu />
        </Suspense>
      </div>
    </header>
  );
}

async function AccountMenu() {
  // The session check compares the cookie's expiry with the current time: request time only.
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className="text-sm text-emerald-700 hover:underline">
        Log in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span>
        {user.name} <span className="text-zinc-500">({user.role})</span>
      </span>
      <LogoutButton />
    </div>
  );
}
