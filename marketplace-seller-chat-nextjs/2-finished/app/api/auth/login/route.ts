import { NextResponse } from "next/server";

import { createSessionValue, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session";
import { getDemoUser } from "@/lib/auth/users";

// Demo sign-in: the login form posts a demo user ID. A real app checks a password
// or an identity provider here.
export async function POST(request: Request) {
  const formData = await request.formData();
  const userId = formData.get("userId");
  const user = typeof userId === "string" ? getDemoUser(userId) : undefined;
  if (!user) {
    return NextResponse.redirect(new URL("/login?error=1", request.url), 303);
  }

  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.set(SESSION_COOKIE, createSessionValue(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
