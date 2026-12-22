import { contactInfo } from '../lib/publicData.js';
import { productVisual } from './home.js';
import { html, paragraphs } from './html.js';
import { layout } from './layout.js';

export function productPage(data) {
  const { product: p, content, settings, products } = data;
  const contact = contactInfo(settings, `Olá! Conheci a solução ${p.name} no site da TRÍVIA e gostaria de saber mais.`);
  const others = products.filter((item) => item.slug !== p.slug).slice(0, 3);
  // Sem site próprio cadastrado, o botão principal leva à conversa.
  const cta = p.websiteUrl || contact.whatsappUrl;

  return layout(data, {
    path: `/solucoes/${p.slug}`,
    title: p.seo?.title || `${p.name} | TRÍVIA`,
    description: p.seo?.description || p.shortDescription.slice(0, 180),
    image: p.coverImage,
    bodyClass: 'inner',
    body: html`
<main id="conteudo" class="product">
  <a class="back" href="/#solucoes">Todas as soluções</a>
  <header class="product-head">
    <div>
      <p class="card-segment">${p.segment}</p>
      <h1>${p.logo ? html`<img src="${p.logo}" alt="${p.name}">` : p.name}</h1>
      <p class="product-lead">${p.shortDescription}</p>
      <div class="actions">
        <a class="btn" href="${cta}" target="_blank" rel="noopener">${p.ctaText}</a>
        ${p.websiteUrl && html`<a class="link" href="${contact.whatsappUrl}" target="_blank" rel="noopener">Falar pelo WhatsApp</a>`}
      </div>
    </div>
    <div class="product-visual" data-glow>${productVisual(p, { eager: true })}</div>
  </header>
  <section class="product-info">
    <div class="prose">${paragraphs(p.fullDescription)}</div>
    ${p.features.length > 0 && html`<div><h2>Recursos</h2><ul class="features">${p.features.map((f) => html`<li>${f}</li>`)}</ul></div>`}
  </section>
  <p class="product-sign">Uma solução TRÍVIA. ${content.footer.tagline}</p>
  ${others.length > 0 && html`<nav class="others" aria-label="Outras soluções"><h2>Outras soluções</h2>${others.map((o) => html`<a href="/solucoes/${o.slug}"><b>${o.name}</b><span>${o.segment}</span></a>`)}</nav>`}
</main>`,
  });
}

export function notFoundPage(data) {
  const title = data.title || 'Este caminho não leva a lugar nenhum.';
  return layout(data, {
    path: '/',
    title: 'Página não encontrada | TRÍVIA',
    ...(data.title && { title: `${data.title} | TRÍVIA` }),
    noindex: true,
    bodyClass: 'inner',
    body: html`
<main id="conteudo" class="lost">
  <div class="lens" aria-hidden="true"><i></i><i></i><i></i></div>
  <h1>${title}</h1>
  <p>${data.text || 'A página pode ter mudado de endereço ou saído do ar.'}</p>
  <a class="btn" href="/">Voltar ao início</a>
</main>`,
  });
}
