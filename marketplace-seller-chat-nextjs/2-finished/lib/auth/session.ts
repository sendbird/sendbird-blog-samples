// Demo session: the signed-in user ID and an expiry time in an httpOnly cookie, signed
// with SESSION_SECRET so the browser cannot change them. Server-only module.
// Not for production: a copied cookie stays valid until it expires, even after logout,
// because nothing is stored on the server. Use your auth library's session instead.
import { createHmac, timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";

import { type DemoUser, getDemoUser } from "@/lib/auth/users";

export const SESSION_COOKIE = "market_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function sign(payload: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set. Add it to .env.local.");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

// Cookie value: `<userId>.<expires at, Unix seconds>.<signature of both>`.
export function createSessionValue(userId: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `${userId}.${expiresAt}`;
  return `${payload}.${sign(payload)}`;
}

function readSessionValue(value: string): string | null {
  const sigDot = value.lastIndexOf(".");
  if (sigDot <= 0) return null;
  const payload = value.slice(0, sigDot);
  const given = Buffer.from(value.slice(sigDot + 1));
  const expected = Buffer.from(sign(payload));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  const expDot = payload.lastIndexOf(".");
  if (expDot <= 0) return null;
  const expiresAt = Number(payload.slice(expDot + 1));
  // The browser drops the cookie after maxAge, but a copied cookie can still be sent,
  // so the server checks the signed expiry too.
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 <= Date.now()) return null;
  return payload.slice(0, expDot);
}

// The signed-in user, or null. Use this on the server to decide who the caller is;
// never trust a user ID sent in a request body.
export async function getCurrentUser(): Promise<DemoUser | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  const userId = readSessionValue(value);
  return userId ? (getDemoUser(userId) ?? null) : null;
}
