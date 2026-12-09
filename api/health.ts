import { getActiveEmailProvider } from '../server/lib/contactCore.ts';

export async function GET(): Promise<Response> {
  const status = getActiveEmailProvider();
  return Response.json({
    ok: true,
    service: 'solar-me-contact-api',
    vercelEnv: process.env.VERCEL_ENV || 'local',
    emailConfigured: status.configured,
    provider: status.provider,
    checks: status.checks,
  });
}
