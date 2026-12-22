import { formatPhone } from '../../shared/fields.js';
import { api } from './api.js';
import { button, fail, GLYPH, h, setDirty, svg } from './ui.js';

const MAX_SIDE = 2000;

// Reduz fotos no navegador antes do envio: menos banco, menos tráfego e
// distância segura do limite de corpo da Vercel.
async function prepare(file, { jpeg }) {
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type)) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 350_000 && !(jpeg && file.type !== 'image/jpeg')) return file;
  const canvas = h('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (jpeg) { context.fillStyle = '#050505'; context.fillRect(0, 0, canvas.width, canvas.height); }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, jpeg ? 'image/jpeg' : 'image/webp', 0.86); });
  return blob && (jpeg || scale < 1 || blob.size < file.size) ? blob : file;
}

function imageControl(field, id, value) {
  const input = h('input', { id, type: 'text', value, placeholder: 'https:// ou envie um arquivo', maxlength: 500, autocomplete: 'off', spellcheck: 'false' });
  const preview = h('div', { class: 'preview' });
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/avif,image/svg+xml,image/x-icon,.ico', hidden: true });
  const pick = button('Enviar imagem', () => file.click());
  const clear = button('Remover', () => { input.value = ''; changed(); });
  const draw = () => {
    const url = input.value.trim();
    clear.hidden = !url;
    const ok = url.startsWith('/media/') || url.startsWith('https://');
    preview.replaceChildren(ok ? h('img', { src: url, alt: 'Prévia', onerror: () => preview.replaceChildren('Não foi possível exibir esta imagem.') }) : 'Sem imagem');
  };
  const changed = () => { draw(); input.dispatchEvent(new Event('input', { bubbles: true })); };
  input.addEventListener('change', draw);
  file.addEventListener('change', async () => {
    const [selected] = file.files;
    file.value = '';
    if (!selected) return;
    pick.disabled = true;
    pick.textContent = 'Enviando…';
    try {
      const blob = await prepare(selected, { jpeg: field.key === 'ogImage' });
      if (blob.size > 4 * 1024 * 1024) throw new Error('A imagem passa de 4 MB. Reduza o arquivo e tente de novo.');
      input.value = (await api.post('/media', blob)).url;
      changed();
    } catch (error) { fail(error); } finally {
      pick.disabled = false;
      pick.textContent = 'Enviar imagem';
    }
  });
  draw();
  return { el: h('div', { class: 'image' }, preview, h('div', { class: 'image-side' }, input, h('div', { class: 'row' }, pick, clear), file)), read: () => input.value.trim(), write: (v) => { input.value = v; draw(); } };
}

function listControl(field, id, value) {
  const list = h('ul', { class: 'features' });
  const add = (text = '', focus = false) => {
    const input = h('input', { type: 'text', value: text, maxlength: field.max, 'aria-label': 'Recurso', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); add('', true); } } });
    const item = h('li', null, input, button(svg(GLYPH.close), () => { item.remove(); setDirty(true); }, { class: 'b icon', 'aria-label': 'Remover recurso' }));
    list.append(item);
    if (focus) input.focus();
  };
  value.forEach((text) => add(text));
  const more = button('Adicionar recurso', () => add('', true), { id });
  return { el: h('div', null, list, more), read: () => [...list.querySelectorAll('input')].map((i) => i.value.trim()).filter(Boolean) };
}

function control(field, id, value) {
  if (field.type === 'image') return imageControl(field, id, value);
  if (field.type === 'list') return listControl(field, id, value);
  if (field.type === 'checkbox') {
    const input = h('input', { id, type: 'checkbox', checked: Boolean(value) });
    return { el: h('label', { class: 'check' }, input, field.check), read: () => input.checked };
  }
  if (field.type === 'select') {
    const input = h('select', { id }, field.options.map(([key, label]) => h('option', { value: key, selected: key === value }, label)));
    return { el: input, input, read: () => input.value };
  }
  const props = { id, maxlength: field.max, required: Boolean(field.required) };
  const text = field.type === 'phone' ? formatPhoneInput(value) : value;
  const input = field.type === 'textarea'
    ? h('textarea', { ...props, rows: String(field.rows || (field.max > 600 ? 8 : 3)) }, text)
    : h('input', { ...props, type: { email: 'email', url: 'url', phone: 'tel' }[field.type] || 'text', value: text, placeholder: field.placeholder });
  return { el: input, input, read: () => input.value.trim(), write: (v) => { input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); } };
}
const formatPhoneInput = (digits) => (/^55\d{10,11}$/.test(digits) ? `+55 ${formatPhone(digits)}` : digits ? `+${digits}` : '');

// Monta os campos e devolve leitura, escrita e exibição de erros por caminho.
export function buildFields(fields, values, prefix = '') {
  const items = new Map();
  const el = h('div', { class: 'fields' }, fields.map((field) => {
    const path = prefix + field.key;
    const id = `f-${path.replace(/\./g, '-')}`;
    const item = control(field, id, values[field.key] ?? (field.type === 'list' ? [] : ''));
    const error = h('p', { class: 'field-error', id: `${id}-erro`, hidden: true });
    const counter = item.input && field.max && field.type !== 'select' && field.type !== 'phone' ? h('span', { class: 'count', 'aria-hidden': 'true' }) : null;
    const count = () => { if (counter) counter.textContent = `${item.input.value.length}/${field.max}`; };
    item.input?.addEventListener('input', count);
    count();
    items.set(path, { ...item, error, id, key: field.key });
    return h('div', { class: `field${field.wide === false ? ' half' : ''}` },
      h('div', { class: 'field-top' }, h('label', { for: id }, field.label, field.required ? '' : h('small', null, ' (opcional)')), counter),
      item.el,
      field.help && h('p', { class: 'help' }, field.help),
      error);
  }));
  el.addEventListener('input', () => setDirty(true));
  el.addEventListener('change', () => setDirty(true));

  return {
    el,
    read: () => Object.fromEntries([...items.values()].map((i) => [i.key, i.read()])),
    write: (key, value) => items.get(prefix + key).write(value),
    get: (key) => items.get(prefix + key),
    // Devolve true se algum erro pertence a este formulário.
    showErrors(errors = {}) {
      let first;
      for (const [path, item] of items) {
        const key = Object.keys(errors).find((k) => k === path || k.startsWith(`${path}.`));
        item.error.hidden = !key;
        item.error.textContent = key ? errors[key] : '';
        const target = document.getElementById(item.id);
        target?.toggleAttribute('aria-invalid', Boolean(key));
        if (key) { target?.setAttribute('aria-describedby', item.error.id); first ??= target; }
      }
      if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); first.focus({ preventScroll: true }); }
      return Boolean(first);
    },
  };
}
