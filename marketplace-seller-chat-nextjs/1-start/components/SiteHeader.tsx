import Link from "next/link";
import { Suspense } from "react";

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
      <form action="/api/auth/logout" method="post">
        <button type="submit" className="text-emerald-700 hover:underline">
          Log out
        </button>
      </form>
    </div>
  );
}
