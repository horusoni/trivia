# TRÍVIA: site institucional e painel administrativo

Site público com escultura 3D interativa e painel em `/admin` para gerir catálogo, textos, identidade, contato, SEO e usuários. Todo o conteúdo fica no MongoDB Atlas.

**Tecnologias:** Node.js 22.12+, Express 5, driver oficial do MongoDB, Vite, Three.js, GSAP. Preparado para a Vercel.

## Começar

```bash
npm install
cp .env.example .env      # preencha MONGODB_URI e SESSION_SECRET
npm run db:init           # índices e textos iniciais
npm run admin:setup       # cria o primeiro administrador
npm run dev               # http://localhost:3000 e http://localhost:3000/admin
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Desenvolvimento, com recarga do frontend. Mudanças em `server/` pedem reinício |
| `npm run build` e `npm start` | Versão de produção, na sua máquina |
| `npm run db:init` | Cria índices e conteúdo inicial. Nunca sobrescreve o que já existe |
| `npm run db:init -- --produtos` | Também cadastra Hortifruti ERP, Sysfind e o sistema para ópticas, como **rascunho** |
| `npm run admin:setup` | Cria o primeiro administrador. Não faz nada se já houver um |
| `npm run admin:reset` | Recupera o acesso de um administrador |
| `npm test` | Testes de integração. Exigem um MongoDB **local** |

## Configurar o MongoDB Atlas

1. Crie um cluster em [cloud.mongodb.com](https://cloud.mongodb.com). Prefira a região de São Paulo (`sa-east-1`).
2. Em **Database Access**, crie um usuário com a permissão `readWrite` apenas no banco `trivia`.
3. Em **Network Access**, libere o seu IP. A Vercel usa IPs variáveis, então a produção exige `0.0.0.0/0`, a menos que você contrate IP fixo. Com essa liberação, a senha do banco é a principal proteção: use uma longa e aleatória.
4. Em **Connect > Drivers**, copie a string de conexão para `MONGODB_URI`. Caracteres especiais da senha precisam ser codificados (`@` vira `%40`).

## Variáveis de ambiente

| Variável | Na Vercel | Uso |
| --- | --- | --- |
| `APP_ENV` | `production` | Cookies só por HTTPS e erros sem detalhes internos |
| `MONGODB_URI` | sim | Conexão com o Atlas |
| `MONGODB_DB_NAME` | `trivia` | Nome do banco |
| `SESSION_SECRET` | sim | Assina sessões. Mínimo de 32 caracteres. Trocar o valor encerra todas as sessões |
| `PORT` | não | Só na execução local |
| `ADMIN_BOOTSTRAP_USER`, `ADMIN_BOOTSTRAP_PASSWORD` | **não** | Lidas apenas pelo script de criação do administrador, na sua máquina |

Para gerar o `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Primeiro administrador

**Interativo (recomendado):** `npm run admin:setup` pergunta o usuário e deixa você digitar ou gerar a senha.

**Com credencial temporária:** defina `ADMIN_BOOTSTRAP_USER` e `ADMIN_BOOTSTRAP_PASSWORD` no `.env` e rode `npm run admin:setup -- --bootstrap`. A senha vale 72 horas e o painel exige a troca no primeiro acesso. O valor de exemplo é recusado.

**Trocar a senha:** painel > Usuários e segurança.
**Perdeu o acesso:** `npm run admin:reset`, em uma máquina com o `.env` de produção.
**Novos administradores:** painel > Usuários e segurança. Não existe cadastro público.

## Publicar na Vercel

1. Envie o projeto para um repositório Git e importe-o em [vercel.com/new](https://vercel.com/new). O `vercel.json` já define build, saída e rotas; não altere o preset.
2. Cadastre `APP_ENV`, `MONGODB_URI`, `MONGODB_DB_NAME` e `SESSION_SECRET` em **Settings > Environment Variables**.
3. Em **Settings > Functions**, escolha a região mais próxima do seu cluster (São Paulo é `gru1`).
4. Publique. Na sua máquina, com o `.env` apontando para o mesmo banco, rode `npm run db:init` e `npm run admin:setup`.
5. Confira `https://seu-dominio/api/public/health`: deve responder `{"status":"ok"}`.
6. No painel, em **SEO e configurações**, preencha o endereço oficial do site.

Sem Git, use `vercel` para uma prévia e `vercel --prod` para produção.

Use um `MONGODB_DB_NAME` diferente no ambiente **Preview** se não quiser que prévias alterem os dados reais.

### Como funciona lá

- `api/index.js` exporta o app Express, sem `app.listen()`. Os arquivos de `dist/` saem direto da CDN.
- As páginas ficam 10 segundos em cache na CDN. Uma publicação feita no painel pode levar esse tempo para aparecer; o botão "Ver o site" do painel ignora o cache.
- Imagens enviadas ficam na coleção `media` do Atlas, porque a Vercel não tem disco persistente. O navegador as reduz antes do envio (limite de 4 MB), e a CDN as guarda de forma permanente. Imagens substituídas continuam no banco.

## Estrutura

```
api/index.js        entrada serverless da Vercel
server/
  app.js            app Express: segurança, API e páginas
  local.js          servidor local (dev e start)
  config.js, db.js  ambiente e conexão única com o MongoDB
  lib/              sessão, senha, validação, limite de tentativas, auditoria
  middleware/       autenticação, CSRF e tratamento de erros
  routes/           público, páginas, autenticação, CRUD, imagens
  views/            HTML renderizado no servidor
client/site/        estilos, interações e escultura 3D (sculpture.js)
client/admin/       painel
shared/             campos editáveis e ícones, usados pelo servidor e pelo painel
scripts/            banco e administradores
public/brand/       logos, favicon e imagem da escultura
tests/              testes de integração
```

Para criar um novo texto editável, inclua o campo em `shared/fields.js` e use-o na view. Validação, valor inicial e formulário saem dali.

## API

| Rota | Acesso |
| --- | --- |
| `GET /api/public/products`, `/products/:slug`, `/services`, `/content`, `/contact`, `/health` | Público |
| `POST /api/admin/auth/login`, `/logout`, `/password`; `GET /api/admin/auth/session` | Autenticação |
| `/api/admin/products` e `/api/admin/services`: `GET`, `POST`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`, `PUT /order` | Administrador |
| `GET` e `PUT` em `/api/admin/content` e `/api/admin/settings` | Administrador |
| `POST /api/admin/media`, `GET /api/admin/dashboard`, `GET /api/admin/audit`, `/api/admin/users` | Administrador |

Coleções: `admins`, `products`, `services`, `site_content`, `site_settings`, `audit_logs`, `sessions`, `login_attempts`, `media`.

## Segurança

- Senhas com bcrypt (custo 12). O banco guarda apenas o hash.
- Sessão em cookie `HttpOnly`, `SameSite=Strict` e `Secure` em produção. Expira após 2 horas sem uso ou 12 horas no total. O banco guarda só um HMAC do token.
- Toda escrita exige token CSRF e mesma origem. A autorização é verificada no servidor em cada rota.
- Login limitado a 6 tentativas por usuário e 25 por IP a cada 15 minutos, com contagem no banco.
- Entradas validadas por esquemas estritos, que recusam operadores do MongoDB e campos desconhecidos.
- Criar, redefinir ou excluir administradores pede a senha de quem está logado.
- Ações administrativas ficam registradas por um ano, com usuário e IP.
