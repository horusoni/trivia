import { iconSvg } from '../../shared/icons.js';
import { contactInfo } from '../lib/publicData.js';
import { html, paragraphs, raw } from './html.js';
import { layout } from './layout.js';

const ARROW = raw('<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 19 19 5M8 5h11v11"/></svg>');

// Sem capa cadastrada, o produto ganha uma lente com a própria inicial.
export const productVisual = (product, { eager = false } = {}) => (product.coverImage
  ? html`<img class="cover" src="${product.coverImage}" alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`
  : html`<div class="lens" aria-hidden="true"><i></i><i></i><i></i><b>${[...product.name][0]}</b></div>`);

// Destaques ocupam a linha inteira. Os demais vão em pares e, se sobrar um, ele
// também se estende, para a grade nunca terminar com um vazio.
const isWide = (product, i, all) => product.featured || (i === all.length - 1 && all.filter((p) => !p.featured).length % 2 === 1);

const card = (product, label, wide) => html`
<li class="card${wide ? ' is-wide' : ''}" data-reveal>
  <a href="/solucoes/${product.slug}" data-glow>
    <div class="card-visual">${productVisual(product)}</div>
    <div class="card-body">
      <p class="card-segment">${product.segment}</p>
      <h3>${product.logo ? html`<img src="${product.logo}" alt="${product.name}" loading="lazy">` : product.name}</h3>
      <p>${product.shortDescription}</p>
      <span class="card-cta">${label} ${ARROW}</span>
    </div>
  </a>
</li>`;

const empty = (ecosystem, contact, offline) => html`
<div class="empty" data-reveal>
  <div class="lens" aria-hidden="true"><i></i><i></i><i></i></div>
  <div>
    <h3>${offline ? 'O catálogo está indisponível no momento.' : ecosystem.emptyTitle}</h3>
    <p>${offline ? 'Atualize a página em alguns instantes ou fale diretamente com a nossa equipe.' : ecosystem.emptyText}</p>
    <a class="btn" href="${contact.whatsappUrl}" target="_blank" rel="noopener">Falar com a Trívia ${ARROW}</a>
  </div>
</div>`;

export function homePage(data) {
  const { content: c, settings, products, services, offline } = data;
  const contact = contactInfo(settings, c.contact.whatsappMessage);
  const concepts = [[c.concept.seeTitle, c.concept.seeText], [c.concept.connectTitle, c.concept.connectText], [c.concept.evolveTitle, c.concept.evolveText]];

  return layout(data, {
    path: '/',
    bodyClass: 'home',
    body: html`
<div class="stage" data-stage-root aria-hidden="true">
  <img class="stage-poster" src="/brand/escultura.webp" alt="" width="1600" height="900" fetchpriority="low">
</div>
<main id="conteudo">
  <section class="hero" id="inicio" data-stage="hero">
    <h1>${c.hero.headline}</h1>
    <div class="hero-side">
      <p>${c.hero.subtitle}</p>
      <div class="actions">
        <a class="btn" href="#solucoes">${c.hero.ctaPrimary}</a>
        <a class="link" href="${contact.whatsappUrl}" target="_blank" rel="noopener">${c.hero.ctaSecondary} ${ARROW}</a>
      </div>
    </div>
  </section>

  <section class="concept" id="sobre" data-stage="concept">
    <div class="concept-pin">
      <h2>${c.concept.headline}</h2>
      <ol class="concept-steps">
        ${concepts.map(([title, text], i) => html`<li data-step="${i}"${i === 0 ? raw(' class="on"') : ''}><h3>${title}</h3><p>${text}</p></li>`)}
      </ol>
    </div>
  </section>

  <section class="about solid">
    <p class="about-lead" data-words>${c.about.lead}</p>
    <div class="about-text" data-reveal>${paragraphs(c.about.text)}</div>
  </section>

  <section class="eco solid" id="solucoes">
    <div class="section-head" data-reveal><h2>${c.ecosystem.headline}</h2><p>${c.ecosystem.description}</p></div>
    ${products.length ? html`<ul class="cards">${products.map((p, i, all) => card(p, c.ecosystem.cardCta, isWide(p, i, all)))}</ul>` : empty(c.ecosystem, contact, offline)}
  </section>

  <section class="areas solid" id="atuacao">
    <div class="section-head" data-reveal><h2>${c.areas.headline}</h2><p>${c.areas.description}</p></div>
    ${services.length > 0 && html`<ul class="area-list">
      ${services.map((s) => html`<li data-reveal data-glow>
        <span class="area-icon">${raw(iconSvg(s.icon))}</span>
        <h3>${s.name}</h3>
        <p>${s.description}</p>
        ${s.image && html`<img src="${s.image}" alt="" loading="lazy" decoding="async">`}
      </li>`)}
    </ul>`}
  </section>

  <section class="philo" data-stage="philosophy">
    <div class="philo-pin">
      <h2>${concepts.map(([title]) => html`<span data-word>${title}.</span> `)}</h2>
      <p>${c.philosophy.text}</p>
    </div>
  </section>

  <section class="contact" id="contato" data-stage="contact">
    <h2>${c.contact.headline}</h2>
    <div class="contact-side">
      <p>${c.contact.text}</p>
      <a class="contact-phone" href="${contact.whatsappUrl}" target="_blank" rel="noopener">${contact.whatsappLabel}</a>
      <p class="contact-meta">${contact.location}${contact.email && html`<br><a href="mailto:${contact.email}">${contact.email}</a>`}</p>
      <a class="btn" href="${contact.whatsappUrl}" target="_blank" rel="noopener">${c.contact.cta} ${ARROW}</a>
    </div>
  </section>
</main>`,
  });
}
