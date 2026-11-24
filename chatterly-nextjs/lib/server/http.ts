import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';

// Every Chatterly API response is personal (a session cookie or a Sendbird session token), so no
// browser, proxy, or CDN may store it.
const NO_STORE = 'no-store, max-age=0';

export function jsonNoStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': NO_STORE, Pragma: 'no-cache' } });
}

/**
 * True for a request that a browser sent from another site. Browsers send Sec-Fetch-Site and Origin
 * on a POST; a page on another site must not sign a visitor in or out, or mint a token with their
 * cookie. Requests without these headers (curl, server-to-server) are not browser cross-site requests.
 */
export function isCrossSiteRequest(request: NextRequest): boolean {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

/** True when the request says its body is JSON. A browser cannot send that from another site without CORS. */
export function isJsonRequest(request: NextRequest): boolean {
  return (request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json');
}
