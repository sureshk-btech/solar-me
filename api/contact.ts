import { processContactSubmission } from '../server/lib/contactCore.ts';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 5;
const MAX_BODY_BYTES = 16 * 1024;

// Lightweight per-instance sliding window rate limiter for Vercel serverless functions
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip') || 'unknown';
}

export async function POST(request: Request): Promise<Response> {
  const ip = getClientIp(request);
  if (isRateLimited(ip)) {
    return Response.json(
      {
        ok: false,
        message:
          'Too many transmissions from this address. Please wait a few minutes and try again.',
      },
      { status: 429 },
    );
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return Response.json(
      { ok: false, message: 'Unable to read request body.' },
      { status: 400 },
    );
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return Response.json(
      { ok: false, message: 'Message payload is too large.' },
      { status: 413 },
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = rawText ? JSON.parse(rawText) : {};
  } catch {
    return Response.json(
      { ok: false, message: 'Invalid JSON payload.' },
      { status: 400 },
    );
  }

  const result = await processContactSubmission(parsedBody);
  return Response.json(result.body, { status: result.status });
}
