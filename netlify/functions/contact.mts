import { processContactSubmission } from '../../server/lib/contactCore.ts';

const MAX_BODY_BYTES = 16 * 1024;

interface NetlifyGlobal {
  Netlify?: {
    env?: {
      get: (key: string) => string | undefined;
    };
  };
}

function readEnv(key: string): string | undefined {
  return (globalThis as NetlifyGlobal).Netlify?.env?.get(key) ?? process.env[key];
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json(
      { ok: false, message: 'Method not allowed.' },
      { status: 405, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return Response.json(
      { ok: false, message: 'Unable to read request body.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
    return Response.json(
      { ok: false, message: 'Message payload is too large.' },
      { status: 413, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = rawText ? JSON.parse(rawText) : {};
  } catch {
    return Response.json(
      { ok: false, message: 'Invalid JSON payload.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const result = await processContactSubmission(parsedBody, {
    gmailUser: readEnv('GMAIL_USER'),
    gmailAppPassword: readEnv('GMAIL_APP_PASSWORD'),
    resendApiKey: readEnv('RESEND_API_KEY'),
    contactEmail: readEnv('CONTACT_EMAIL'),
    fromEmail: readEnv('FROM_EMAIL'),
  });

  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export const config = {
  path: '/api/contact',
  method: 'POST',
  rateLimit: {
    action: 'rate_limit',
    aggregateBy: 'ip',
    windowSize: 900,
    windowLimit: 5,
  },
} as const;
