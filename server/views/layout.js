import { assetTags } from '../lib/assets.js';
import { contactInfo } from '../lib/publicData.js';
import { html, raw } from './html.js';

const NAV = [['/#inicio', 'Início'], ['/#sobre', 'Sobre'], ['/#solucoes', 'Soluções'], ['/#atuacao', 'Atuação'], ['/#contato', 'Contato']];
const SOCIAL = { instagram: 'Instagram', linkedin: 'LinkedIn', facebook: 'Facebook', youtube: 'YouTube', x: 'X', github: 'GitHub' };

const absolute = (origin, url) => (url.startsWith('/') ? origin + url : url);

// Dentro de <script> o HTML não é decodificado: basta impedir o fechamento da tag.
const jsonLd = (data) => html`<script type="application/ld+json">${raw(JSON.stringify(data).replace(/</g, '\\u003c'))}</script>`;

function head({ settings, origin, path, title, description, image, noindex }) {
  const { seo, brand, contact, social } = settings;
  const pageTitle = title || seo.title;
  const pageDescription = description || seo.description;
  const ogTitle = title || seo.socialTitle || seo.title;
  const ogDescription = description || seo.socialDescription || seo.description;
  const ogImage = absolute(origin, image || seo.ogImage || '/brand/compartilhamento.jpg');
  const url = origin + path;
  return html`
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${pageTitle}</title>
<meta name="description" content="${pageDescription}">
${seo.keywords && html`<meta name="keywords" content="${seo.keywords}">`}
${noindex ? html`<meta name="robots" content="noindex">` : html`<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#050505">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${brand.favicon || '/brand/favicon.svg'}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="TRÍVIA">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${ogTitle}">
<meta property="og:description" content="${ogDescription}">
<meta property="og:image" content="${ogImage}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${ogTitle}">
<meta name="twitter:description" content="${ogDescription}">
<meta name="twitter:image" content="${ogImage}">
${assetTags('site')}
${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'TRÍVIA',
    url: `${origin}/`,
    logo: absolute(origin, brand.logo || '/brand/trivia-completo.svg'),
    description: seo.description,
    ...(contact.email && { email: contact.email }),
    telephone: `+${contact.whatsapp}`,
    address: { '@type': 'PostalAddress', addressLocality: contact.location, addressCountry: 'BR' },
    sameAs: Object.values(social).filter(Boolean),
  })}`;
}

const header = ({ settings }) => html`
<header class="top" data-top>
  <a class="top-logo" href="/#inicio" aria-label="TRÍVIA, página inicial"><img src="${settings.brand.logo || '/brand/trivia-horizontal.svg'}" alt="TRÍVIA" height="32"></a>
  <button class="top-toggle" type="button" aria-expanded="false" aria-controls="menu" data-menu-toggle><span class="sr">Menu</span><i></i><i></i></button>
  <nav id="menu" class="top-nav" aria-label="Principal" data-menu>
    ${NAV.map(([href, label]) => html`<a href="${href}">${label}</a>`)}
  </nav>
</header>`;

const footer = ({ content, settings, products }) => {
  const contact = contactInfo(settings, content.contact.whatsappMessage);
  const social = Object.entries(settings.social).filter(([, url]) => url);
  return html`
<footer class="foot">
  <div class="foot-brand">
    <img src="${settings.brand.logoAlt || settings.brand.logo || '/brand/trivia-completo.svg'}" alt="TRÍVIA" loading="lazy" class="${settings.brand.logoAlt || settings.brand.logo ? 'custom' : 'full'}">
    <p>${content.footer.tagline}</p>
  </div>
  <div class="foot-cols">
    <nav aria-label="Rodapé"><h2>Navegação</h2>${NAV.map(([href, label]) => html`<a href="${href}">${label}</a>`)}</nav>
    ${products.length > 0 && html`<nav aria-label="Soluções"><h2>Soluções</h2>${products.slice(0, 8).map((p) => html`<a href="/solucoes/${p.slug}">${p.name}</a>`)}</nav>`}
    <div><h2>Contato</h2>
      <a href="${contact.whatsappUrl}" target="_blank" rel="noopener">${contact.whatsappLabel}</a>
      ${contact.email && html`<a href="mailto:${contact.email}">${contact.email}</a>`}
      <span>${contact.location}</span>
    </div>
    ${social.length > 0 && html`<nav aria-label="Redes sociais"><h2>Redes</h2>${social.map(([key, url]) => html`<a href="${url}" target="_blank" rel="noopener">${SOCIAL[key]}</a>`)}</nav>`}
  </div>
  <p class="foot-legal">© ${new Date().getFullYear()} ${content.footer.copyright}</p>
</footer>`;
};

export function layout(data, { body, bodyClass = '', ...meta }) {
  return `<!DOCTYPE html>${html`<html lang="pt-BR"><head>${head({ ...data, ...meta })}</head>
<body class="${bodyClass}">
<a class="skip" href="#conteudo">Ir para o conteúdo</a>
${header(data)}
${body}
${footer(data)}
</body></html>`}`;
}
