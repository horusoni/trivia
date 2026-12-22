const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => MAP[c]);

class Raw {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
export const raw = (value) => new Raw(String(value));

const render = (value) => {
  if (value instanceof Raw) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  if (value === null || value === undefined || value === false) return '';
  return escapeHtml(value);
};

// Todo valor interpolado é escapado, exceto o que já veio de html`` ou raw().
export const html = (strings, ...values) =>
  new Raw(strings.reduce((out, part, i) => out + part + (i < values.length ? render(values[i]) : ''), ''));

export const paragraphs = (text) =>
  String(text || '').split(/\n\s*\n/).filter((p) => p.trim()).map((p) => html`<p>${raw(escapeHtml(p.trim()).replace(/\n/g, '<br>'))}</p>`);
