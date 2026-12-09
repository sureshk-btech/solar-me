// @vitest-environment node
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as vercelContactPost } from '../../api/contact.ts';
import { GET as vercelHealthGet } from '../../api/health.ts';
import { createApp } from '../index.ts';
import { getActiveEmailProvider, type MailSender } from '../lib/contactCore.ts';

const ISOLATED_ENV_KEYS = [
  'GMAIL_USER',
  'GMAIL_APP_PASSWORD',
  'RESEND_API_KEY',
  'CONTACT_EMAIL',
  'FROM_EMAIL',
  'VERCEL_ENV',
] as const;

type IsolatedEnvKey = (typeof ISOLATED_ENV_KEYS)[number];

let envSnapshot: Partial<Record<IsolatedEnvKey, string | undefined>> = {};

beforeEach(() => {
  envSnapshot = {};
  for (const key of ISOLATED_ENV_KEYS) {
    envSnapshot[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ISOLATED_ENV_KEYS) {
    const previous = envSnapshot[key];
    if (previous === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = previous;
    }
  }
});

describe('ORBIT Contact API (/api/contact)', () => {
  it('detects Gmail SMTP or Resend provider priority accurately', () => {
    expect(
      getActiveEmailProvider({
        gmailUser: 'btechsureshkumar@gmail.com',
        gmailAppPassword: 'abcd efgh ijkl mnop',
        resendApiKey: '',
        contactEmail: '',
      }),
    ).toMatchObject({ provider: 'gmail', configured: true });

    expect(
      getActiveEmailProvider({
        gmailUser: '',
        gmailAppPassword: '',
        resendApiKey: 're_test_123',
        contactEmail: 'btechsureshkumar@gmail.com',
      }),
    ).toMatchObject({ provider: 'resend', configured: true });

    expect(
      getActiveEmailProvider({
        gmailUser: '',
        gmailAppPassword: '',
        resendApiKey: '',
        contactEmail: '',
      }),
    ).toMatchObject({ provider: 'none', configured: false });
  });

  it('responds to /api/health', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.service).toBe('orbit-contact-api');
  });

  it('rejects invalid payloads with Zod field errors', async () => {
    const app = createApp({ contactEmail: 'suresh@example.com' });
    const res = await request(app).post('/api/contact').send({
      name: 'A',
      email: 'not-an-email',
      subject: '',
      message: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(res.body.errors).toHaveProperty('name');
    expect(res.body.errors).toHaveProperty('email');
    expect(res.body.errors).toHaveProperty('subject');
    expect(res.body.errors).toHaveProperty('message');
  });

  it('blocks honeypot spam submissions without invoking the mail sender', async () => {
    const send = vi.fn().mockResolvedValue({ id: 'msg_123' });
    const app = createApp({
      contactEmail: 'suresh@example.com',
      mailSender: { send },
    });

    const res = await request(app).post('/api/contact').send({
      name: 'Bot User',
      email: 'bot@spam.example',
      subject: 'Buy links',
      message: 'This is a spam message with enough characters.',
      website: 'https://spam.example',
    });

    expect(res.status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('returns 503 when email credentials are not configured (never fakes success)', async () => {
    const app = createApp({
      gmailUser: '',
      gmailAppPassword: '',
      resendApiKey: '',
      contactEmail: '',
    });

    const res = await request(app).post('/api/contact').send({
      name: 'Suresh Visitor',
      email: 'visitor@example.com',
      subject: 'Hello from Earth',
      message: 'Just testing if the server is honest about missing credentials.',
    });

    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
  });

  it('sends email with escaped HTML and replyTo when configured', async () => {
    const send = vi.fn<MailSender['send']>().mockResolvedValue({ id: 're_abc123' });
    const app = createApp({
      contactEmail: 'owner@orbit.dev',
      fromEmail: 'ORBIT <hello@orbit.dev>',
      mailSender: { send },
    });

    const res = await request(app).post('/api/contact').send({
      name: 'Maya <script>',
      email: 'maya@example.com',
      subject: 'Project Inquiry',
      message: 'Would love to collaborate on a 3D web experience.',
    });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    const sentPayload = send.mock.calls[0][0];
    expect(sentPayload.to).toBe('owner@orbit.dev');
    expect(sentPayload.replyTo).toBe('maya@example.com');
    expect(sentPayload.html).toContain('&lt;script&gt;');
    expect(sentPayload.html).not.toContain('<script>');
  });

  it('enforces rate limiting after max attempts', async () => {
    const send = vi.fn<MailSender['send']>().mockResolvedValue({ id: 're_1' });
    const app = createApp({
      contactEmail: 'owner@orbit.dev',
      mailSender: { send },
      rateLimitMax: 2,
    });

    const payload = {
      name: 'Rate Tester',
      email: 'rate@example.com',
      subject: 'Testing limits',
      message: 'This message tests the express rate limiter.',
    };

    const r1 = await request(app).post('/api/contact').send(payload);
    const r2 = await request(app).post('/api/contact').send(payload);
    const r3 = await request(app).post('/api/contact').send(payload);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.body.ok).toBe(false);
  });
});

describe('getActiveEmailProvider() and cleanEnv() environment parsing', () => {
  it('strips surrounding double/single quotes and whitespace and leaves CONTACT_EMAIL optional for Gmail', () => {
    process.env.GMAIL_USER = '  "btechsureshkumar@gmail.com"  ';
    process.env.GMAIL_APP_PASSWORD = "  'abcd efgh ijkl mnop'  ";

    expect(getActiveEmailProvider()).toEqual({
      provider: 'gmail',
      configured: true,
      checks: {
        GMAIL_USER: true,
        GMAIL_APP_PASSWORD: true,
        CONTACT_EMAIL: false,
        RESEND_API_KEY: false,
      },
    });
  });

  it('treats empty, whitespace-only, and quote-only env values as unconfigured', () => {
    process.env.GMAIL_USER = '   ""   ';
    process.env.GMAIL_APP_PASSWORD = "  '   ' ";
    process.env.RESEND_API_KEY = '   ';
    process.env.CONTACT_EMAIL = '""';

    expect(getActiveEmailProvider()).toEqual({
      provider: 'none',
      configured: false,
      checks: {
        GMAIL_USER: false,
        GMAIL_APP_PASSWORD: false,
        CONTACT_EMAIL: false,
        RESEND_API_KEY: false,
      },
    });
  });

  it('strips quotes from RESEND_API_KEY and CONTACT_EMAIL when falling back to Resend', () => {
    process.env.RESEND_API_KEY = '"re_live_example_123"';
    process.env.CONTACT_EMAIL = " 'btechsureshkumar@gmail.com' ";

    expect(getActiveEmailProvider()).toEqual({
      provider: 'resend',
      configured: true,
      checks: {
        GMAIL_USER: false,
        GMAIL_APP_PASSWORD: false,
        CONTACT_EMAIL: true,
        RESEND_API_KEY: true,
      },
    });
  });

  it('requires complete credential pairs and prefers Gmail over Resend in process.env', () => {
    process.env.GMAIL_USER = 'btechsureshkumar@gmail.com';
    expect(getActiveEmailProvider()).toEqual({
      provider: 'none',
      configured: false,
      checks: {
        GMAIL_USER: true,
        GMAIL_APP_PASSWORD: false,
        CONTACT_EMAIL: false,
        RESEND_API_KEY: false,
      },
    });

    delete process.env.GMAIL_USER;
    process.env.GMAIL_APP_PASSWORD = 'abcd efgh ijkl mnop';
    expect(getActiveEmailProvider()).toEqual({
      provider: 'none',
      configured: false,
      checks: {
        GMAIL_USER: false,
        GMAIL_APP_PASSWORD: true,
        CONTACT_EMAIL: false,
        RESEND_API_KEY: false,
      },
    });

    delete process.env.GMAIL_APP_PASSWORD;
    process.env.RESEND_API_KEY = 're_live_example_123';
    expect(getActiveEmailProvider()).toEqual({
      provider: 'none',
      configured: false,
      checks: {
        GMAIL_USER: false,
        GMAIL_APP_PASSWORD: false,
        CONTACT_EMAIL: false,
        RESEND_API_KEY: true,
      },
    });

    process.env.GMAIL_USER = '\n\t"btechsureshkumar@gmail.com"\r\n';
    process.env.GMAIL_APP_PASSWORD = "'abcd efgh ijkl mnop'";
    process.env.CONTACT_EMAIL = 'btechsureshkumar@gmail.com';
    expect(getActiveEmailProvider()).toEqual({
      provider: 'gmail',
      configured: true,
      checks: {
        GMAIL_USER: true,
        GMAIL_APP_PASSWORD: true,
        CONTACT_EMAIL: true,
        RESEND_API_KEY: true,
      },
    });
  });
});

describe('Vercel serverless /api/health handler (api/health.ts)', () => {
  it('returns 200 with solar-me-contact-api diagnostics and defaults vercelEnv to local when unconfigured', async () => {
    const res = await vercelHealthGet();
    expect(res.status).toBe(200);

    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      ok: true,
      service: 'solar-me-contact-api',
      vercelEnv: 'local',
      emailConfigured: false,
      provider: 'none',
      checks: {
        GMAIL_USER: false,
        GMAIL_APP_PASSWORD: false,
        CONTACT_EMAIL: false,
        RESEND_API_KEY: false,
      },
    });
  });

  it('reflects VERCEL_ENV and cleaned GMAIL_USER + GMAIL_APP_PASSWORD credentials', async () => {
    process.env.VERCEL_ENV = 'production';
    process.env.GMAIL_USER = ' "btechsureshkumar@gmail.com" ';
    process.env.GMAIL_APP_PASSWORD = " 'abcd efgh ijkl mnop' ";

    const res = await vercelHealthGet();
    expect(res.status).toBe(200);

    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      ok: true,
      service: 'solar-me-contact-api',
      vercelEnv: 'production',
      emailConfigured: true,
      provider: 'gmail',
      checks: {
        GMAIL_USER: true,
        GMAIL_APP_PASSWORD: true,
        CONTACT_EMAIL: false,
        RESEND_API_KEY: false,
      },
    });
  });

  it('reflects Resend provider and preview VERCEL_ENV when Gmail is not set', async () => {
    process.env.VERCEL_ENV = 'preview';
    process.env.RESEND_API_KEY = 're_preview_123';
    process.env.CONTACT_EMAIL = 'btechsureshkumar@gmail.com';

    const res = await vercelHealthGet();
    expect(res.status).toBe(200);

    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      ok: true,
      service: 'solar-me-contact-api',
      vercelEnv: 'preview',
      emailConfigured: true,
      provider: 'resend',
      checks: {
        GMAIL_USER: false,
        GMAIL_APP_PASSWORD: false,
        CONTACT_EMAIL: true,
        RESEND_API_KEY: true,
      },
    });
  });
});

