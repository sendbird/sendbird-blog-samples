import type { NextRequest } from 'next/server';
import { isCrossSiteRequest, jsonNoStore } from '@/lib/server/http';
import { clearSessionCookie } from '@/lib/server/session';

// POST /api/auth/sign-out
// Request:  no body
// Response: 200 {"signedOut": true} and Set-Cookie: chatterly_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0
//           403 cross_site_request
//
// Ends Chatterly's session. The browser disconnects from Sendbird first (lib/client/session.ts signOut);
// after this the token route answers 401 for this browser.
export async function POST(request: NextRequest) {
  if (isCrossSiteRequest(request)) return jsonNoStore({ error: 'cross_site_request' }, 403);
  const response = jsonNoStore({ signedOut: true });
  clearSessionCookie(response);
  return response;
}
