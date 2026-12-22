// Listagem e edição de produtos e áreas de atuação.
import { slugify } from '../../shared/fields.js';
import { ICONS, iconSvg } from '../../shared/icons.js';
import { api } from './api.js';
import { buildFields } from './form.js';
import { busy, button, confirmDialog, fail, formatDate, GLYPH, h, setDirty, svg, toast } from './ui.js';

const PRODUCT_FIELDS = [
  { key: 'name', label: 'Nome do produto', type: 'text', max: 80, required: true, wide: false },
  { key: 'segment', label: 'Segmento de mercado', type: 'text', max: 80, required: true, wide: false, placeholder: 'Ex.: Hortifrútis' },
  { key: 'slug', label: 'Endereço da página', type: 'text', max: 80, required: true, help: 'Aparece depois de /solucoes/. Use letras minúsculas, números e hífens.' },
  { key: 'shortDescription', label: 'Descrição curta', type: 'textarea', max: 220, required: true, help: 'Exibida no cartão do catálogo.' },
  { key: 'fullDescription', label: 'Descrição completa', type: 'textarea', max: 6000, required: true, rows: 9, help: 'Deixe uma linha em branco para separar parágrafos.' },
  { key: 'features', label: 'Recursos', type: 'list', max: 140 },
  { key: 'logo', label: 'Logo do produto', type: 'image', help: 'Sem logo, o site mostra o nome em texto.' },
  { key: 'coverImage', label: 'Imagem de capa', type: 'image', help: 'Ideal: 1600 × 1000. Sem capa, o site cria um visual com a inicial do produto.' },
  { key: 'websiteUrl', label: 'Site do produto', type: 'url', max: 500, placeholder: 'https://', wide: false },
  { key: 'ctaText', label: 'Texto do botão', type: 'text', max: 40, required: true, wide: false },
  { key: 'featured', label: 'Destaque', type: 'checkbox', check: 'Exibir em destaque, no topo do catálogo', required: true },
];
const SEO_FIELDS = [
  { key: 'title', label: 'Título para buscadores', type: 'text', max: 70 },
  { key: 'description', label: 'Descrição para buscadores', type: 'textarea', max: 180 },
];
const SERVICE_FIELDS = [
  { key: 'name', label: 'Nome', type: 'text', max: 80, required: true },
  { key: 'description', label: 'Descrição', type: 'textarea', max: 400, required: true },
  { key: 'icon', label: 'Ícone', type: 'select', options: Object.entries(ICONS).map(([key, [label]]) => [key, label]), required: true },
  { key: 'image', label: 'Imagem', type: 'image' },
];

export const PRODUCTS = {
  path: '/products', route: 'catalogo', title: 'Catálogo de sistemas', one: 'produto', create: 'Novo produto', fields: PRODUCT_FIELDS, seo: true,
  empty: { features: [], ctaText: 'Conhecer a solução', featured: false, seo: {}, status: 'draft' },
  intro: 'Os produtos publicados aparecem no site automaticamente, nesta ordem. Os destaques vêm primeiro.',
};
export const SERVICES = {
  path: '/services', route: 'areas', title: 'Áreas de atuação', one: 'área', create: 'Nova área', fields: SERVICE_FIELDS,
  empty: { icon: 'lente', status: 'draft' },
  intro: 'As áreas publicadas aparecem no site nesta ordem.',
};

const badge = (status) => h('span', { class: `badge ${status}` }, status === 'published' ? 'Publicado' : 'Rascunho');

