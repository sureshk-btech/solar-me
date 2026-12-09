import nodemailer from 'nodemailer';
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
  }) => Promise<{ id?: string; error?: string; errorCode?: string }>;
}

export interface ContactTransportConfig {
  gmailUser?: string;
  gmailAppPassword?: string;
  resendApiKey?: string;
  contactEmail?: string;
  fromEmail?: string;
  mailSender?: MailSender;
}

export interface ContactProcessResult {
  status: number;
  body: {
    ok: boolean;
    message: string;
    errorCode?: string;
    errors?: Record<string, string>;
  };
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

interface SmtpLikeError {
  code?: string;
  responseCode?: number;
  command?: string;
  message?: string;
}

function createGmailSender(user: string, appPassword: string): MailSender {
  const cleanedPass = appPassword.replace(/\s+/g, '');

  const buildTransport = (port: 465 | 587) =>
    nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port,
      secure: port === 465,
      requireTLS: port === 587,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: {
        user,
        pass: cleanedPass,
      },
    });

  return {
    send: async (params) => {
      const mailOptions = {
        from: params.from,
        to: params.to,
        replyTo: params.replyTo,
        subject: params.subject,
        text: params.text,
        html: params.html,
      };

      try {
        const info = await buildTransport(465).sendMail(mailOptions);
        return { id: info.messageId };
      } catch (primaryErr) {
        const errObj = (primaryErr ?? {}) as SmtpLikeError;
        const primaryCode = errObj.code || (errObj.responseCode ? `SMTP_${errObj.responseCode}` : 'SMTP_ERROR');

        // Retry over port 587 STARTTLS if port 465 hit a socket/connection timeout
        if (primaryCode === 'ETIMEDOUT' || primaryCode === 'ESOCKET' || primaryCode === 'ECONNECTION') {
          try {
            const info = await buildTransport(587).sendMail(mailOptions);
            return { id: info.messageId };
          } catch (fallbackErr) {
            const fbObj = (fallbackErr ?? {}) as SmtpLikeError;
            const fbCode = fbObj.code || (fbObj.responseCode ? `SMTP_${fbObj.responseCode}` : 'SMTP_ERROR');
            console.error('[contact] Gmail SMTP 465 & 587 failed:', {
              code: fbObj.code,
              responseCode: fbObj.responseCode,
              command: fbObj.command,
              message: fbObj.message,
            });
            return { error: fbObj.message || 'Gmail SMTP delivery failed.', errorCode: fbCode };
          }
        }

        console.error('[contact] Gmail SMTP failed:', {
          code: errObj.code,
          responseCode: errObj.responseCode,
          command: errObj.command,
          message: errObj.message,
        });
        return {
          error: errObj.message || 'Gmail SMTP delivery failed.',
          errorCode: primaryCode,
        };
      }
    },
  };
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

function cleanEnv(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getActiveEmailProvider(config: ContactTransportConfig = {}): {
  provider: 'custom' | 'gmail' | 'resend' | 'none';
  configured: boolean;
  checks: {
    GMAIL_USER: boolean;
    GMAIL_APP_PASSWORD: boolean;
    CONTACT_EMAIL: boolean;
    RESEND_API_KEY: boolean;
  };
} {
  const gmailUser = cleanEnv(config.gmailUser ?? process.env.GMAIL_USER);
  const gmailAppPassword = cleanEnv(
    config.gmailAppPassword ?? process.env.GMAIL_APP_PASSWORD,
  );
  const resendApiKey = cleanEnv(config.resendApiKey ?? process.env.RESEND_API_KEY);
  const contactEmail = cleanEnv(config.contactEmail ?? process.env.CONTACT_EMAIL);

  const checks = {
    GMAIL_USER: Boolean(gmailUser),
    GMAIL_APP_PASSWORD: Boolean(gmailAppPassword),
    CONTACT_EMAIL: Boolean(contactEmail),
    RESEND_API_KEY: Boolean(resendApiKey),
  };

  if (config.mailSender && (contactEmail || gmailUser)) {
    return { provider: 'custom', configured: true, checks };
  }
  if (gmailUser && gmailAppPassword) {
    return { provider: 'gmail', configured: true, checks };
  }
  if (resendApiKey && contactEmail) {
    return { provider: 'resend', configured: true, checks };
  }
  return { provider: 'none', configured: false, checks };
}

export async function processContactSubmission(
  rawBody: unknown,
  config: ContactTransportConfig = {},
): Promise<ContactProcessResult> {
  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : undefined;

  // Honeypot check: bots filling hidden "website" field are rejected without sending email
  if (
    bodyObj &&
    typeof bodyObj.website === 'string' &&
    bodyObj.website.trim().length > 0
  ) {
    return {
      status: 400,
      body: {
        ok: false,
        message: 'Transmission could not be verified.',
      },
    };
  }

  const parsed = contactSchema.safeParse(bodyObj);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: 400,
      body: {
        ok: false,
        message: 'Please review the highlighted fields and try again.',
        errors: fieldErrors,
      },
    };
  }

  const gmailUser = cleanEnv(config.gmailUser ?? process.env.GMAIL_USER);
  const gmailAppPassword = cleanEnv(
    config.gmailAppPassword ?? process.env.GMAIL_APP_PASSWORD,
  );
  const resendApiKey = cleanEnv(config.resendApiKey ?? process.env.RESEND_API_KEY);
  const contactEmail =
    cleanEnv(config.contactEmail ?? process.env.CONTACT_EMAIL) || gmailUser;

  let sender: MailSender | null = null;
  let fromEmail = cleanEnv(config.fromEmail ?? process.env.FROM_EMAIL);

  if (config.mailSender) {
    sender = config.mailSender;
    if (!fromEmail) {
      fromEmail = gmailUser
        ? `Suresh Kumar Portfolio <${gmailUser}>`
        : 'Suresh Kumar Portfolio <onboarding@resend.dev>';
    }
  } else if (gmailUser && gmailAppPassword) {
    sender = createGmailSender(gmailUser, gmailAppPassword);
    if (!fromEmail) {
      fromEmail = `Suresh Kumar Portfolio <${gmailUser}>`;
    }
  } else if (resendApiKey) {
    sender = createResendSender(resendApiKey);
    if (!fromEmail) {
      fromEmail = 'Suresh Kumar Portfolio <onboarding@resend.dev>';
    }
  }

  if (!sender || !contactEmail) {
    return {
      status: 503,
      body: {
        ok: false,
        message:
          'Email delivery is not yet configured on the server. Set GMAIL_USER & GMAIL_APP_PASSWORD (or RESEND_API_KEY & CONTACT_EMAIL) in your environment variables.',
      },
    };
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
      subject: `[Solar Me] ${subject}`,
      text: `From: ${name} <${email}>\nSubject: ${subject}\n\n${message}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; line-height: 1.6; max-width: 600px;">
          <p style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #64748b; margin-bottom: 16px;">
            SURESH KUMAR — Incoming Portfolio Transmission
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
      console.error('[contact] Email provider error:', {
        errorCode: result.errorCode ?? 'PROVIDER_ERROR',
        message: result.error,
      });
      return {
        status: 502,
        body: {
          ok: false,
          message:
            'The email service could not deliver your message right now. Please try again shortly.',
          errorCode: result.errorCode ?? 'PROVIDER_ERROR',
        },
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        message:
          'Your message actually survived the void. I will read it personally and reply once my coffee kicks in.',
      },
    };
  } catch {
    return {
      status: 502,
      body: {
        ok: false,
        message: 'Unexpected error while sending your message. Please try again later.',
      },
    };
  }
}
