import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createContactRouter, type ContactRouterConfig } from './routes/contact.ts';

export function createApp(contactConfig?: ContactRouterConfig) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST'],
    }),
  );

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'orbit-contact-api',
      emailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.CONTACT_EMAIL),
    });
  });

  app.use('/api', createContactRouter(contactConfig));

  return app;
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('server/index.ts') || process.argv[1].endsWith('server/index.js'));

if (isDirectRun) {
  const port = Number(process.env.PORT || 3001);
  const app = createApp();
  app.listen(port, () => {
    console.log(`[ORBIT API] listening on http://localhost:${port}`);
  });
}
