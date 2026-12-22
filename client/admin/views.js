import { CONTENT_GROUPS, SETTINGS_GROUPS } from '../../shared/fields.js';
import { api, setCsrf } from './api.js';
import { buildFields } from './form.js';
import { busy, button, dialog, fail, formatDate, h, setDirty, toast } from './ui.js';

const ACTIONS = {
  'products.create': 'Produto criado', 'products.update': 'Produto editado', 'products.delete': 'Produto excluído', 'products.publish': 'Produto publicado',
  'products.unpublish': 'Produto despublicado', 'products.feature': 'Destaque alterado', 'products.reorder': 'Catálogo reordenado',
  'services.create': 'Área criada', 'services.update': 'Área editada', 'services.delete': 'Área excluída', 'services.publish': 'Área publicada',
  'services.unpublish': 'Área despublicada', 'services.reorder': 'Áreas reordenadas',
  'site_content.update': 'Textos atualizados', 'site_settings.update': 'Configurações atualizadas', 'media.upload': 'Imagem enviada',
  'auth.login': 'Entrada no painel', 'auth.logout': 'Saída do painel', 'auth.failed': 'Tentativa de login recusada', 'auth.password': 'Senha alterada',
  'admins.create': 'Administrador criado', 'admins.reset': 'Senha redefinida', 'admins.delete': 'Administrador excluído',
};

const logList = (logs, empty) => (logs.length
  ? h('ul', { class: 'log' }, logs.map((l) => h('li', null, h('div', null, h('b', null, ACTIONS[l.action] || l.action), l.target && h('span', null, l.target)), h('small', null, [l.username, formatDate(l.createdAt)].filter(Boolean).join(', ')))))
  : h('p', { class: 'muted' }, empty));

export async function dashboardView({ navigate }) {
  const data = await api.get('/dashboard');
  const stat = (value, label, href) => h('a', { class: 'stat', href }, h('b', null, String(value)), h('span', null, label));
  return [
    h('header', { class: 'page-head' }, h('div', null, h('h1', null, 'Dashboard'))),
    h('div', { class: 'stats' },
      stat(data.products.total, 'Produtos cadastrados', '/admin/catalogo'),
      stat(data.products.published, 'Publicados', '/admin/catalogo'),
      stat(data.products.draft, 'Rascunhos', '/admin/catalogo'),
      stat(data.services.total, 'Áreas de atuação', '/admin/areas')),
    h('div', { class: 'columns' },
      h('section', { class: 'panel' }, h('h2', null, 'Últimas atualizações'), logList(data.updates, 'As alterações feitas no painel aparecem aqui.')),
      h('section', { class: 'panel quick' }, h('h2', null, 'Ações rápidas'),
        button('Novo produto', () => navigate('/admin/catalogo/novo'), { class: 'b main' }),
        button('Nova área de atuação', () => navigate('/admin/areas/novo')),
        button('Editar textos do site', () => navigate('/admin/conteudo')),
        h('a', { class: 'b', href: `/?v=${Date.now()}`, target: '_blank', rel: 'noopener' }, 'Ver o site'))),
  ];
}

// Conteúdo e configurações: formulários gerados a partir de shared/fields.js.
async function groupsView({ title, intro, path, groups }) {
  const { data, updatedAt } = await api.get(path);
  const forms = groups.map((g) => ({ group: g, form: buildFields(g.fields, data[g.key], `${g.key}.`) }));
  const stamp = h('span', { class: 'muted grow' }, updatedAt ? `Última alteração: ${formatDate(updatedAt)}` : '');
  const save = button('Salvar alterações', async () => {
    forms.forEach(({ form }) => form.showErrors());
    try {
      const result = await busy(save, () => api.put(path, Object.fromEntries(forms.map(({ group, form }) => [group.key, form.read()]))));
      if (!result) return;
      setDirty(false);
      stamp.textContent = `Última alteração: ${formatDate(result.updatedAt)}`;
      toast('Alterações no ar.');
    } catch (error) {
      fail(error);
      forms.some(({ form }) => form.showErrors(error.fields));
    }
  }, { class: 'b main' });
  return [
    h('header', { class: 'page-head' }, h('div', null, h('h1', null, title), h('p', null, intro))),
    ...forms.map(({ group, form }) => h('section', { class: 'panel' }, h('h2', null, group.label), form.el)),
    h('div', { class: 'save-bar' }, stamp, h('a', { class: 'b', href: `/?v=${Date.now()}`, target: '_blank', rel: 'noopener' }, 'Ver o site'), save),
  ];
}
const settings = (page) => SETTINGS_GROUPS.filter((g) => g.page === page);
export const contentView = () => groupsView({ title: 'Conteúdo institucional', intro: 'Todos os textos do site, seção por seção.', path: '/content', groups: CONTENT_GROUPS });
export const identityView = () => groupsView({ title: 'Identidade visual', intro: 'Sem um arquivo próprio, o site usa os logos originais da TRÍVIA.', path: '/settings', groups: settings('identidade') });
export const contactView = () => groupsView({ title: 'Informações de contato', intro: 'Usadas na seção de contato, no rodapé e em todos os botões de WhatsApp.', path: '/settings', groups: settings('contato') });
export const seoView = () => groupsView({ title: 'SEO e configurações', intro: 'Como o site aparece nos buscadores e ao ser compartilhado.', path: '/settings', groups: settings('seo') });

