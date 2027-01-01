import { createHash, randomBytes } from 'node:crypto';
import type { HandlerEvent, HandlerResponse } from '@netlify/functions';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BASE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export function jsonResponse(
  statusCode: number,
  payload: Record<string, unknown>,
): HandlerResponse {
  return {
    statusCode,
    headers: BASE_HEADERS,
    body: JSON.stringify(payload),
  };
}

export function methodNotAllowed(allowed: string): HandlerResponse {
  return {
    statusCode: 405,
    headers: { ...BASE_HEADERS, Allow: allowed },
    body: JSON.stringify({ error: `Method not allowed. Use ${allowed}.` }),
  };
}

export function parseJsonBody<T extends Record<string, unknown>>(
  event: HandlerEvent,
): T | null {
  if (!event.body) return null;
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function generateInviteToken(): { rawToken: string; tokenHash: string } {
  const rawToken = randomBytes(24).toString('hex'); // 192 bits of CSPRNG entropy
  return { rawToken, tokenHash: sha256Hex(rawToken) };
}

export function resolveAppBaseUrl(event: HandlerEvent): string {
  const envUrl = process.env.APP_BASE_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }

  const originHeader =
    event.headers.origin || event.headers.Origin || event.headers.referer || event.headers.Referer;
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin.replace(/\/+$/, '');
      }
    } catch {
      // Ignore malformed header
    }
  }

  return 'http://localhost:8888';
}
