// Testes de integração com um MongoDB de verdade, em um banco próprio que é
// apagado no fim. Por segurança, só rodam contra um servidor local:
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';

const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017';
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(uri)) throw new Error('TEST_MONGODB_URI precisa apontar para um MongoDB local.');
Object.assign(process.env, { MONGODB_URI: uri, MONGODB_DB_NAME: `trivia_test_${process.pid}`, SESSION_SECRET: 'x'.repeat(40), APP_ENV: 'development', TRIVIA_DEV: '1' });
delete process.env.VERCEL;

const { default: app } = await import('../server/app.js');
const { closeDb, getDb } = await import('../server/db.js');
const { initDatabase } = await import('../server/lib/setup.js');
const { createAdmin } = await import('../server/lib/admins.js');

const TEMP = 'Temporaria-Teste-1';
const PASS = 'Definitiva-Teste-2';
let base; let server; let db;
let cookie = ''; let csrf = '';

async function call(method, path, body, { auth = true, headers = {} } = {}) {
  const raw = body instanceof Uint8Array;
  const res = await fetch(base + path, {
    method,
    headers: { ...(body && { 'Content-Type': raw ? 'image/png' : 'application/json' }), ...(auth && { Cookie: cookie, 'X-CSRF-Token': csrf }), ...headers },
    body: body && (raw ? body : JSON.stringify(body)),
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}
const keep = (res) => { cookie = res.headers.get('set-cookie')?.match(/trivia_session=[\w-]{43}/)?.[0] ?? cookie; csrf = res.data.csrfToken; };

before(async () => {
  db = await getDb();
  await initDatabase(db);
  await createAdmin({ username: 'Admin', password: TEMP, temporary: true });
  server = createServer(app);
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await db?.dropDatabase(); await closeDb(); server?.close(); });

const product = {
  name: 'Produto Teste', slug: 'produto-teste', logo: '', coverImage: '', shortDescription: 'Curta', fullDescription: 'Completa', segment: 'Testes',
  features: ['Um', 'Dois'], websiteUrl: '', ctaText: 'Conhecer', status: 'draft', featured: false, seo: { title: '', description: '' },
};
let id;

test('site carrega e mostra o catálogo vazio', async () => {
  const res = await call('GET', '/', null, { auth: false });
  assert.equal(res.status, 200);
  assert.match(res.data, /O futuro começa quando você enxerga além/);
  assert.match(res.data, /Novas soluções estão tomando forma/);
});

test('rotas administrativas exigem sessão', async () => {
  for (const [method, path] of [['GET', '/products'], ['POST', '/products'], ['GET', '/content'], ['PUT', '/settings'], ['GET', '/users'], ['GET', '/audit'], ['POST', '/media'], ['GET', '/dashboard']]) {
    assert.equal((await call(method, `/api/admin${path}`, method === 'GET' ? null : {}, { auth: false })).status, 401, `${method} ${path}`);
  }
});

test('login recusa senha errada, injeção e outra origem', async () => {
  const login = (body, headers) => call('POST', '/api/admin/auth/login', body, { auth: false, headers });
  assert.equal((await login({ username: 'admin', password: 'errada' })).status, 401);
  assert.equal((await login({ username: { $ne: null }, password: { $ne: null } })).status, 422);
  assert.equal((await login({ username: 'admin', password: TEMP }, { Origin: 'https://malicioso.example' })).status, 403);
});

test('senha temporária só permite trocar a senha', async () => {
  const res = await call('POST', '/api/admin/auth/login', { username: 'admin', password: TEMP }, { auth: false });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.mustChangePassword, true);
  assert.match(res.headers.get('set-cookie'), /HttpOnly.*SameSite=Strict/i);
  keep(res);
  const blocked = await call('GET', '/api/admin/products');
  assert.equal(blocked.data.error.code, 'PASSWORD_CHANGE_REQUIRED');

  const old = cookie;
  const changed = await call('POST', '/api/admin/auth/password', { currentPassword: TEMP, newPassword: PASS });
  assert.equal(changed.status, 200);
  keep(changed);
  assert.equal((await call('GET', '/api/admin/products', null, { headers: { Cookie: old } })).status, 401, 'a sessão anterior é encerrada');
  assert.equal((await call('GET', '/api/admin/products')).status, 200);
});

test('escrita sem token CSRF é recusada', async () => {
  const res = await call('POST', '/api/admin/products', product, { headers: { 'X-CSRF-Token': 'x' } });
  assert.equal(res.data.error.code, 'CSRF');
});

test('produto: validação, criação, edição e slug único', async () => {
  const invalid = await call('POST', '/api/admin/products', { ...product, name: '', websiteUrl: 'javascript:alert(1)', slug: 'Não Pode' });
  assert.equal(invalid.status, 422);
  assert.deepEqual(Object.keys(invalid.data.error.fields).sort(), ['name', 'slug', 'websiteUrl']);
  assert.equal((await call('POST', '/api/admin/products', { ...product, $where: '1' })).status, 422);

  const created = await call('POST', '/api/admin/products', product);
  assert.equal(created.status, 201);
  id = created.data.item.id;
  assert.equal((await call('POST', '/api/admin/products', product)).status, 409);

  const edited = await call('PUT', `/api/admin/products/${id}`, { ...product, name: 'Produto <b>Editado</b>' });
  assert.equal(edited.data.item.name, 'Produto <b>Editado</b>');
  assert.equal((await call('GET', '/api/admin/products/nao-e-id')).status, 404);
});

test('produto só aparece no site enquanto publicado', async () => {
  const visible = async () => (await call('GET', '/api/public/products', null, { auth: false })).data.items.length;
  assert.equal(await visible(), 0);
  assert.equal((await call('GET', '/solucoes/produto-teste')).status, 404);

  await call('PATCH', `/api/admin/products/${id}`, { status: 'published' });
  assert.equal(await visible(), 1);
  const home = await call('GET', '/');
  assert.match(home.data, /Produto &lt;b&gt;Editado&lt;\/b&gt;/, 'o nome é escapado');
  assert.equal((await call('GET', '/solucoes/produto-teste')).status, 200);
  assert.match((await call('GET', '/sitemap.xml')).data, /solucoes\/produto-teste/);

  await call('PATCH', `/api/admin/products/${id}`, { status: 'draft' });
  assert.equal(await visible(), 0);
});

test('reordenação persiste e recusa lista incompleta', async () => {
  const second = (await call('POST', '/api/admin/products', { ...product, slug: 'segundo' })).data.item.id;
  assert.equal((await call('PUT', '/api/admin/products/order', { ids: [second] })).status, 409);
  assert.equal((await call('PUT', '/api/admin/products/order', { ids: [second, id] })).status, 204);
  assert.deepEqual((await call('GET', '/api/admin/products')).data.items.map((i) => i.id), [second, id]);
  assert.equal((await call('DELETE', `/api/admin/products/${second}`)).status, 204);
});

test('áreas de atuação: criar, publicar e excluir', async () => {
  const created = await call('POST', '/api/admin/services', { name: 'Área nova', description: 'Texto', icon: 'elos', image: '', status: 'published' });
  assert.equal(created.status, 201);
  assert.match((await call('GET', '/')).data, /Área nova/);
  assert.equal((await call('DELETE', `/api/admin/services/${created.data.item.id}`)).status, 204);
  assert.doesNotMatch((await call('GET', '/')).data, /Área nova/);
});

test('conteúdo e contato alterados persistem no site', async () => {
  const { data } = (await call('GET', '/api/admin/content')).data;
  assert.equal((await call('PUT', '/api/admin/content', { hero: { ...data.hero, headline: 'Título alterado' } })).status, 200);
  assert.equal((await call('PUT', '/api/admin/settings', { contact: { whatsapp: '+55 (61) 98888-7777', email: 'contato@exemplo.com', location: 'GO' } })).status, 200);
  const home = (await call('GET', '/')).data;
  assert.match(home, /Título alterado/);
  assert.match(home, /wa\.me\/5561988887777/);
  assert.match(home, /mailto:contato@exemplo\.com/);
  assert.match(home, /Não enxergamos limites/, 'os outros grupos não mudam');
});

test('imagens: aceita PNG, recusa arquivo falso e SVG com script', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const sent = await call('POST', '/api/admin/media', new Uint8Array(png));
  assert.equal(sent.status, 201);
  const image = await call('GET', sent.data.url, null, { auth: false });
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.match(image.headers.get('content-security-policy'), /sandbox/);
  assert.equal((await call('POST', '/api/admin/media', new TextEncoder().encode('<html>'))).status, 422);
  assert.equal((await call('POST', '/api/admin/media', new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'))).status, 422);
});

test('administradores: criar, redefinir e excluir exigem a própria senha', async () => {
  assert.equal((await call('POST', '/api/admin/users', { username: 'outra', currentPassword: 'errada' })).status, 422);
  const created = await call('POST', '/api/admin/users', { username: 'outra', currentPassword: PASS });
  assert.equal(created.status, 201);
  assert.equal((await call('POST', '/api/admin/users', { username: 'OUTRA', currentPassword: PASS })).status, 409);
  const users = (await call('GET', '/api/admin/users')).data.items;
  assert.ok(users.every((u) => !('passwordHash' in u)));
  const self = users.find((u) => u.username === 'Admin').id;
  assert.equal((await call('POST', `/api/admin/users/${self}/delete`, { currentPassword: PASS })).status, 409);
  assert.equal((await call('POST', `/api/admin/users/${created.data.item.id}/delete`, { currentPassword: PASS })).status, 204);
});

test('logout invalida a sessão no servidor', async () => {
  assert.equal((await call('POST', '/api/admin/auth/logout', {})).status, 204);
  assert.equal((await call('GET', '/api/admin/products')).status, 401);
});

test('login é bloqueado após muitas tentativas, mesmo em paralelo', async () => {
  const tries = await Promise.all(Array.from({ length: 9 }, () => call('POST', '/api/admin/auth/login', { username: 'alvo', password: 'x' }, { auth: false })));
  assert.equal(tries.filter((t) => t.status === 401).length, 6);
  const blocked = tries.find((t) => t.status === 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
});
