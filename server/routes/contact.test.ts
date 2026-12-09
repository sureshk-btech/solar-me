// @vitest-environment node
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../index.ts';
import { getActiveEmailProvider, type MailSender } from '../lib/contactCore.ts';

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
