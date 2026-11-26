import 'server-only';
import type { NextResponse } from 'next/server';
import { jsonNoStore } from './http';

/** A server-only setting is missing. `missing` holds variable names, never values. */
export class ServerConfigError extends Error {
  readonly missing: string[];

  constructor(missing: string[]) {
    super(`Missing server setting: ${missing.join(', ')}`);
    this.name = 'ServerConfigError';
    this.missing = missing;
  }
}

/** The Sendbird Platform API refused or failed a request. Holds no token and no request header. */
export class SendbirdPlatformError extends Error {
  readonly status: number;
  readonly code: number | undefined;

  constructor(operation: string, status: number, code?: number) {
    super(`The Sendbird Platform API could not ${operation} (HTTP ${status}${code === undefined ? '' : `, Sendbird code ${code}`})`);
    this.name = 'SendbirdPlatformError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Logs what went wrong on the server and answers the browser without details. The log names
 * variables and Sendbird error codes only: never a token, the API token, or a request header.
 */
export function serverErrorResponse(error: unknown, route: string): NextResponse {
  if (error instanceof ServerConfigError) {
    console.error(`[chatterly] ${route}: ${error.message}. Add it to .env.local and restart the server.`);
    return jsonNoStore({ error: 'server_not_configured' }, 500);
  }
  if (error instanceof SendbirdPlatformError) {
    console.error(`[chatterly] ${route}: ${error.message}`);
    return jsonNoStore({ error: 'sendbird_request_failed' }, 502);
  }
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error';
  console.error(`[chatterly] ${route}: ${detail}`);
  return jsonNoStore({ error: 'internal_error' }, 500);
}
