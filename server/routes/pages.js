import { Router } from 'express';
import { getContent, getProduct, getProducts, getServices, getSettings, getSitemapProducts, offlineData } from '../lib/publicData.js';
import { escapeHtml } from '../views/html.js';
import { adminPage } from '../views/admin.js';
import { homePage } from '../views/home.js';
import { notFoundPage, productPage } from '../views/product.js';

export const pagesRouter = Router();

// A CDN guarda a página por 10 s: protege o Atlas em picos de acesso e uma
// publicação feita no painel aparece quase de imediato.
const PAGE_CACHE = 'public, max-age=0, s-maxage=10, must-revalidate';

const siteOrigin = (req, settings) => (settings.seo.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');

const load = async () => {
  const [content, settings, products, services] = await Promise.all([getContent(), getSettings(), getProducts(), getServices()]);
  return { content, settings, products, services };
};

pagesRouter.get('/', async (req, res) => {
  let data;
  try {
    data = await load();
    res.set('Cache-Control', PAGE_CACHE);
  } catch (error) {
    console.error('[site] banco indisponível:', error.message);
    data = offlineData();
    res.status(503).set({ 'Cache-Control': 'no-store', 'Retry-After': '30' });
  }
  res.type('html').send(homePage({ ...data, origin: siteOrigin(req, data.settings) }));
});

pagesRouter.get('/solucoes/:slug', async (req, res) => {
  const [data, product] = await Promise.all([load(), getProduct(req.params.slug)]);
  const origin = siteOrigin(req, data.settings);
  res.set('Cache-Control', PAGE_CACHE).type('html');
  if (!product) return res.status(404).send(notFoundPage({ ...data, origin }));
  res.send(productPage({ ...data, product, origin }));
});

pagesRouter.get(['/admin', '/admin/*path'], (_req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }).type('html').send(adminPage());
});

pagesRouter.get('/robots.txt', async (req, res) => {
  const origin = siteOrigin(req, await getSettings());
  res.type('text').set('Cache-Control', PAGE_CACHE).send(`User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`);
});

pagesRouter.get('/sitemap.xml', async (req, res) => {
  const [settings, products] = await Promise.all([getSettings(), getSitemapProducts()]);
  const origin = siteOrigin(req, settings);
  const urls = [{ loc: `${origin}/` }, ...products.map((p) => ({ loc: `${origin}/solucoes/${p.slug}`, lastmod: p.updatedAt?.toISOString() }))];
  const body = urls.map((u) => `<url><loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('');
  res.type('application/xml').set('Cache-Control', PAGE_CACHE)
    .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`);
});

pagesRouter.use(async (req, res) => {
  const data = await load();
  res.status(404).set('Cache-Control', 'no-store').type('html').send(notFoundPage({ ...data, origin: siteOrigin(req, data.settings) }));
});

// Último recurso para páginas (a API tem o próprio tratador).
export function pageErrors(error, req, res, _next) {
  const status = error.status && error.status < 500 ? error.status : 503;
  if (status >= 500) console.error(`[erro] ${req.method} ${req.path}`, error);
  const data = offlineData();
  res.status(status).set('Cache-Control', 'no-store').type('html').send(notFoundPage({
    ...data,
    origin: siteOrigin(req, data.settings),
    title: status === 404 ? undefined : 'Voltamos em instantes.',
    text: status === 404 ? undefined : 'Não conseguimos carregar esta página agora. Tente novamente em alguns segundos.',
  }));
}