describe('Vercel serverless /api/contact handler (api/contact.ts)', () => {
  let ipCounter = 10;
  function nextTestIp(): string {
    ipCounter += 1;
    return `198.51.100.${ipCounter}`;
  }

  function buildPostRequest(
    body: string | Record<string, unknown>,
    ip = nextTestIp(),
  ): Request {
    return new Request('https://suresh-me.vercel.app/api/contact', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': `${ip}, 10.0.0.1`,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  }

  it('rejects invalid JSON payloads with 400', async () => {
    const res = await vercelContactPost(buildPostRequest('{not-valid-json'));
    expect(res.status).toBe(400);

    const body = (await res.json()) as { ok: boolean; message: string };
    expect(body).toEqual({
      ok: false,
      message: 'Invalid JSON payload.',
    });
  });

  it('rejects payloads larger than 16 KB with 413', async () => {
    const oversizedBody = JSON.stringify({
      name: 'Oversize Tester',
      email: 'oversize@example.com',
      subject: 'Payload size limit check',
      message: 'x'.repeat(16 * 1024 + 64),
    });

    const res = await vercelContactPost(buildPostRequest(oversizedBody));
    expect(res.status).toBe(413);

    const body = (await res.json()) as { ok: boolean; message: string };
    expect(body).toEqual({
      ok: false,
      message: 'Message payload is too large.',
    });
  });

  it('rejects invalid fields with 400 and Zod errors', async () => {
    const res = await vercelContactPost(
      buildPostRequest({
        name: 'A',
        email: 'invalid-email',
        subject: '',
        message: 'short',
      }),
    );
    expect(res.status).toBe(400);

    const body = (await res.json()) as {
      ok: boolean;
      message: string;
      errors?: Record<string, string>;
    };
    expect(body.ok).toBe(false);
    expect(body.errors).toHaveProperty('name');
    expect(body.errors).toHaveProperty('email');
    expect(body.errors).toHaveProperty('subject');
    expect(body.errors).toHaveProperty('message');
  });

  it('rejects honeypot spam submissions with 400', async () => {
    const res = await vercelContactPost(
      buildPostRequest({
        name: 'Bot User',
        email: 'bot@spam.example',
        subject: 'Buy links',
        message: 'This spam message has enough characters to pass length validation.',
        website: 'https://spam.example',
      }),
    );
    expect(res.status).toBe(400);

    const body = (await res.json()) as { ok: boolean; message: string };
    expect(body).toEqual({
      ok: false,
      message: 'Transmission could not be verified.',
    });
  });

  it('returns 503 with configuration guidance when email env vars are missing', async () => {
    const res = await vercelContactPost(
      buildPostRequest({
        name: 'Suresh Visitor',
        email: 'visitor@example.com',
        subject: 'Checking Vercel config',
        message: 'Testing missing email environment variables returns 503.',
      }),
    );
    expect(res.status).toBe(503);

    const body = (await res.json()) as { ok: boolean; message: string };
    expect(body).toEqual({
      ok: false,
      message:
        'Email delivery is not yet configured on the server. Set GMAIL_USER & GMAIL_APP_PASSWORD (or RESEND_API_KEY & CONTACT_EMAIL) in your environment variables.',
    });
  });

  it('enforces 5-request rate limit per x-forwarded-for IP with 429', async () => {
    const rateLimitedIp = nextTestIp();
    const validPayload = {
      name: 'Rate Limit Visitor',
      email: 'ratelimit@example.com',
      subject: 'Rate limit verification',
      message: 'Testing the per-IP sliding window rate limiter on Vercel handler.',
    };

    for (let i = 0; i < 5; i += 1) {
      const res = await vercelContactPost(buildPostRequest(validPayload, rateLimitedIp));
      expect(res.status).toBe(503);
    }

    const blockedRes = await vercelContactPost(buildPostRequest(validPayload, rateLimitedIp));
    expect(blockedRes.status).toBe(429);

    const blockedBody = (await blockedRes.json()) as { ok: boolean; message: string };
    expect(blockedBody).toEqual({
      ok: false,
      message:
        'Too many transmissions from this address. Please wait a few minutes and try again.',
    });

    // Different IP remains unaffected
    const otherIpRes = await vercelContactPost(buildPostRequest(validPayload, nextTestIp()));
    expect(otherIpRes.status).toBe(503);
  });
});
