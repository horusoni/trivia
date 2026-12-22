import { assetTags } from '../lib/assets.js';
import { html } from './html.js';

// Só a casca: nenhum dado administrativo sai daqui. Tudo passa pela API, que
// exige sessão.
export const adminPage = () => `<!DOCTYPE html>${html`<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="dark">
<title>Painel | TRÍVIA</title>
<link rel="icon" href="/brand/favicon.svg">
${assetTags('admin')}
</head><body><div id="app"><p class="boot">Carregando o painel…</p></div>
<noscript><p class="boot">O painel precisa de JavaScript para funcionar.</p></noscript>
</body></html>`}`;
