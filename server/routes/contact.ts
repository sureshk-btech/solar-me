import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { Resend } from 'resend';
import { z } from 'zod';

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter at least 2 characters for your name.')
    .max(100, 'Name must be 100 characters or fewer.'),
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  subject: z
    .string()
    .trim()
    .min(2, 'Please add a short subject line.')
    .max(160, 'Subject must be 160 characters or fewer.'),
  message: z
    .string()
    .trim()
    .min(10, 'Please share a bit more detail (at least 10 characters).')
    .max(4000, 'Message must be 4,000 characters or fewer.'),
  website: z.string().max(200).optional(),
});

export type ValidatedContact = z.infer<typeof contactSchema>;

export interface MailSender {
  send: (params: {
    from: string;
    to: string;
    replyTo: string;
    subject: string;
    text: string;
    html: string;
  }) => Promise<{ id?: string; error?: string }>;
}

export interface ContactRouterConfig {
  resendApiKey?: string;
  contactEmail?: string;
  fromEmail?: string;
  mailSender?: MailSender;
  rateLimitMax?: number;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createResendSender(apiKey: string): MailSender {
  const resend = new Resend(apiKey);
  return {
    send: async (params) => {
      const { data, error } = await resend.emails.send({
        from: params.from,
        to: params.to,
        replyTo: params.replyTo,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });

      if (error) {
        return { error: error.message || 'Email provider rejected the transmission.' };
      }
      return { id: data?.id };
    },
  };
}

export function createContactRouter(config: ContactRouterConfig = {}) {
  const router = Router();

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.rateLimitMax ?? 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      ok: false,
      message: 'Too many transmissions from this address. Please wait a few minutes and try again.',
    },
  });

  router.post('/contact', limiter, async (req: Request, res: Response) => {
    const rawBody = req.body as Record<string, unknown> | undefined;

    // Honeypot check: bots filling hidden "website" field are rejected without sending email
    if (
      rawBody &&
      typeof rawBody.website === 'string' &&
      rawBody.website.trim().length > 0
    ) {
      res.status(400).json({
        ok: false,
        message: 'Transmission could not be verified.',
      });
      return;
    }

    const parsed = contactSchema.safeParse(rawBody);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      res.status(400).json({
        ok: false,
        message: 'Please review the highlighted fields and try again.',
        errors: fieldErrors,
      });
      return;
    }

    const resendApiKey = config.resendApiKey ?? process.env.RESEND_API_KEY;
    const contactEmail = config.contactEmail ?? process.env.CONTACT_EMAIL;
    const fromEmail =
      config.fromEmail ??
      process.env.FROM_EMAIL ??
      'ORBIT Portfolio <onboarding@resend.dev>';

    const sender =
      config.mailSender ??
      (resendApiKey ? createResendSender(resendApiKey) : null);

    if (!sender || !contactEmail) {
      res.status(503).json({
        ok: false,
        message:
          'Email delivery is not yet configured on the server. Set RESEND_API_KEY and CONTACT_EMAIL in .env to enable live transmissions.',
      });
      return;
    }

    const { name, email, subject, message } = parsed.data;
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message).replaceAll('\n', '<br />');

    try {
      const result = await sender.send({
        from: fromEmail,
        to: contactEmail,
        replyTo: email,
        subject: `[ORBIT] ${subject}`,
        text: `From: ${name} <${email}>\nSubject: ${subject}\n\n${message}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; line-height: 1.6; max-width: 600px;">
            <p style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #64748b; margin-bottom: 16px;">
              ORBIT — Incoming Transmission
            </p>
            <h2 style="margin: 0 0 12px; font-size: 20px;">${safeSubject}</h2>
            <p style="margin: 0 0 16px; color: #334155;">
              <strong>${safeName}</strong> &lt;${safeEmail}&gt;
            </p>
            <div style="padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
              ${safeMessage}
            </div>
          </div>
        `,
      });

      if (result.error) {
        res.status(502).json({
          ok: false,
          message: 'The email service could not deliver your message right now. Please try again shortly.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        message: 'Your message made it across the void. I will read it and reply soon.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        message: 'Unexpected error while sending your message. Please try again later.',
      });
    }
  });

  return router;
}
