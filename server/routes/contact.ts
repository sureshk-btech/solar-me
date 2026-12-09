import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import {
  contactSchema,
  processContactSubmission,
  type ContactTransportConfig,
  type MailSender,
  type ValidatedContact,
} from '../lib/contactCore.ts';

export { contactSchema };
export type { MailSender, ValidatedContact };

export interface ContactRouterConfig extends ContactTransportConfig {
  rateLimitMax?: number;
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
      message:
        'Too many transmissions from this address. Please wait a few minutes and try again.',
    },
  });

  router.post('/contact', limiter, async (req: Request, res: Response) => {
    const result = await processContactSubmission(req.body, config);
    res.status(result.status).json(result.body);
  });

  return router;
}
