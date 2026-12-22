import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { raw } from '../views/html.js';

const ENTRIES = {
  site: { js: 'client/site/main.js', css: 'client/site/site.css' },
  admin: { js: 'client/admin/main.js', css: 'client/admin/admin.css' },
};

let manifest;
// Endereços do JS e do CSS: arquivos-fonte no desenvolvimento, nomes com hash
// (lidos do manifesto do Vite) em produção.
export function assetTags(name) {
  const entry = ENTRIES[name];
  if (process.env.TRIVIA_DEV === '1') {
    return raw(`<link rel="stylesheet" href="/${entry.css}"><script type="module" src="/@vite/client"></script><script type="module" src="/${entry.js}"></script>`);
  }
  manifest ??= JSON.parse(readFileSync(join(process.cwd(), 'dist/manifest.json'), 'utf8'));
  const chunk = manifest[entry.js];
  const css = new Set();
  const visit = (key, seen = new Set()) => {
    if (seen.has(key)) return;
    seen.add(key);
    manifest[key].css?.forEach((file) => css.add(file));
    manifest[key].imports?.forEach((k) => visit(k, seen));
  };
  visit(entry.js);
  return raw([
    ...[...css].map((file) => `<link rel="stylesheet" href="/${file}">`),
    ...(chunk.imports || []).map((key) => `<link rel="modulepreload" href="/${manifest[key].file}">`),
    `<script type="module" src="/${chunk.file}"></script>`,
  ].join(''));
}
