// Browser calls to Chatterly's own Route Handlers (app/api/...). The browser never sees the Sendbird
// API token: the server keeps it, and /api/sendbird/token hands back only the signed-in user's
// Sendbird session token.

export type SessionTokenResult =
  | { kind: 'token'; userId: string; nickname?: string; token: string }
  | { kind: 'signed-out' };

const ERROR_TEXT: Record<string, string> = {
  invalid_user_id: 'Use up to 80 letters, digits, or . _ @ - for the user ID.',
  invalid_nickname: 'Use up to 80 characters for the display name.',
  server_not_configured: 'The server is missing its Sendbird or session settings. Check the server log.',
  sendbird_request_failed: 'Sendbird did not accept the request from the server. Check the server log.',
  cross_site_request: 'This request came from another site and was refused.',
};

async function post(path: string, body?: Record<string, unknown>): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await response.json();
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function failure(data: Record<string, unknown>, status: number): Error {
  const code = typeof data.error === 'string' ? data.error : '';
  return new Error(ERROR_TEXT[code] ?? `The request failed (HTTP ${status}${code ? `, ${code}` : ''}).`);
}

/** Asks the server for a Sendbird session token for whoever is signed in to Chatterly in this browser. */
export async function requestSessionToken(): Promise<SessionTokenResult> {
  const response = await post('/api/sendbird/token');
  if (response.status === 401) return { kind: 'signed-out' };
  const data = await readJson(response);
  if (!response.ok) throw failure(data, response.status);
  if (typeof data.userId !== 'string' || typeof data.token !== 'string') {
    throw new Error('The token route answered without a user ID or token.');
  }
  return {
    kind: 'token',
    userId: data.userId,
    nickname: typeof data.nickname === 'string' && data.nickname ? data.nickname : undefined,
    token: data.token,
  };
}

/** Starts the Chatterly session (an HttpOnly cookie the server sets). */
export async function requestSignIn(userId: string, nickname: string): Promise<void> {
  const response = await post('/api/auth/sign-in', { userId, nickname: nickname || undefined });
  if (!response.ok) throw failure(await readJson(response), response.status);
}

/** Ends the Chatterly session (the server clears the cookie). */
export async function requestSignOut(): Promise<void> {
  const response = await post('/api/auth/sign-out');
  if (!response.ok) throw failure(await readJson(response), response.status);
}
