import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextResponse } from 'next/server';
import { normalizeNickname, normalizeUserId } from '@/lib/auth/rules';
import { ServerConfigError } from './errors';

// Chatterly's own sign-in session: an HttpOnly cookie that holds the signed-in user ID, signed with
// HMAC-SHA256 under CHATTERLY_SESSION_SECRET (.env.local, server only). The Sendbird token route takes
// the user ID from this cookie only, so a request cannot ask for another user's token.
//
// Cookie value: v1.<base64url JSON {sub, nick?, iat, exp}>.<base64url HMAC of "v1.<payload>">

export const SESSION_COOKIE_NAME = 'chatterly_session';

/** Seven days. Renewed each time the token route issues a token, so an open tab stays signed in. */
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const FORMAT_VERSION = 'v1';
const MIN_SECRET_LENGTH = 32;

export type ChatterlySession = { userId: string; nickname?: string };

export type SessionReadResult =
  | { ok: true; session: ChatterlySession }
  | { ok: false; reason: 'missing' | 'invalid' };

function sessionSecret(): string {
  const secret = process.env.CHATTERLY_SESSION_SECRET ?? '';
  if (secret.length < MIN_SECRET_LENGTH) throw new ServerConfigError(['CHATTERLY_SESSION_SECRET']);
  return secret;
}

function signature(data: string): Buffer {
  return createHmac('sha256', sessionSecret()).update(data).digest();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createSessionCookieValue(session: ChatterlySession, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const payload = { sub: session.userId, nick: session.nickname, iat, exp: iat + SESSION_MAX_AGE_SECONDS };
  const signed = `${FORMAT_VERSION}.${Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')}`;
  return `${signed}.${signature(signed).toString('base64url')}`;
}

/** Checks the signature and the expiry. A missing, altered, or expired cookie is not a session. */
export function readSessionCookieValue(value: string | undefined, now = Date.now()): SessionReadResult {
  if (!value) return { ok: false, reason: 'missing' };
  const invalid: SessionReadResult = { ok: false, reason: 'invalid' };

  const parts = value.split('.');
  if (parts.length !== 3 || parts[0] !== FORMAT_VERSION) return invalid;
  const [version, encodedPayload, encodedSignature] = parts;

  const expected = signature(`${version}.${encodedPayload}`);
  const given = Buffer.from(encodedSignature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return invalid;

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    return invalid;
  }
  if (!isRecord(payload)) return invalid;

  const userId = normalizeUserId(payload.sub);
  if (userId === null || userId !== payload.sub) return invalid;
  if (typeof payload.exp !== 'number' || payload.exp * 1000 <= now) return invalid;
  const nickname = normalizeNickname(payload.nick);

  return { ok: true, session: { userId, nickname: nickname || undefined } };
}

function cookieAttributes(maxAge: number) {
  return {
    httpOnly: true, // never readable from page scripts
    sameSite: 'lax' as const, // not sent on cross-site POSTs
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production; `next dev` runs on http://localhost
    path: '/',
    maxAge,
  };
}

export function setSessionCookie(response: NextResponse, session: ChatterlySession): void {
  response.cookies.set(SESSION_COOKIE_NAME, createSessionCookieValue(session), cookieAttributes(SESSION_MAX_AGE_SECONDS));
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', cookieAttributes(0));
}
