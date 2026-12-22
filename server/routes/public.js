import { Router } from 'express';
import { getDb } from '../db.js';
import { HttpError } from '../lib/http.js';
import { contactInfo, getContent, getProduct, getProducts, getServices, getSettings } from '../lib/publicData.js';

export const publicRouter = Router();

publicRouter.use((_req, res, next) => { res.set('Cache-Control', 'public, max-age=0, s-maxage=10'); next(); });

publicRouter.get('/products', async (_req, res) => res.json({ items: await getProducts() }));

publicRouter.get('/products/:slug', async (req, res) => {
  const item = await getProduct(req.params.slug);
  if (!item) throw new HttpError(404, 'Solução não encontrada.');
  res.json({ item });
});

publicRouter.get('/services', async (_req, res) => res.json({ items: await getServices() }));
publicRouter.get('/content', async (_req, res) => res.json({ data: await getContent() }));

publicRouter.get('/contact', async (_req, res) => {
  const [settings, content] = await Promise.all([getSettings(), getContent()]);
  const social = Object.fromEntries(Object.entries(settings.social).filter(([, url]) => url));
  res.json({ data: { ...contactInfo(settings, content.contact.whatsappMessage), social } });
});

publicRouter.get('/health', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  await (await getDb()).command({ ping: 1 });
  res.json({ status: 'ok' });
});

publicRouter.use((_req, _res) => { throw new HttpError(404, 'Rota não encontrada.'); });
