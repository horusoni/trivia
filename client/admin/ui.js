// Peças de interface. Todo texto entra como nó de texto, nunca como HTML.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

// Só para SVG estático do próprio código.
export function svg(markup) {
  const holder = document.createElement('span');
  holder.className = 'ico';
  holder.innerHTML = markup;
  return holder;
}
const glyph = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
export const GLYPH = {
  up: glyph('m6 14 6-6 6 6'), down: glyph('m6 10 6 6 6-6'), close: glyph('M6 6l12 12M18 6 6 18'),
  star: glyph('m12 4 2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.800-5 2.800 1.100-5.500L4 9.700 9.600 9z'),
  grip: glyph('M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01'),
};

export const button = (label, onclick, props = {}) => h('button', { type: 'button', class: 'b', onclick, ...props }, label);

// Desabilita durante a operação e mostra o erro, se houver.
export async function busy(el, task) {
  const controls = [el].flat().filter(Boolean);
  if (controls.some((c) => c.disabled)) return undefined;
  controls.forEach((c) => { c.disabled = true; });
  try { return await task(); } finally { controls.forEach((c) => { c.disabled = false; }); }
}

const region = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
document.body.append(region);
export function toast(message, kind = 'ok') {
  const el = h('div', { class: `toast ${kind}` }, message);
  region.replaceChildren(el);
  setTimeout(() => el.remove(), kind === 'error' ? 7000 : 3500);
}
export const fail = (error) => toast(error.message, 'error');

export const formatDate = (value) => (value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Nunca');

// Abre um diálogo modal. "build" recebe close(valor) e devolve o conteúdo.
export function dialog(title, build) {
  return new Promise((resolve) => {
    const el = h('dialog', { 'aria-label': title });
    const close = (value) => { resolve(value); el.close(); el.remove(); };
    el.append(h('h2', null, title), ...[build(close)].flat());
    el.addEventListener('cancel', (event) => { event.preventDefault(); close(undefined); });
    document.body.append(el);
    el.showModal();
  });
}

export const confirmDialog = (title, text, action, danger = true) => dialog(title, (close) => [
  h('p', null, text),
  h('div', { class: 'row end' }, button('Cancelar', () => close(false)), button(action, () => close(true), { class: danger ? 'b danger' : 'b main' })),
]);

// Alterações não salvas: perguntadas antes de trocar de tela.
let dirty = false;
export const setDirty = (value) => { dirty = value; };
export const isDirty = () => dirty;
addEventListener('beforeunload', (event) => { if (dirty) event.preventDefault(); });
