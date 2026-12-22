import { CONTENT_GROUPS, SETTINGS_GROUPS, defaultsOf, formatPhone } from '../../shared/fields.js';
import { collection } from '../db.js';

const published = { status: 'published' };
const order = { displayOrder: 1, _id: 1 };
const CARD = { _id: 0, name: 1, slug: 1, logo: 1, coverImage: 1, shortDescription: 1, segment: 1, websiteUrl: 1, ctaText: 1, featured: 1 };
const DETAIL = { ...CARD, fullDescription: 1, features: 1, seo: 1, updatedAt: 1 };

// Completa com os textos iniciais apenas os campos que ainda não existem no
// banco (por exemplo, um campo criado em uma versão nova do site).
const merge = (groups, doc) => {
  const defaults = defaultsOf(groups);
  return Object.fromEntries(groups.map((g) => [g.key, { ...defaults[g.key], ...doc?.[g.key] }]));
};

export async function getContent() {
  return merge(CONTENT_GROUPS, await (await collection('site_content')).findOne({ _id: 'main' }));
}

export async function getSettings() {
  return merge(SETTINGS_GROUPS, await (await collection('site_settings')).findOne({ _id: 'main' }));
}

// Destaques primeiro; dentro de cada grupo, a ordem definida no painel.
export async function getProducts() {
  return (await collection('products')).find(published, { projection: CARD }).sort({ featured: -1, ...order }).toArray();
}

export async function getProduct(slug) {
  return (await collection('products')).findOne({ slug: String(slug), ...published }, { projection: DETAIL });
}

export async function getServices() {
  return (await collection('services'))
    .find(published, { projection: { _id: 0, name: 1, description: 1, icon: 1, image: 1 } }).sort(order).toArray();
}

export const getSitemapProducts = async () =>
  (await collection('products')).find(published, { projection: { _id: 0, slug: 1, updatedAt: 1 } }).sort(order).toArray();

export function contactInfo({ contact }, message = '') {
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return {
    whatsapp: contact.whatsapp,
    whatsappLabel: formatPhone(contact.whatsapp),
    whatsappUrl: `https://wa.me/${contact.whatsapp}${query}`,
    email: contact.email,
    location: contact.location,
  };
}

// Usado só quando o banco está fora do ar: a página continua informando quem é
// a empresa e como falar com ela.
export const offlineData = () => ({ content: defaultsOf(CONTENT_GROUPS), settings: defaultsOf(SETTINGS_GROUPS), products: [], services: [], offline: true });
