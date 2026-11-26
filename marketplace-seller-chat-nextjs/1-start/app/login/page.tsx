import { Suspense } from "react";

import { DEMO_USERS } from "@/lib/auth/users";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-12">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <p className="mt-1 text-zinc-600">Demo accounts, no password.</p>
      {/* `searchParams` is request data: reading it inside Suspense keeps the rest prerendered. */}
      <Suspense fallback={null}>
        <LoginError searchParams={searchParams} />
      </Suspense>

      <form action="/api/auth/login" method="post" className="mt-6 space-y-3">
        <fieldset className="space-y-2">
          <legend className="sr-only">Account</legend>
          {DEMO_USERS.map((user, index) => (
            <label
              key={user.id}
              className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-3 has-[:checked]:border-emerald-600"
            >
              <input type="radio" name="userId" value={user.id} defaultChecked={index === 0} />
              <span className="font-medium">{user.name}</span>
              <span className="ml-auto text-xs text-zinc-500">
                {user.role} · <code>{user.id}</code>
              </span>
            </label>
          ))}
        </fieldset>
        <button
          type="submit"
          className="w-full rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800"
        >
          Log in
        </button>
      </form>
    </main>
  );
}

async function LoginError({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
      Pick one of the demo accounts.
    </p>
  );
}
