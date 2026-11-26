import type { NextRequest } from 'next/server';
import { serverErrorResponse } from '@/lib/server/errors';
import { isCrossSiteRequest, jsonNoStore } from '@/lib/server/http';
import { issueSessionToken } from '@/lib/server/sendbird-platform';
import { SESSION_COOKIE_NAME, clearSessionCookie, readSessionCookieValue, setSessionCookie } from '@/lib/server/session';

// POST /api/sendbird/token
// Request:  the chatterly_session cookie. Nothing else is read: no query string, no body, no header names a user.
// Response: 200 {"userId", "nickname", "token", "expiresAt"} — a Sendbird session token for the signed-in user only
//           (expiresAt: Unix ms), and the session cookie renewed for another 7 days
//           401 {"error": "not_signed_in"} (no cookie) | {"error": "invalid_session"} (altered or expired cookie; cleared)
//           403 cross_site_request, 500 server_not_configured | internal_error, 502 sendbird_request_failed
//           Every response has Cache-Control: no-store. GET and other methods get 405 from Next.js.
//
// The browser calls this before it connects and again whenever the Sendbird SDK asks for a new token
// (SessionHandler.onSessionTokenRequired in components/chatterly/SignedInChat.tsx).
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/application/authenticating-a-user/authentication ("Set a session handler")
// source: https://sendbird.com/docs/chat/platform-api/v3/user/managing-session-tokens/issue-a-session-token
export async function POST(request: NextRequest) {
  if (isCrossSiteRequest(request)) return jsonNoStore({ error: 'cross_site_request' }, 403);
  try {
    const result = readSessionCookieValue(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!result.ok) {
      const response = jsonNoStore({ error: result.reason === 'missing' ? 'not_signed_in' : 'invalid_session' }, 401);
      if (result.reason === 'invalid') clearSessionCookie(response);
      return response;
    }

    // The only user this route ever issues a token for: the one in the signed session cookie.
    const { userId, nickname } = result.session;
    const { token, expiresAt } = await issueSessionToken(userId);
    const response = jsonNoStore({ userId, nickname: nickname ?? null, token, expiresAt });
    setSessionCookie(response, result.session);
    return response;
  } catch (error) {
    return serverErrorResponse(error, 'POST /api/sendbird/token');
  }
}
