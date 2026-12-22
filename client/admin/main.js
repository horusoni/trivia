import './admin.css';
import { api, setCsrf } from './api.js';
import { editView, listView, PRODUCTS, SERVICES } from './collection.js';
import { busy, button, confirmDialog, fail, h, isDirty, setDirty } from './ui.js';
import { contactView, contentView, dashboardView, identityView, passwordForm, seoView, usersView } from './views.js';

const app = document.getElementById('app');
const NAV = [
  ['', 'Dashboard', dashboardView],
  ['catalogo', 'Catálogo de sistemas', (ctx, id) => (id ? editView(PRODUCTS, id, ctx) : listView(PRODUCTS, ctx))],
  ['areas', 'Áreas de atuação', (ctx, id) => (id ? editView(SERVICES, id, ctx) : listView(SERVICES, ctx))],
  ['conteudo', 'Conteúdo institucional', contentView],
  ['identidade', 'Identidade visual', identityView],
  ['contato', 'Informações de contato', contactView],
  ['seo', 'SEO e configurações', seoView],
  ['usuarios', 'Usuários e segurança', usersView],
];
let session = null;
let current = location.pathname;

const brand = () => h('img', { class: 'brand', src: '/brand/trivia-horizontal.svg', alt: 'TRÍVIA' });
const gate = (title, text, ...content) => {
  setDirty(false);
  document.title = `${title} | TRÍVIA`;
  app.replaceChildren(h('main', { class: 'gate' }, h('div', { class: 'gate-box' }, brand(), h('h1', null, title), text && h('p', { class: 'muted' }, text), ...content)));
  app.querySelector('input')?.focus();
};

function loginScreen(message) {
  session = null;
  setCsrf('');
  const user = h('input', { id: 'usuario', name: 'username', type: 'text', required: true, autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: 80 });
  const pass = h('input', { id: 'senha', name: 'password', type: 'password', required: true, autocomplete: 'current-password', maxlength: 200 });
  const error = h('p', { class: 'field-error', role: 'alert', hidden: !message }, message || '');
  const submit = h('button', { class: 'b main', type: 'submit' }, 'Entrar');
  gate('Painel administrativo', '', h('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      error.hidden = true;
      try {
        const result = await busy(submit, () => api.post('/auth/login', { username: user.value, password: pass.value }));
        if (result) start(result);
      } catch (e) {
        error.textContent = e.message;
        error.hidden = false;
        pass.value = '';
        pass.focus();
      }
    },
  },
  h('div', { class: 'field' }, h('label', { for: 'usuario' }, 'Usuário'), user),
  h('div', { class: 'field' }, h('label', { for: 'senha' }, 'Senha'), pass),
  error, submit), h('a', { class: 'crumb', href: '/' }, 'Voltar ao site'));
}

const passwordScreen = () => gate('Crie sua senha', 'A senha atual é temporária. Defina a definitiva para usar o painel.', passwordForm(start, 'Salvar e continuar'), button('Sair', logout, { class: 'b quiet' }));

async function logout() {
  if (isDirty() && !(await confirmDialog('Sair sem salvar?', 'As alterações desta tela serão perdidas.', 'Sair'))) return;
  try { await api.post('/auth/logout'); } catch (error) { if (error.status !== 401) { fail(error); return; } }
  loginScreen();
}

function start(next) {
  session = next;
  setCsrf(next.csrfToken);
  if (next.user.mustChangePassword) { passwordScreen(); return; }
  const links = NAV.map(([key, label]) => h('a', { href: `/admin${key && `/${key}`}`, 'data-key': key }, label));
  const toggle = button('Menu', () => { const open = shell.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); }, { class: 'b menu-toggle', 'aria-expanded': 'false' });
  const shell = h('div', { class: 'shell' },
    h('aside', { class: 'side' },
      h('div', { class: 'side-top' }, brand(), toggle),
      h('nav', { 'aria-label': 'Painel' }, links),
      h('div', { class: 'side-foot' }, h('span', { class: 'muted' }, next.user.username), h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Ver o site'), button('Sair', logout, { class: 'b quiet' }))),
    h('main', { class: 'view', id: 'view', tabindex: '-1' }));
  app.replaceChildren(shell);
  render();
}

let token = 0;
async function render() {
  const view = document.getElementById('view');
  if (!session || !view) return;
  const [, , key = '', id] = location.pathname.replace(/\/+$/, '').split('/');
  const route = NAV.find(([k]) => k === key) || NAV[0];
  current = location.pathname;
  setDirty(false);
  document.title = `${route[1]} | TRÍVIA`;
  app.querySelector('.shell').classList.remove('open');
  app.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false');
  app.querySelectorAll('.side nav a').forEach((a) => (a.dataset.key === route[0] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const mine = ++token;
  view.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));
  scrollTo(0, 0);
  const ctx = { navigate, session, refresh: render, onSession: (s) => { session = s; } };
  try {
    const nodes = await route[2](ctx, id);
    if (mine !== token) return;
    view.replaceChildren(...nodes.filter(Boolean));
    view.focus({ preventScroll: true });
  } catch (error) {
    if (mine !== token || !session) return;
    view.replaceChildren(h('section', { class: 'panel' }, h('h2', null, 'Não foi possível abrir esta tela'), h('p', null, error.message), button('Tentar de novo', render, { class: 'b main' })));
  }
}

const leave = async () => !isDirty() || confirmDialog('Sair sem salvar?', 'As alterações desta tela serão perdidas.', 'Descartar alterações');

async function navigate(path, { replace = false } = {}) {
  if (!(await leave())) return;
  setDirty(false);
  history[replace ? 'replaceState' : 'pushState'](null, '', path);
  render();
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="/admin"]');
  if (!link || link.target || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
  event.preventDefault();
  navigate(link.getAttribute('href'));
});
addEventListener('popstate', async () => {
  const next = location.pathname;
  if (next === current) return;
  if (isDirty()) {
    history.pushState(null, '', current);
    if (!(await leave())) return;
    setDirty(false);
    history.pushState(null, '', next);
  }
  render();
});
addEventListener('trivia:auth', ({ detail }) => {
  if (!session) return;
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  if (detail === 'UNAUTHENTICATED') loginScreen('Sua sessão expirou. Entre novamente.');
  else passwordScreen();
});

api.get('/auth/session').then(start, (error) => loginScreen(error.status === 401 ? '' : error.message));
