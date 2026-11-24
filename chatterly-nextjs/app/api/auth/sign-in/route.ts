import type { NextRequest } from 'next/server';
import { normalizeNickname, normalizeUserId } from '@/lib/auth/rules';
import { serverErrorResponse } from '@/lib/server/errors';
import { isCrossSiteRequest, isJsonRequest, jsonNoStore } from '@/lib/server/http';
import { ensureSendbirdUser } from '@/lib/server/sendbird-platform';
import { setSessionCookie } from '@/lib/server/session';

// POST /api/auth/sign-in
// Request:  Content-Type: application/json, body {"userId": "<user id>", "nickname": "<optional display name>"}
// Response: 200 {"userId", "nickname"} and Set-Cookie: chatterly_session=…; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800
//           400 invalid_json | invalid_user_id | invalid_nickname, 403 cross_site_request, 415 unsupported_media_type,
//           500 server_not_configured | internal_error, 502 sendbird_request_failed
//
// This is Chatterly's simple sign-in: it trusts the typed user ID and has no password. Put your own
// authentication in front of it before real users sign in. It makes sure the Sendbird user exists (so the
// token route can issue a token for it) and starts the signed session that the token route reads.
export async function POST(request: NextRequest) {
  if (isCrossSiteRequest(request)) return jsonNoStore({ error: 'cross_site_request' }, 403);
  if (!isJsonRequest(request)) return jsonNoStore({ error: 'unsupported_media_type' }, 415);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: 'invalid_json' }, 400);
  }
  const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};

  const userId = normalizeUserId(fields.userId);
  if (userId === null) return jsonNoStore({ error: 'invalid_user_id' }, 400);
  const nickname = normalizeNickname(fields.nickname);
  if (nickname === false) return jsonNoStore({ error: 'invalid_nickname' }, 400);

  try {
    await ensureSendbirdUser(userId, nickname ?? userId);
    const response = jsonNoStore({ userId, nickname });
    setSessionCookie(response, { userId, nickname: nickname ?? undefined });
    return response;
  } catch (error) {
    return serverErrorResponse(error, 'POST /api/auth/sign-in');
  }
}
