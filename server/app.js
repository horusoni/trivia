import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { sameOrigin } from './middleware/auth.js';
import { apiErrors } from './middleware/errors.js';
import { adminRouter } from './routes/admin.js';
import { mediaRouter } from './routes/media.js';
import { pageErrors, pagesRouter } from './routes/pages.js';
import { publicRouter } from './routes/public.js';

// Só monta o app. Quem escuta uma porta é server/local.js; na Vercel o próprio
// api/index.js entrega este app à plataforma.
const app = express();
const dev = process.env.TRIVIA_DEV === '1';

app.disable('x-powered-by');
// Nem o tratador padrão do Express pode mostrar a pilha de erros em produção.
if (config.isProduction) app.set('env', 'production');
// Na Vercel há exatamente um proxy confiável à frente da função.
app.set('trust proxy', config.onVercel ? 1 : false);
app.set('query parser', 'simple');

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      fontSrc: ["'self'", 'data:'],
      connectSrc: dev ? ["'self'", 'ws:'] : ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
  strictTransportSecurity: config.isProduction ? { maxAge: 31536000, includeSubDomains: false } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));

const api = express.Router();
api.use(sameOrigin);
api.use('/public', publicRouter);
api.use('/admin', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
// O envio de imagens usa corpo binário e tem o próprio leitor, na rota.
const json = express.json({ limit: '200kb' });
api.use('/admin', (req, res, next) => (req.path.startsWith('/media') ? next() : json(req, res, next)), adminRouter);
api.use((_req, res) => res.status(404).json({ error: { message: 'Rota não encontrada.' } }));

app.use('/api', api);
app.use('/media', mediaRouter);
app.use('/api', apiErrors);
app.use('/media', apiErrors);
app.use(pagesRouter);
app.use(pageErrors);

export default app;
