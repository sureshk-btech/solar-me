import { useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import {
  submitContactForm,
  validateContactFields,
  type ContactValidationErrors,
} from '../../services/contactService';
import type { ContactPayload, SiteConfig } from '../../types/orbit';

interface ContactFormProps {
  config: SiteConfig['contact'];
  accentColor: string;
}

const INITIAL_FORM: ContactPayload = {
  name: '',
  email: '',
  subject: '',
  message: '',
  website: '',
};

export function ContactForm({ config, accentColor }: ContactFormProps) {
  const [values, setValues] = useState<ContactPayload>(INITIAL_FORM);
  const [errors, setErrors] = useState<ContactValidationErrors>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [serverMessage, setServerMessage] = useState('');

  const handleChange =
    (field: keyof ContactPayload) =>
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const nextValue = e.target.value;
      setValues((prev) => ({ ...prev, [field]: nextValue }));

      if (field !== 'website' && errors[field]) {
        setErrors((prev) => {
          const copy = { ...prev };
          delete copy[field];
          return copy;
        });
      }
      if (status === 'error') {
        setStatus('idle');
        setServerMessage('');
      }
    };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clientErrors = validateContactFields(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setStatus('idle');
      return;
    }

    setErrors({});
    setStatus('submitting');
    setServerMessage('');

    const result = await submitContactForm(values, config.errorFallback);

    if (result.ok) {
      setStatus('success');
      setServerMessage(result.message || config.successMessage);
      setValues(INITIAL_FORM);
    } else {
      setStatus('error');
      setServerMessage(result.message);
      if (result.errors) {
        setErrors(result.errors as ContactValidationErrors);
      }
    }
  };

  if (status === 'success') {
    return (
      <div
        className="contact-status contact-status--success"
        role="status"
        aria-live="polite"
        data-testid="contact-success"
      >
        <CheckCircle2 size={20} strokeWidth={1.6} aria-hidden="true" />
        <div>
          <h4 className="contact-status__title">{config.successTitle}</h4>
          <p className="contact-status__body">{serverMessage || config.successMessage}</p>
          <button
            type="button"
            className="contact-reset-btn"
            onClick={() => {
              setStatus('idle');
              setServerMessage('');
            }}
          >
            {config.sendAnotherLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="contact-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label={config.formTitle}
      style={{ ['--form-accent' as string]: accentColor }}
      data-testid="contact-form"
    >
      <div className="contact-form__header">
        <h3 className="contact-form__title">{config.formTitle}</h3>
        <p className="contact-form__subtitle">{config.formSubtitle}</p>
      </div>

      {/* Hidden honeypot field for spam protection */}
      <div className="contact-honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website ?? ''}
          onChange={handleChange('website')}
        />
      </div>

      <div className="contact-form__row">
        <div className="contact-field">
          <label htmlFor="contact-name" className="contact-field__label">
            {config.fields.name.label}
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            placeholder={config.fields.name.placeholder}
            value={values.name}
            onChange={handleChange('name')}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'contact-name-error' : undefined}
            className={`contact-field__input ${errors.name ? 'has-error' : ''}`}
          />
          {errors.name && (
            <span id="contact-name-error" className="contact-field__error" role="alert">
              {errors.name}
            </span>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="contact-email" className="contact-field__label">
            {config.fields.email.label}
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder={config.fields.email.placeholder}
            value={values.email}
            onChange={handleChange('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            className={`contact-field__input ${errors.email ? 'has-error' : ''}`}
          />
          {errors.email && (
            <span id="contact-email-error" className="contact-field__error" role="alert">
              {errors.email}
            </span>
          )}
        </div>
      </div>

      <div className="contact-field">
        <label htmlFor="contact-subject" className="contact-field__label">
          {config.fields.subject.label}
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          required
          placeholder={config.fields.subject.placeholder}
          value={values.subject}
          onChange={handleChange('subject')}
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
          className={`contact-field__input ${errors.subject ? 'has-error' : ''}`}
        />
        {errors.subject && (
          <span id="contact-subject-error" className="contact-field__error" role="alert">
            {errors.subject}
          </span>
        )}
      </div>

      <div className="contact-field">
        <label htmlFor="contact-message" className="contact-field__label">
          {config.fields.message.label}
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={3}
          required
          placeholder={config.fields.message.placeholder}
          value={values.message}
          onChange={handleChange('message')}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : undefined}
          className={`contact-field__textarea ${errors.message ? 'has-error' : ''}`}
        />
        {errors.message && (
          <span id="contact-message-error" className="contact-field__error" role="alert">
            {errors.message}
          </span>
        )}
      </div>

      {status === 'error' && serverMessage && (
        <div
          className="contact-status contact-status--error"
          role="alert"
          data-testid="contact-error"
        >
          <AlertCircle size={16} strokeWidth={1.7} aria-hidden="true" />
          <span>{serverMessage}</span>
        </div>
      )}

      <button
        type="submit"
        className="contact-submit-btn"
        disabled={status === 'submitting'}
        data-testid="contact-submit-btn"
      >
        {status === 'submitting' ? (
          <>
            <Loader2 size={15} className="spin-icon" aria-hidden="true" />
            <span>{config.submittingLabel}</span>
          </>
        ) : (
          <>
            <Send size={15} strokeWidth={1.7} aria-hidden="true" />
            <span>{config.submitLabel}</span>
          </>
        )}
      </button>
    </form>
  );
}
