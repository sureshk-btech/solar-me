import { getActiveEmailProvider } from '../../server/lib/contactCore.ts';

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

export default async function handler(): Promise<Response> {
  const status = getActiveEmailProvider({
    gmailUser: readEnv('GMAIL_USER'),
    gmailAppPassword: readEnv('GMAIL_APP_PASSWORD'),
    resendApiKey: readEnv('RESEND_API_KEY'),
    contactEmail: readEnv('CONTACT_EMAIL'),
  });

  return Response.json(
    {
      ok: true,
      service: 'solar-me-contact-api',
      platform: 'netlify',
      deployContext: readEnv('CONTEXT') || 'local',
      emailConfigured: status.configured,
      provider: status.provider,
      checks: status.checks,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export const config = {
  path: '/api/health',
  method: 'GET',
} as const;
