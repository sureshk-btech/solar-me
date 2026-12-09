import type { ContactPayload, ContactResponse } from '../types/orbit';

export interface ContactValidationErrors {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContactFields(payload: ContactPayload): ContactValidationErrors {
  const errors: ContactValidationErrors = {};
  const name = payload.name.trim();
  const email = payload.email.trim();
  const subject = payload.subject.trim();
  const message = payload.message.trim();

  if (name.length < 2) {
    errors.name = 'Please enter at least 2 characters for your name.';
  } else if (name.length > 100) {
    errors.name = 'Name must be 100 characters or fewer.';
  }

  if (!email) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (subject.length < 2) {
    errors.subject = 'Please add a short subject line.';
  } else if (subject.length > 160) {
    errors.subject = 'Subject must be 160 characters or fewer.';
  }

  if (message.length < 10) {
    errors.message = 'Please share a bit more detail (at least 10 characters).';
  } else if (message.length > 4000) {
    errors.message = 'Message must be 4,000 characters or fewer.';
  }

  return errors;
}

export async function submitContactForm(
  payload: ContactPayload,
  fallbackError: string,
): Promise<ContactResponse> {
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => null)) as ContactResponse | null;

    if (!response.ok) {
      return {
        ok: false,
        message: data?.message ?? fallbackError,
        errors: data?.errors,
      };
    }

    return {
      ok: true,
      message: data?.message ?? 'Message sent successfully.',
    };
  } catch {
    return {
      ok: false,
      message: fallbackError,
    };
  }
}