export async function listView(type, { navigate }) {
  let { items } = await api.get(type.path);
  const list = h('ul', { class: 'items' });

  async function saveOrder(next) {
    const previous = items;
    items = next;
    draw();
    try { await api.put(`${type.path}/order`, { ids: items.map((i) => i.id) }); toast('Ordem atualizada.'); } catch (error) { items = previous; draw(); fail(error); }
  }
  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return undefined;
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    return saveOrder(next);
  };
  const patch = (item, data, message) => async (event) => {
    try {
      const result = await busy(event.currentTarget, () => api.patch(`${type.path}/${item.id}`, data));
      items = items.map((i) => (i.id === item.id ? result.item : i));
      draw();
      toast(message);
    } catch (error) { fail(error); }
  };
  const remove = (item) => async () => {
    if (!(await confirmDialog(`Excluir "${item.name}"?`, 'O registro sai do site e não pode ser recuperado. Para apenas ocultar, despublique.', 'Excluir'))) return;
    try {
      await api.delete(`${type.path}/${item.id}`);
      items = items.filter((i) => i.id !== item.id);
      draw();
      toast('Excluído.');
    } catch (error) { fail(error); }
  };

  let dragged = null;
  function row(item, index) {
    const published = item.status === 'published';
    const thumb = item.coverImage || item.logo || item.image;
    const edit = `/admin/${type.route}/${item.id}`;
    const el = h('li', {
      class: 'item',
      ondragover: (e) => { if (dragged !== null) { e.preventDefault(); el.classList.add('over'); } },
      ondragleave: () => el.classList.remove('over'),
      ondrop: (e) => { e.preventDefault(); const from = dragged; dragged = null; if (from !== null) move(from, index); },
    },
    h('div', { class: 'order' },
      h('span', { class: 'grip', draggable: true, title: 'Arraste para reordenar', 'aria-hidden': 'true', ondragstart: (e) => { dragged = index; e.dataTransfer.setData('text/plain', item.id); e.dataTransfer.setDragImage(el, 10, 10); }, ondragend: () => { dragged = null; } }, svg(GLYPH.grip)),
      button(svg(GLYPH.up), () => move(index, index - 1), { class: 'b icon', disabled: index === 0, 'aria-label': `Subir ${item.name}` }),
      button(svg(GLYPH.down), () => move(index, index + 1), { class: 'b icon', disabled: index === items.length - 1, 'aria-label': `Descer ${item.name}` })),
    h('div', { class: 'thumb' }, thumb ? h('img', { src: thumb, alt: '' }) : item.icon ? svg(iconSvg(item.icon)) : [...item.name][0]),
    h('div', { class: 'item-text' }, h('a', { href: edit }, item.name), h('p', null, [item.segment, `Atualizado em ${formatDate(item.updatedAt)}`].filter(Boolean).join('. '))),
    badge(item.status),
    h('div', { class: 'row actions' },
      type.seo && button(svg(GLYPH.star), patch(item, { featured: !item.featured }, item.featured ? 'Destaque removido.' : 'Produto em destaque.'), { class: `b icon${item.featured ? ' on' : ''}`, 'aria-pressed': String(Boolean(item.featured)), 'aria-label': `Destacar ${item.name}`, title: 'Destaque' }),
      button(published ? 'Despublicar' : 'Publicar', patch(item, { status: published ? 'draft' : 'published' }, published ? 'Retirado do site.' : 'Publicado no site.')),
      button('Editar', () => navigate(edit)),
      button('Excluir', remove(item), { class: 'b quiet' })));
    return el;
  }
  function draw() {
    list.replaceChildren(...(items.length ? items.map(row) : [h('li', { class: 'none' }, h('p', null, `Nenhum${type.one === 'área' ? 'a' : ''} ${type.one} por aqui ainda.`), button(type.create, () => navigate(`/admin/${type.route}/novo`), { class: 'b main' }))]));
  }
  draw();
  return [
    h('header', { class: 'page-head' }, h('div', null, h('h1', null, type.title), h('p', null, type.intro)), button(type.create, () => navigate(`/admin/${type.route}/novo`), { class: 'b main' })),
    list,
  ];
}

export async function editView(type, id, { navigate }) {
  const isNew = id === 'novo';
  let item = isNew ? { ...type.empty } : (await api.get(`${type.path}/${id}`)).item;
  const form = buildFields(type.fields, item);
  const seo = type.seo && buildFields(SEO_FIELDS, item.seo || {}, 'seo.');

  if (type.seo && isNew) {
    // Sugere o endereço a partir do nome até alguém editá-lo à mão.
    let manual = false;
    const slug = form.get('slug').input;
    slug.addEventListener('input', (e) => { if (e.isTrusted) manual = true; });
    form.get('name').input.addEventListener('input', (e) => { if (!manual) form.write('slug', slugify(e.target.value)); });
  }
  const generateSeo = () => {
    const { name, segment, shortDescription } = form.read();
    if (!name || !shortDescription) { toast('Preencha o nome e a descrição curta primeiro.', 'error'); return; }
    const full = `${name}: ${segment ? `solução para ${segment.toLowerCase()}` : 'solução digital'} | TRÍVIA`;
    seo.write('title', full.length <= 70 ? full : `${name} | TRÍVIA`.slice(0, 70));
    seo.write('description', shortDescription.length <= 180 ? shortDescription : `${shortDescription.slice(0, 177).replace(/\s+\S*$/, '')}…`);
  };

  const bar = h('div', { class: 'save-bar' });
  const save = (status, message) => async () => {
    const data = { ...form.read(), ...(seo && { seo: seo.read() }), status };
    form.showErrors();
    seo?.showErrors();
    try {
      const result = await busy([...bar.querySelectorAll('button')], () => (isNew ? api.post(type.path, data) : api.put(`${type.path}/${id}`, data)));
      if (!result) return;
      setDirty(false);
      toast(message);
      if (isNew) { navigate(`/admin/${type.route}/${result.item.id}`, { replace: true }); return; }
      item = result.item;
      drawBar();
    } catch (error) {
      fail(error);
      if (!form.showErrors(error.fields)) seo?.showErrors(error.fields);
    }
  };
  function drawBar() {
    const published = item.status === 'published';
    bar.replaceChildren(
      badge(item.status),
      h('span', { class: 'grow' }),
      published && type.seo ? h('a', { class: 'b', href: `/solucoes/${item.slug}?v=${Date.now()}`, target: '_blank', rel: 'noopener' }, 'Ver no site') : '',
      published ? button('Salvar e despublicar', save('draft', 'Salvo como rascunho.')) : button('Salvar rascunho', save('draft', 'Rascunho salvo.')),
      published ? button('Salvar alterações', save('published', 'Alterações no ar.'), { class: 'b main' }) : button('Publicar', save('published', 'Publicado no site.'), { class: 'b main' }),
    );
  }
  drawBar();

  return [
    h('header', { class: 'page-head' }, h('div', null, h('a', { class: 'crumb', href: `/admin/${type.route}` }, type.title), h('h1', null, isNew ? type.create : item.name))),
    h('section', { class: 'panel' }, form.el),
    seo && h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', null, 'SEO'), button('Gerar a partir do produto', generateSeo)), seo.el),
    bar,
  ];
}
