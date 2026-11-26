import 'server-only';
import { SENDBIRD_APP_ID } from '@/lib/sendbird/config';
import { SendbirdPlatformError, ServerConfigError } from './errors';

// Server-only calls to the Sendbird Chat Platform API. The API token is read here, at request time,
// from SENDBIRD_API_TOKEN (.env.local). It is sent to Sendbird only: never to the browser, never in a
// response body, never in a log line.
//
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/application/authenticating-a-user/authentication ("Using a session token")
// source: https://sendbird.com/docs/chat/platform-api/v3/user/managing-session-tokens/issue-a-session-token
//   POST https://api-{application_id}.sendbird.com/v3/users/{user_id}/token, body {expires_at} (Unix ms),
//   response {token, expires_at}; an unknown user gets 400 "User not found".
// source: https://sendbird.com/docs/chat/platform-api/v3/user/creating-users/create-a-user
//   POST https://api-{application_id}.sendbird.com/v3/users with user_id, nickname, profile_url (empty: no image).
// source: https://github.com/sendbird/sendbird-platform-sdk-javascript/blob/60ae82a20ac8a9dce8469902434e01308caa4521/src/api/UserApi.js
//   createAUser (POST /v3/users), viewAUser (GET /v3/users/{user_id}), createUserToken (POST /v3/users/{user_id}/token),
//   each sent with the api-token header.

const REQUEST_TIMEOUT_MS = 10_000;

/** Lifetime of each Sendbird session token Chatterly issues. The browser asks for a new one when it expires. */
export const SESSION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function platformSettings(): { baseUrl: string; apiToken: string } {
  const apiToken = (process.env.SENDBIRD_API_TOKEN ?? '').trim();
  const missing: string[] = [];
  if (!SENDBIRD_APP_ID) missing.push('NEXT_PUBLIC_SENDBIRD_APP_ID');
  if (!apiToken) missing.push('SENDBIRD_API_TOKEN');
  if (missing.length > 0) throw new ServerConfigError(missing);
  return { baseUrl: `https://api-${SENDBIRD_APP_ID}.sendbird.com/v3`, apiToken };
}

async function platformRequest(path: string, method: 'GET' | 'POST', body?: Record<string, unknown>): Promise<Response> {
  const { baseUrl, apiToken } = platformSettings();
  const headers: Record<string, string> = { 'Api-Token': apiToken, Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json; charset=utf8';
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

/** The Sendbird error code in a failed response body, when it has one. */
async function errorCode(response: Response): Promise<number | undefined> {
  try {
    const data: unknown = await response.json();
    if (typeof data === 'object' && data !== null && typeof (data as { code?: unknown }).code === 'number') {
      return (data as { code: number }).code;
    }
  } catch {
    // not JSON
  }
  return undefined;
}

async function userExists(userId: string): Promise<boolean> {
  const response = await platformRequest(`/users/${encodeURIComponent(userId)}`, 'GET');
  await response.body?.cancel();
  return response.ok;
}

/**
 * Makes sure the Sendbird user exists, so a session token can be issued for it.
 * A new user gets `nickname`; an existing user keeps theirs.
 */
export async function ensureSendbirdUser(userId: string, nickname: string): Promise<void> {
  if (await userExists(userId)) return;
  const created = await platformRequest('/users', 'POST', { user_id: userId, nickname, profile_url: '' });
  if (created.ok) {
    await created.body?.cancel();
    return;
  }
  const code = await errorCode(created);
  // Another sign-in may have created the same user a moment ago.
  if (await userExists(userId)) return;
  throw new SendbirdPlatformError('create the user', created.status, code);
}

/** Issues a Sendbird session token for `userId`. Call it only with the user ID of the signed-in session. */
export async function issueSessionToken(userId: string): Promise<{ token: string; expiresAt: number | null }> {
  const response = await platformRequest(`/users/${encodeURIComponent(userId)}/token`, 'POST', {
    expires_at: Date.now() + SESSION_TOKEN_TTL_MS,
  });
  if (!response.ok) throw new SendbirdPlatformError('issue a session token', response.status, await errorCode(response));
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    // A parse error message can quote the body, which holds the token: report only that it failed.
    throw new SendbirdPlatformError('issue a session token (the response was not JSON)', response.status);
  }
  const token = typeof data === 'object' && data !== null ? (data as { token?: unknown }).token : undefined;
  const expiresAt = typeof data === 'object' && data !== null ? (data as { expires_at?: unknown }).expires_at : undefined;
  if (typeof token !== 'string' || token.length === 0) {
    throw new SendbirdPlatformError('issue a session token (the response had no token)', response.status);
  }
  return { token, expiresAt: typeof expiresAt === 'number' ? expiresAt : null };
}