const passwordInput = (id, label, autocomplete, help) => {
  const input = h('input', { id, type: 'password', autocomplete, required: true, maxlength: 200 });
  return { input, el: h('div', { class: 'field' }, h('label', { for: id }, label), input, help && h('p', { class: 'help' }, help)) };
};

export function passwordForm(onDone, submitLabel = 'Alterar senha') {
  const current = passwordInput('senha-atual', 'Senha atual', 'current-password');
  const next = passwordInput('senha-nova', 'Nova senha', 'new-password', 'Pelo menos 12 caracteres.');
  const again = passwordInput('senha-confirma', 'Confirme a nova senha', 'new-password');
  const error = h('p', { class: 'field-error', role: 'alert', hidden: true });
  const submit = h('button', { class: 'b main', type: 'submit' }, submitLabel);
  const show = (message) => { error.textContent = message; error.hidden = !message; };
  return h('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      show('');
      if (next.input.value !== again.input.value) { show('A confirmação não é igual à nova senha.'); again.input.focus(); return; }
      try {
        const session = await busy(submit, () => api.post('/auth/password', { currentPassword: current.input.value, newPassword: next.input.value }));
        if (!session) return;
        setCsrf(session.csrfToken);
        event.target.reset();
        toast('Senha alterada. As outras sessões foram encerradas.');
        onDone?.(session);
      } catch (e) { show(Object.values(e.fields || {})[0] || e.message); }
    },
  }, current.el, next.el, again.el, error, submit);
}

// Pede a senha de quem está logado (e, opcionalmente, um nome de usuário).
const sensitiveDialog = (title, text, action, { withUsername, danger, run }) => dialog(title, (close) => {
  const user = withUsername && h('input', { id: 'novo-usuario', type: 'text', required: true, maxlength: 40, autocomplete: 'off' });
  const pass = passwordInput('confirma-senha', 'Sua senha', 'current-password');
  const error = h('p', { class: 'field-error', role: 'alert', hidden: true });
  const submit = h('button', { class: danger ? 'b danger' : 'b main', type: 'submit' }, action);
  return h('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      error.hidden = true;
      try { close(await busy(submit, () => run({ currentPassword: pass.input.value, ...(user && { username: user.value }) })) ?? true); } catch (e) {
        error.textContent = Object.values(e.fields || {})[0] || e.message;
        error.hidden = false;
      }
    },
  }, h('p', null, text), user && h('div', { class: 'field' }, h('label', { for: 'novo-usuario' }, 'Nome de usuário'), user), pass.el, error,
  h('div', { class: 'row end' }, button('Cancelar', () => close(undefined)), submit));
});

const showTemporary = (username, password) => dialog('Senha temporária', (close) => [
  h('p', null, `Entregue esta senha a ${username} por um canal seguro. Ela vale por 72 horas, será trocada no primeiro acesso e não aparece de novo.`),
  h('output', { class: 'secret' }, password),
  h('div', { class: 'row end' }, button('Copiar', () => navigator.clipboard.writeText(password).then(() => toast('Senha copiada.'), () => toast('Copie a senha manualmente.', 'error'))), button('Concluir', () => close(), { class: 'b main' })),
]);

export async function usersView({ session, refresh, onSession }) {
  const [{ items }, { items: logs }] = await Promise.all([api.get('/users'), api.get('/audit')]);
  const create = async () => {
    const result = await sensitiveDialog('Novo administrador', 'A conta recebe uma senha temporária, trocada no primeiro acesso.', 'Criar conta', { withUsername: true, run: (body) => api.post('/users', body) });
    if (result) { await showTemporary(result.item.username, result.temporaryPassword); refresh(); }
  };
  const reset = async (user) => {
    const result = await sensitiveDialog(`Redefinir a senha de ${user.username}?`, 'As sessões abertas dessa conta serão encerradas.', 'Redefinir', { run: (body) => api.post(`/users/${user.id}/reset`, body) });
    if (result) { await showTemporary(user.username, result.temporaryPassword); refresh(); }
  };
  const remove = async (user) => {
    if (await sensitiveDialog(`Excluir a conta de ${user.username}?`, 'O acesso é encerrado imediatamente.', 'Excluir conta', { danger: true, run: (body) => api.post(`/users/${user.id}/delete`, body) })) { toast('Conta excluída.'); refresh(); }
  };
  return [
    h('header', { class: 'page-head' }, h('div', null, h('h1', null, 'Usuários e segurança')), button('Novo administrador', create, { class: 'b main' })),
    h('ul', { class: 'items' }, items.map((user) => h('li', { class: 'item user' },
      h('div', { class: 'item-text' }, h('strong', null, user.username, user.id === session.user.id ? ' (você)' : ''), h('p', null, `Último acesso: ${formatDate(user.lastLoginAt)}`)),
      user.mustChangePassword ? h('span', { class: 'badge draft' }, 'Senha temporária') : '',
      user.id !== session.user.id && h('div', { class: 'row actions' }, button('Redefinir senha', () => reset(user)), button('Excluir', () => remove(user), { class: 'b quiet' }))))),
    h('div', { class: 'columns even' },
      h('section', { class: 'panel' }, h('h2', null, 'Alterar minha senha'), passwordForm(onSession)),
      h('section', { class: 'panel' }, h('h2', null, 'Registro de atividades'), h('div', { class: 'log-scroll', tabindex: '0' }, logList(logs, 'Nenhuma atividade registrada.')))),
  ];
}
